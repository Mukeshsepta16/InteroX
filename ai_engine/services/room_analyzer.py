"""
Room analysis: runs the real OpenCV pipeline (see image_ops) on the customer's photo.
Optionally refines object labels with a YOLOv8 model if `ultralytics` is installed and
YOLO_MODEL_PATH points at weights (not bundled — see README).
"""
from __future__ import annotations

import asyncio
import os
from typing import Any, Dict, List, Optional

import numpy as np

from services import image_ops as ops
from services import storage

ENGINE_NAME = "opencv-heuristic-v1"

_COCO_FURNITURE = {"chair", "couch", "bed", "dining table", "tv", "potted plant", "laptop", "refrigerator", "sink", "toilet", "oven", "book", "vase", "clock", "bench"}
_yolo = None
_yolo_tried = False


def _load_yolo():
    global _yolo, _yolo_tried
    if _yolo_tried:
        return _yolo
    _yolo_tried = True
    path = os.getenv("YOLO_MODEL_PATH", "").strip()
    if not path or not os.path.isfile(path):
        return None
    try:
        from ultralytics import YOLO  # optional dependency

        _yolo = YOLO(path)
    except Exception:  # pragma: no cover - optional path
        _yolo = None
    return _yolo


def _yolo_detections(img: np.ndarray) -> List[Dict[str, Any]]:  # pragma: no cover - optional path
    model = _load_yolo()
    if model is None:
        return []
    H, W = img.shape[:2]
    out: List[Dict[str, Any]] = []
    try:
        res = model.predict(img, verbose=False, conf=0.3)[0]
        for b in res.boxes:
            name = res.names[int(b.cls)]
            if name not in _COCO_FURNITURE:
                continue
            x1, y1, x2, y2 = [float(v) for v in b.xyxy[0]]
            out.append({"label": name, "category": "furniture", "confidence": round(float(b.conf), 3),
                        "bounding_box": {"x_min": round(x1 / W, 4), "y_min": round(y1 / H, 4), "x_max": round(x2 / W, 4), "y_max": round(y2 / H, 4)},
                        "area_percentage": round((x2 - x1) * (y2 - y1) / (W * H) * 100, 2), "source": "yolo"})
    except Exception:
        return []
    return out


def _conf_label(c: float) -> str:
    return "high" if c >= 0.8 else "medium" if c >= 0.6 else "low"


def _detections(seg: ops.RoomSegmentation, img: np.ndarray) -> List[Dict[str, Any]]:
    dets: List[Dict[str, Any]] = []
    for o in seg.openings:
        conf = round(min(0.9, 0.55 + o["contrast"] / 200), 3)
        dets.append({"label": "window / bright opening", "category": "opening", "confidence": conf, "confidence_label": _conf_label(conf),
                     "bounding_box": {k: round(o[k], 4) for k in ("x_min", "y_min", "x_max", "y_max")}, "area_percentage": round(o["area"] * 100, 2), "source": "opencv"})
    yolo = _yolo_detections(img)
    if yolo:
        for d in yolo:
            d["confidence_label"] = _conf_label(d["confidence"])
        return dets + yolo
    for b in seg.object_boxes:
        conf = 0.55
        dets.append({"label": "furniture / object (unclassified)", "category": "object", "confidence": conf, "confidence_label": _conf_label(conf),
                     "bounding_box": {k: round(b[k], 4) for k in ("x_min", "y_min", "x_max", "y_max")}, "area_percentage": round(b["area"] * 100, 2), "source": "opencv"})
    return dets


