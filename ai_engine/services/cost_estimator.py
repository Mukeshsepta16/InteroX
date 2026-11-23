"""
Deterministic, area-based INR cost estimate. Same inputs → same output.

Rates are indicative mid-market figures for Indian metros and are NOT a quotation; they live in the
tables below so the business can tune them. The estimate is built from the room's area and the style,
and only then compared with the customer's budget (it never just echoes the budget back).
"""
from __future__ import annotations

from typing import Any, Dict, Optional

DEFAULT_AREA_SQFT = 150.0

# (low, high) ₹ per sq ft — the midpoint is used
_PAINT = {"minimalist": (18, 28), "modern": (22, 35), "scandinavian": (20, 30), "luxury": (40, 65), "traditional": (25, 40), "bohemian": (20, 35), "contemporary": (22, 38), "industrial": (18, 30)}
_FLOOR = {"minimalist": (80, 150, "Polished vitrified tiles"), "modern": (100, 180, "Wood-look / full-body vitrified tiles"), "scandinavian": (120, 200, "Engineered oak"),
          "luxury": (250, 500, "Italian marble / premium hardwood"), "traditional": (90, 160, "Kota / sandstone / ceramic"), "bohemian": (70, 130, "Terracotta / patterned cement tiles"),
          "contemporary": (110, 200, "Large-format glazed tiles"), "industrial": (80, 140, "Polished concrete / sealed screed")}
# ₹ per sq ft of floor area for furniture & carpentry, by room, scaled by style
_FURN_ROOM = {"bedroom": 480, "living room": 420, "kitchen": 950, "bathroom": 260, "dining room": 360, "office": 320, "kids room": 440}
_FURN_STYLE = {"minimalist": 0.85, "modern": 1.0, "scandinavian": 1.0, "luxury": 1.9, "traditional": 1.3, "bohemian": 0.8, "contemporary": 1.1, "industrial": 0.95}
_LIGHT = {"luxury": 110, "modern": 90, "contemporary": 90}  # others: 50
_CEIL = {"luxury": 215}  # others: 120


def _mid(t):
    return (t[0] + t[1]) / 2


def _r(x: float, step: int = 500) -> int:
    return int(round(x / step) * step)


def _norm_room(room: Optional[str]) -> str:
    r = (room or "living room").lower().replace("_", " ").replace("'", "").strip()
    return r if r in _FURN_ROOM else ("kids room" if "kid" in r else "living room")


def _items(style: str, room: str, sqft: float, economy: bool) -> Dict[str, Dict[str, Any]]:
    paint_area = sqft * 2.8
    paint = _mid(_PAINT[style]) * paint_area
    fl = _FLOOR[style]
    flooring = _mid(fl) * sqft
    furniture = _FURN_ROOM[room] * _FURN_STYLE[style] * sqft
    lighting = _LIGHT.get(style, 50) * sqft
    curtains = max(6, sqft * 0.08) * (900 if style == "luxury" else 400)
    ceiling = _CEIL.get(style, 120) * sqft
    d: Dict[str, Dict[str, Any]] = {
        "painting": {"amount_inr": paint, "description": f"Premium emulsion, 2 coats + primer on ≈{int(paint_area)} sq ft of walls/ceiling"},
        "flooring": {"amount_inr": flooring, "description": f"{fl[2]}, supply & lay for {int(sqft)} sq ft"},
        "furniture": {"amount_inr": furniture, "description": f"Beds/storage/seating & carpentry suited to a {room}"},
        "lighting": {"amount_inr": lighting, "description": "LED downlights, cove/strip lighting, feature fixtures"},
        "curtains_blinds": {"amount_inr": curtains, "description": "Curtains/blinds with track hardware"},
        "false_ceiling": {"amount_inr": ceiling, "description": "Gypsum false ceiling with cove detail"},
    }
    if economy:
        d["flooring"] = {"amount_inr": 0, "description": "Keep and deep-clean/polish existing flooring"}
        d["false_ceiling"] = {"amount_inr": 0, "description": "Skipped — paint the existing ceiling instead"}
        d["furniture"]["amount_inr"] *= 0.7
        d["furniture"]["description"] += " (ready-made/modular where possible)"
        d["lighting"]["amount_inr"] *= 0.6
    materials = sum(v["amount_inr"] for v in d.values())
    d["labour"] = {"amount_inr": materials * 0.12, "description": "Carpenter, painter, electrician, tiler; site supervision"}
    d["miscellaneous"] = {"amount_inr": materials * 0.05, "description": "Hardware, fixings, transport, site clearance"}
    for v in d.values():
        v["amount_inr"] = _r(v["amount_inr"])
    return d


def compute_estimate(room_type: Optional[str], design_style: Optional[str], budget_inr: Optional[float], dimensions: Optional[Dict[str, Any]]) -> Dict[str, Any]:
    style = (design_style or "modern").lower().strip()
    if style not in _PAINT:
        style = "modern"
    room = _norm_room(room_type)
    sqft, basis = DEFAULT_AREA_SQFT, f"assumed {int(DEFAULT_AREA_SQFT)} sq ft (enter room size for a closer estimate)"
    try:
        if dimensions and dimensions.get("length_ft") and dimensions.get("width_ft"):
            sqft = float(dimensions["length_ft"]) * float(dimensions["width_ft"])
            basis = "from the dimensions you entered"
    except (TypeError, ValueError):
        pass
    sqft = max(20.0, min(sqft, 5000.0))

    full = _items(style, room, sqft, economy=False)
    total = sum(v["amount_inr"] for v in full.values())
    eco = _items(style, room, sqft, economy=True)
    eco_total = sum(v["amount_inr"] for v in eco.values())
    for v in full.values():
        v["percentage_of_total"] = round(v["amount_inr"] / total * 100, 1) if total else 0.0

    budget = float(budget_inr) if budget_inr else None
    return {
        "room_type": room.title(), "design_style": (design_style or "Modern"), "room_area_sqft": int(sqft), "area_basis": basis,
        "budget_requested_inr": int(budget) if budget else None,
        "total_estimated_cost_inr": total, "within_budget": (total <= budget) if budget else None,
        "variance_from_budget_pct": round((total - budget) / budget * 100, 1) if budget else None,
        "currency": "INR", "breakdown": full,
        "economy_alternative": {
            "total_estimated_cost_inr": eco_total, "within_budget": (eco_total <= budget) if budget else None,
            "changes": ["Keep existing flooring", "No false ceiling (paint only)", "Ready-made/modular furniture (-30%)", "Simpler lighting (-40%)"],
            "breakdown": eco,
        },
        "gst_note": "Excludes GST (typically 18% on services, up to 28% on some furniture).",
        "disclaimer": "Approximate and indicative only — based on typical Indian-metro rates and the room area. A professional must verify measurements and site conditions before a quotation is issued.",
    }


async def estimate_cost(room_type, design_style, budget_inr, dimensions) -> Dict[str, Any]:
    return compute_estimate(room_type, design_style, budget_inr, dimensions)