def _structure(seg: ops.RoomSegmentation, dims: Optional[Dict[str, Any]]) -> Dict[str, Any]:
    H, W = seg.shape
    tot = float(H * W)
    wall, floor, ceiling, obj = (seg.wall.sum() / tot * 100, seg.floor.sum() / tot * 100, seg.ceiling.sum() / tot * 100, seg.objects.sum() / tot * 100)
    # share of the floor band that is not hidden behind furniture in the lower part of the picture
    lower = np.zeros_like(seg.floor)
    lower[int(H * 0.5):, :] = True
    covered = float((seg.objects & lower).sum())
    open_floor = float(seg.floor.sum())
    clear = round(open_floor / (open_floor + covered) * 100, 1) if (open_floor + covered) > 0 else 0.0
    s: Dict[str, Any] = {
        "wall_percentage": round(wall, 1), "floor_percentage": round(floor, 1), "ceiling_percentage": round(ceiling, 1),
        "object_percentage": round(obj, 1), "detected_openings_estimate": len(seg.openings), "empty_floor_space_percentage": clear,
        "aspect_ratio": round(W / H, 3),
        "dimension_disclaimer": "Percentages describe what is visible in the photo, not true room dimensions. A site survey gives exact measurements.",
    }
    try:
        L, Wd, Ht = float(dims.get("length_ft")), float(dims.get("width_ft")), float(dims.get("height_ft", 10))  # type: ignore[union-attr]
        s.update({"floor_area_sqft": round(L * Wd, 1), "room_volume_estimate_cuft": round(L * Wd * Ht, 1), "dimensions_source": "entered by customer"})
    except Exception:
        s["dimensions_source"] = "not provided"
    return s


def _summary(room: str, st: Dict[str, Any], dets: List[Dict[str, Any]], q: Dict[str, Any], colors: List[Dict[str, Any]]) -> str:
    n_obj = sum(1 for d in dets if d["category"] != "opening")
    n_open = st["detected_openings_estimate"]
    light = "bright" if q["brightness"] > 150 else "moderately lit" if q["brightness"] > 95 else "dim"
    parts = [
        f"This {room.lower()} photo looks {light}. Walls cover about {st['wall_percentage']}% of the view, the floor {st['floor_percentage']}% and the ceiling {st['ceiling_percentage']}%.",
        f"{n_open} window-like opening(s) and {n_obj} furniture/object region(s) were found." if (n_open or n_obj) else "No distinct openings or large objects were detected.",
        f"Main colours: {', '.join(c['hex'] for c in colors[:3])}.",
    ]
    if st["empty_floor_space_percentage"] < 55:
        parts.append("A lot of the floor is occupied — space-saving, built-in storage would help.")
    return " ".join(parts)


def _run(img: np.ndarray, room_type: Optional[str], dimensions: Optional[Dict[str, Any]]) -> Dict[str, Any]:
    seg = ops.segment_room(img)
    q = ops.image_quality(img)
    colors = ops.dominant_colors(img)
    dets = _detections(seg, img)
    st = _structure(seg, dimensions)
    room = (room_type or "Room").replace("_", " ")
    warnings = list(dict.fromkeys(q["warnings"] + seg.warnings))
    if not os.getenv("YOLO_MODEL_PATH"):
        warnings.append("Objects are located but not named (no object-recognition model configured).")
    return {
        "original_image_url": storage.save_jpeg(img, "room_original"),
        "annotated_image_url": storage.save_jpeg(ops.render_annotated(img, dets), "room_annotated"),
        "segmentation_mask_url": storage.save_jpeg(ops.render_segmentation(img, seg), "room_segmented"),
        "outline_2d_url": storage.save_jpeg(ops.render_outline(img, seg), "room_outline"),
        "room_type_requested": room_type or "Not specified",
        "image_quality_score": q["score"], "image_quality_label": q["label"], "brightness": q["brightness"],
        "detected_objects": dets, "total_objects_detected": len(dets),
        "structure": st, "layout_summary": _summary(room, st, dets, q, colors),
        "dominant_colors": [c["hex"] for c in colors],
        "engine": ENGINE_NAME + ("+yolo" if _load_yolo() else ""),
        "warnings": warnings,
        "disclaimer": "Automatic analysis of your photo using classical computer vision. It is indicative only; a professional should verify measurements and structure before any work.",
    }


async def analyze_room(image: np.ndarray, room_type: Optional[str], dimensions: Optional[Dict[str, Any]]) -> Dict[str, Any]:
    return await asyncio.to_thread(_run, image, room_type, dimensions)
