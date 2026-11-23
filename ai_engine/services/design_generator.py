
"""
InterioX - Cloudflare Workers AI Design Generation Jobs

AI_PROVIDER:
  cloudflare (Cloudflare Workers AI FLUX.2 Klein image editing)

Features:
  - Cloudflare Workers AI FLUX.2 Klein image editing
  - Multiple interior design concepts
  - Original room layout and camera-angle preservation prompts
  - Furniture, lighting, decor and finish redesign
  - Background job processing
  - Progress tracking
  - Image storage
  - Cost estimation

No local renderer.
No Gemini dependency.
No local fallback image generation.
"""

from __future__ import annotations

import asyncio
import logging
import os
import re
import time
import uuid

from datetime import datetime, timezone
from io import BytesIO
from typing import Any, Dict, List, Optional

import cv2
import numpy as np

from services import image_ops as ops
from services import storage
from services.cost_estimator import compute_estimate
from services.settings import internal_key


logger = logging.getLogger("interiox.design_generator")

_JOBS: Dict[str, Dict[str, Any]] = {}

_JOB_TTL_S = 24 * 3600


# ─────────────────────────────────────────────
# INTERIOR DESIGN STYLE BLUEPRINTS
# ─────────────────────────────────────────────

_STYLES: Dict[str, Dict[str, Any]] = {

    "modern": dict(
        titles=["Urban Chic", "Sleek Contemporary", "City Loft"],
        walls=["#E9E6DF", "#CFCBC2"],
        accent="#2C3E50",
        floor="#8A6B4F",
        ceiling="#F7F7F4",
        warmth=0.5,
        desc="Clean lines, neutral tones and functional furniture.",
        materials=[
            "Engineered wood",
            "Tempered glass",
            "Stainless steel",
            "Microfibre fabric"
        ],
        furniture=[
            "Modular sofa",
            "Floating TV unit",
            "Glass coffee table",
            "Recessed LED strips"
        ]
    ),

    "minimalist": dict(
        titles=["Zen Simplicity", "Less Is More", "Quiet Space"],
        walls=["#F4F2EE", "#E3DED6"],
        accent="#3A3A3A",
        floor="#C9B79C",
        ceiling="#FFFFFF",
        warmth=0.3,
        desc="Soft whites, hidden storage and plenty of negative space.",
        materials=[
            "White-lacquered MDF",
            "Matte black steel",
            "Stone tiles",
            "Cotton canvas"
        ],
        furniture=[
            "Platform bed",
            "Built-in wardrobe",
            "Floating desk",
            "Paper-lantern pendant"
        ]
    ),

    "scandinavian": dict(
        titles=["Nordic Calm", "Hygge Haven", "Birch & Linen"],
        walls=["#F2EFEA", "#DDE3D8"],
        accent="#7C9A86",
        floor="#C8A67C",
        ceiling="#FAFAF8",
        warmth=0.7,
        desc="Warm whites, pale wood and soft textiles.",
        materials=[
            "Solid pine",
            "Linen upholstery",
            "Wool throws",
            "White-washed oak"
        ],
        furniture=[
            "Low-profile bed frame",
            "Woven pendant lamp",
            "Birch shelves",
            "Linen sofa"
        ]
    ),

    "luxury": dict(
        titles=["Opulent Grandeur", "Royal Elegance", "Midnight Gold"],
        walls=["#E8DFD0", "#2F3B3B"],
        accent="#6D2B3A",
        floor="#6B4E3A",
        ceiling="#F3EEE4",
        warmth=0.8,
        desc="Rich tones, bespoke finishes and statement lighting.",
        materials=[
            "Italian marble",
            "Velvet upholstery",
            "Brass hardware",
            "Lacquered walnut"
        ],
        furniture=[
            "Chesterfield sofa",
            "Crystal chandelier",
            "Upholstered king bed",
            "Gilt-frame mirror"
        ]
    ),

    "traditional": dict(
        titles=["Timeless Heritage", "Classic Comfort", "Teak & Brass"],
        walls=["#EBDDC3", "#D9C3A0"],
        accent="#8B2E2E",
        floor="#7A5238",
        ceiling="#F6EEDB",
        warmth=0.85,
        desc="Warm wood, ornate detailing and rich Indian traditional character.",
        materials=[
            "Teak wood",
            "Brass inlay",
            "Silk cushions",
            "Carved stone"
        ],
        furniture=[
            "Four-poster bed",
            "Carved wooden sofa set",
            "Jali partition",
            "Brass lamps"
        ]
    ),

    "bohemian": dict(
        titles=["Free-Spirit Boho", "Eclectic Wanderer", "Terracotta Dreams"],
        walls=["#EBD9C2", "#E1B79A"],
        accent="#B5563B",
        floor="#9A6B47",
        ceiling="#F5EDE0",
        warmth=0.8,
        desc="Layered textiles, earthy colours and plants.",
        materials=[
            "Macramé",
            "Rattan & cane",
            "Terracotta",
            "Reclaimed wood"
        ],
        furniture=[
            "Rattan hanging chair",
            "Patchwork rug",
            "Open shelving with plants",
            "Low wooden bed"
        ]
    ),

    "contemporary": dict(
        titles=["Modern Fusion", "Current Cool", "Soft Edge"],
        walls=["#E7E1D8", "#C9D0D3"],
        accent="#C4572B",
        floor="#9B8468",
        ceiling="#F8F6F2",
        warmth=0.5,
        desc="Current trends on a neutral backdrop.",
        materials=[
            "Polished concrete",
            "Powder-coated steel",
            "Leather",
            "Frosted glass"
        ],
        furniture=[
            "Sectional sofa",
            "Statement pendant",
            "Geometric coffee table",
            "Textured area rug"
        ]
    ),

    "industrial": dict(
        titles=["Urban Loft", "Raw & Refined", "Brick & Steel"],
        walls=["#C9C4BC", "#8A8580"],
        accent="#8C4B3A",
        floor="#6E5B4A",
        ceiling="#E9E6E0",
        warmth=0.6,
        desc="Concrete greys, exposed textures and warm lighting.",
        materials=[
            "Exposed brick",
            "Galvanised steel",
            "Reclaimed timber",
            "Cast iron"
        ],
        furniture=[
            "Steel-frame loft bed",
            "Pipe-leg dining table",
            "Industrial pendants",
            "Metal lockers"
        ]
    )
}


_ALIASES = {
    "indian modern": "modern",
    "rustic": "traditional",
    "gaming room": "industrial",
    "luxe": "luxury"
}


# ─────────────────────────────────────────────
# COLOUR DEFINITIONS
# ─────────────────────────────────────────────

_COLOURS = {

    "warm white": "#F3EBDD",
    "white": "#F5F3EE",
    "off white": "#F2EEE6",
    "cream": "#EFE4CC",
    "ivory": "#F4EEDD",
    "beige": "#DCCBAE",

    "grey": "#B9BBBD",
    "gray": "#B9BBBD",
    "charcoal": "#3A3A3A",
    "black": "#2A2A2A",

    "navy blue": "#2B3A55",
    "navy": "#2B3A55",
    "blue": "#5F86B5",
    "sky blue": "#A9C8E0",

    "sage green": "#9CAF88",
    "sage": "#9CAF88",
    "green": "#6E9B6A",
    "olive": "#8A8F5A",

    "dusty rose": "#D4A5A5",
    "pink": "#E3B5BE",

    "terracotta": "#C0694A",
    "orange": "#D98A4E",
    "yellow": "#E6C35C",
    "mustard": "#CFA23A",

    "gold": "#C9A96E",
    "brown": "#8B6B4C",
    "teal": "#4B8B8B",
    "lavender": "#B9AEDB",
    "red": "#B24A4A",
    "maroon": "#7A2E3A"
}


_FLOOR_WORDS = {
    "wood": "#A5794F",
    "wooden": "#A5794F",
    "oak": "#B58B5C",
    "walnut": "#6B4A33",
    "teak": "#8A5A34",
    "marble": "#E4E0D8"
}


# ─────────────────────────────────────────────
# STYLE HELPERS
# ─────────────────────────────────────────────

def _style_key(style: Optional[str]) -> str:

    s = (style or "modern").lower().strip()

    s = _ALIASES.get(s, s)

    return s if s in _STYLES else "modern"


def _parse_colors(
    names: List[str],
    prompt: str
) -> Dict[str, List[str]]:

    text = " ".join(names + [prompt or ""]).lower()

    found = []

    for nm in sorted(_COLOURS, key=len, reverse=True):

        for m in re.finditer(
            r"\b" + re.escape(nm) + r"\b",
            text
        ):

            found.append((m.start(), nm))

    found.sort()

    seen = set()
    walls = []
    taken_spans = []

    for pos, nm in found:

        if any(
            a <= pos < b
            for a, b in taken_spans
        ):
            continue

        taken_spans.append(
            (pos, pos + len(nm))
        )

        hexv = _COLOURS[nm]

        if hexv not in seen:

            seen.add(hexv)
            walls.append(hexv)

    floor = next(
        (
            _FLOOR_WORDS[w]
            for w in _FLOOR_WORDS
            if re.search(r"\b" + w + r"\b", text)
        ),
        None
    )

    return {
        "walls": walls,
        "floor": [floor] if floor else []
    }


def _reference_palette(img: np.ndarray) -> List[str]:

    cols = ops.dominant_colors(img, 6)

    out = []

    for c in cols:

        b, g, r = c["bgr"]

        lab = cv2.cvtColor(
            np.uint8([[[b, g, r]]]),
            cv2.COLOR_BGR2LAB
        )[0, 0]

        if 70 < lab[0] < 242:

            out.append(c["hex"])

    return out[:3]


def _why(
    blueprint: Dict[str, Any],
    quality: Dict[str, Any],
    seg: ops.RoomSegmentation,
    style: str
) -> str:

    bits = []

    if quality["brightness"] < 100:

        bits.append(
            "your photo is fairly dark, so lighter wall tones "
            "and warm lighting can open it up"
        )

    elif quality["brightness"] > 150:

        bits.append(
            "the room already gets good light, so this palette "
            "can afford more depth"
        )

    H, W = seg.shape

    if seg.wall.sum() / (H * W) > 0.35:

        bits.append(
            "walls take up a large part of the view, so the "
            "colour change carries most of the transformation"
        )

    if seg.openings:

        bits.append(
            "the window provides natural light that complements this palette"
        )

    if bits:

        return (
            f"{style.title()} suits this room because "
            + "; ".join(bits)
            + "."
        )

    return f"{style.title()} is a versatile fit for this room."


# ─────────────────────────────────────────────
# CLOUDFLARE WORKERS AI IMAGE GENERATION
# ─────────────────────────────────────────────

async def _cloudflare_render(
    img: np.ndarray,
    prompt: str
) -> np.ndarray:
    """Redesign a supplied room photo with Cloudflare FLUX.2 Klein 4B.

    FLUX.2 Klein accepts a reference image through multipart form data.
    The reference is resized below 512x512 as required by the model.
    No local rendering fallback is used; provider errors are surfaced.
    """
    account_id = os.getenv("CLOUDFLARE_ACCOUNT_ID", "").strip()
    token = os.getenv("CLOUDFLARE_API_TOKEN", "").strip()
    model = os.getenv(
        "CLOUDFLARE_IMAGE_MODEL",
        "@cf/black-forest-labs/flux-2-klein-4b"
    ).strip()

    if not account_id:
        raise RuntimeError("CLOUDFLARE_ACCOUNT_ID is not configured.")
    if not token:
        raise RuntimeError("CLOUDFLARE_API_TOKEN is not configured.")

    # Cloudflare requires each reference image to be smaller than 512x512.
    h, w = img.shape[:2]
    scale = min(511 / max(h, w), 1.0)
    ref_w = max(1, int(w * scale))
    ref_h = max(1, int(h * scale))
    reference_img = cv2.resize(
        img,
        (ref_w, ref_h),
        interpolation=cv2.INTER_AREA if scale < 1 else cv2.INTER_CUBIC
    )
    image_bytes = ops.encode_jpeg(reference_img, 90)

    # Keep the generated result close to the original aspect ratio.
    output_scale = min(1024 / max(h, w), 1.0)
    output_w = max(256, min(1920, int(round(w * output_scale / 64) * 64)))
    output_h = max(256, min(1920, int(round(h * output_scale / 64) * 64)))

    instructions = f"""
You are a professional interior architect and photorealistic interior visualisation artist.

Use the supplied image as the actual room reference and redesign that same room.

DESIGN REQUIREMENTS:
{prompt}

ROOM PRESERVATION:
1. Keep the same room identity, architecture, dimensions and overall layout.
2. Preserve the camera viewpoint, perspective and framing as closely as possible.
3. Keep doors, windows, pillars, structural openings and fixed architectural features in their original positions.
4. Do not invent a different room or change the room's geometry.
5. Maintain believable proportions, natural shadows and realistic lighting.

REDESIGN:
1. Apply the requested interior style, colours and finishes.
2. Improve furniture, decor and lighting while keeping the room practical.
3. Use realistic furniture scale, coordinated materials and a professional interior-design finish.
4. Avoid clutter, text, watermarks and distorted architectural elements.

Return one photorealistic redesigned image, not a textual explanation.
""".strip()

    url = (
        "https://api.cloudflare.com/client/v4/accounts/"
        f"{account_id}/ai/run/{model}"
    )

    def _call_cloudflare() -> bytes:
        try:
            import requests
        except ImportError as exc:
            raise RuntimeError(
                "The requests package is missing. Run: pip install requests"
            ) from exc

        try:
            response = requests.post(
                url,
                headers={"Authorization": f"Bearer {token}"},
                data={
                    "prompt": instructions,
                    "width": str(output_w),
                    "height": str(output_h),
                    "guidance": "4"
                },
                files={
                    "input_image_0": ("room.jpg", image_bytes, "image/jpeg")
                },
                timeout=180
            )
        except requests.RequestException as exc:
            raise RuntimeError(f"Cloudflare image request failed: {exc}") from exc

        if not response.ok:
            detail = response.text[:1200]
            raise RuntimeError(
                f"Cloudflare Workers AI returned HTTP {response.status_code}: {detail}"
            )

        content_type = response.headers.get("Content-Type", "").lower()
        if content_type.startswith("image/"):
            return response.content

        try:
            body = response.json()
        except ValueError as exc:
            raise RuntimeError(
                "Cloudflare returned an unrecognised image response. "
                f"Content-Type: {content_type or 'unknown'}"
            ) from exc

        if body.get("success") is False:
            errors = body.get("errors") or body.get("messages") or []
            raise RuntimeError(f"Cloudflare image generation failed: {errors}")

        result = body.get("result") or body
        encoded = result.get("image") if isinstance(result, dict) else None
        if not encoded:
            raise RuntimeError(
                "Cloudflare returned no image data. "
                f"Response keys: {list(body.keys())}"
            )

        import base64
        try:
            return base64.b64decode(encoded, validate=True)
        except Exception as exc:
            raise RuntimeError("Cloudflare returned invalid base64 image data.") from exc

    image_data = await asyncio.to_thread(_call_cloudflare)
    output = ops.decode_image_bytes(image_data)

    if output is None or output.size == 0:
        raise RuntimeError("Cloudflare returned an invalid image.")

    # Preserve the application's existing image dimensions and storage flow.
    output = cv2.resize(
        output,
        (img.shape[1], img.shape[0]),
        interpolation=cv2.INTER_CUBIC
    )
    return output


# ─────────────────────────────────────────────
# PROMPT GENERATION
# ─────────────────────────────────────────────

def _prompt(
    style: str,
    room: str,
    wall: str,
    accent: Optional[str],
    furniture: List[str],
    custom: str,
    variant: int
) -> str:

    parts = [

        (
            f"Photorealistic {style} interior design "
            f"of a {room}"
        ),

        (
            "Maintain the original room layout, "
            "camera angle and architectural structure"
        ),

        (
            "Professional architectural photography "
            "with realistic lighting and shadows"
        ),

        f"Main wall colour {wall}"
    ]

    if accent:

        parts.append(
            f"Accent wall colour {accent}"
        )

    if furniture:

        parts.append(
            "Include these furniture elements: "
            + ", ".join(furniture[:6])
        )

    if custom:

        parts.append(
            custom[:400]
        )

    if variant == 1:

        parts.append(
            "Create an alternative accent-wall "
            "and furniture styling concept"
        )

    elif variant == 2:

        parts.append(
            "Create a more distinctive alternative "
            "with a different mood, decor and material combination"
        )

    return ". ".join(parts)


# ─────────────────────────────────────────────
# JOB HELPERS
# ─────────────────────────────────────────────

def _now() -> str:

    return datetime.now(
        timezone.utc
    ).isoformat()


def _gc() -> None:

    cutoff = time.time() - _JOB_TTL_S

    expired = [

        job_id

        for job_id, job in _JOBS.items()

        if job.get("_ts", 0) < cutoff

    ]

    for job_id in expired:

        _JOBS.pop(
            job_id,
            None
        )


def public_view(
    job: Dict[str, Any]
) -> Dict[str, Any]:

    return {

        k: v

        for k, v in job.items()

        if not k.startswith("_")
        and k != "payload"

    }


# ─────────────────────────────────────────────
# BACKEND WEBHOOK
# ─────────────────────────────────────────────

async def _notify_backend(
    job: Dict[str, Any]
) -> None:

    url = os.getenv(
        "BACKEND_WEBHOOK_URL",
        ""
    ).strip()

    if not url:
        return

    try:

        import httpx

        async with httpx.AsyncClient(
            timeout=10
        ) as client:

            await client.post(

                url,

                headers={
                    "X-API-Key": internal_key()
                },

                json=public_view(job)

            )

    except Exception as e:

        logger.warning(
            "Webhook to backend failed: %s",
            e
        )


# ─────────────────────────────────────────────
# PROCESS DESIGN JOB
# ─────────────────────────────────────────────

async def _process(
    job_id: str,
    image_path: str,
    reference: Optional[np.ndarray]
) -> None:

    job = _JOBS[job_id]

    p = job["payload"]

    try:

        # Validate Cloudflare Workers AI configuration.
        if not os.getenv("CLOUDFLARE_ACCOUNT_ID", "").strip():
            raise RuntimeError("CLOUDFLARE_ACCOUNT_ID is not configured.")
        if not os.getenv("CLOUDFLARE_API_TOKEN", "").strip():
            raise RuntimeError("CLOUDFLARE_API_TOKEN is not configured.")

        job.update(
            status="processing",
            progress=10,
            provider="cloudflare"
        )

        # Load original room image.

        def _load_image():

            with open(
                image_path,
                "rb"
            ) as f:

                return ops.decode_image_bytes(
                    f.read()
                )

        img = await asyncio.to_thread(
            _load_image
        )

        # Analyse room.

        seg = await asyncio.to_thread(
            ops.segment_room,
            img
        )

        quality = ops.image_quality(
            img
        )

        job["progress"] = 25

        # Read design preferences.

        style = _style_key(
            p.get("design_style")
        )

        bp = _STYLES[style]

        room = (
            p.get("room_type") or "room"
        ).replace(
            "_",
            " "
        ).lower()

        custom = p.get(
            "custom_prompt"
        ) or ""

        chosen = _parse_colors(
            p.get("preferred_colors") or [],
            custom
        )

        ref_cols = (
            await asyncio.to_thread(
                _reference_palette,
                reference
            )
            if reference is not None
            else []
        )

        user_walls = (
            chosen["walls"] or ref_cols
        )

        floor_override = (
            chosen["floor"][0]
            if chosen["floor"]
            else None
        )

        # Generate between 1 and 3 concepts.

        n = max(
            1,
            min(
                int(p.get("num_concepts") or 2),
                3
            )
        )

        concepts: List[Dict[str, Any]] = []

        for i in range(n):

            # Select design palette.

            base = (
                user_walls[0]
                if user_walls
                else bp["walls"][0]
            )

            second = (
                user_walls[1]
                if len(user_walls) > 1
                else None
            )

            if i == 0:

                wall = base
                accent = None

            elif i == 1:

                wall = base
                accent = second or bp["accent"]

            else:

                wall = (
                    second or bp["walls"][1]
                )

                accent = bp["accent"]

            # Generate using Cloudflare Workers AI only.

            job["progress"] = (
                30 + int(60 * i / n)
            )

            render = await _cloudflare_render(

                img,

                _prompt(

                    style=style,

                    room=room,

                    wall=wall,

                    accent=accent,

                    furniture=(
                        p.get("required_furniture") or []
                    ),

                    custom=custom,

                    variant=i
                )
            )

            # Store generated image.

            url = await asyncio.to_thread(
                storage.save_jpeg,
                render,
                "design"
            )

            # Calculate estimated cost.

            cost = compute_estimate(

                p.get("room_type"),

                p.get("design_style"),

                p.get("budget_inr"),

                p.get("dimensions")

            )

            palette = (

                [wall]

                + ([accent] if accent else [])

                + [
                    bp["ceiling"],
                    floor_override or bp["floor"]
                ]

            )

            # Build concept response.

            concept = {

                "concept_id": uuid.uuid4().hex,

                "title": (
                    f"Concept {i + 1}: "
                    f"{bp['titles'][i % len(bp['titles'])]}"
                ),

                "style": (
                    p.get("design_style")
                    or style.title()
                ),

                "generated_image_url": url,

                "design_description": (
                    bp["desc"]
                    + (
                        " Inspired by your reference photo's palette."
                        if ref_cols and i == 0
                        else ""
                    )
                ),

                "why_it_suits": _why(
                    bp,
                    quality,
                    seg,
                    style
                ),

                "color_palette": palette,

                "recommended_materials": (
                    bp["materials"]
                ),

                "furniture_suggestions": list(
                    dict.fromkeys(
                        (p.get("required_furniture") or [])
                        + bp["furniture"]
                    )
                )[:8],

                "estimated_cost": cost,

                "generation_method": "generative_cloudflare_flux2_klein",

                "ai_notice": (
                    "Generated using Cloudflare Workers AI FLUX.2 Klein. "
                    "Furniture, decor, lighting and finishes "
                    "are AI-generated. Room layout preservation "
                    "is intended but not guaranteed. "
                    "Costs are approximate until site-verified."
                )

            }

            concepts.append(
                concept
            )

            job["concepts"] = list(
                concepts
            )

            job["progress"] = (
                30 + int(65 * (i + 1) / n)
            )

            job["updated_at"] = _now()

            # Notify backend of updated concepts.

            await _notify_backend(
                job
            )

        # Mark job completed.

        job.update(

            status="completed",

            progress=100,

            completed_at=_now(),

            updated_at=_now()

        )

        # Include image analysis warnings.

        if seg.warnings or quality["warnings"]:

            job["warnings"] = list(
                dict.fromkeys(
                    quality["warnings"]
                    + seg.warnings
                )
            )

    except ops.ImageError as e:

        logger.warning(
            "Image processing failed for job %s: %s",
            job_id,
            e
        )

        job.update(

            status="failed",

            error=str(e)

        )

    except Exception as e:

        logger.exception(
            "Cloudflare design generation failed for job %s",
            job_id
        )

        job.update(

            status="failed",

            error=str(e)[:500]

        )

    finally:

        job["updated_at"] = _now()

        await _notify_backend(
            job
        )


# ─────────────────────────────────────────────
# QUEUE DESIGN JOB
# ─────────────────────────────────────────────

async def queue_design_job(

    payload: Dict[str, Any],

    image: np.ndarray,

    reference: Optional[np.ndarray] = None

) -> Dict[str, Any]:

    """
    Queue a new Gemini AI design generation job.

    The uploaded image must already be validated
    and decoded by the API router.
    """

    _gc()

    job_id = uuid.uuid4().hex

    # Save original image.

    original_url = await asyncio.to_thread(

        storage.save_jpeg,

        image,

        "design_original",

        92

    )

    image_path = os.path.join(

        storage.OUTPUT_DIR,

        os.path.basename(original_url)

    )

    # Create job.

    _JOBS[job_id] = {

        "job_id": job_id,

        "status": "queued",

        "progress": 5,

        "payload": {

            k: v

            for k, v in payload.items()

            if k != "image_base64"

        },

        "concepts": [],

        "original_image_url": original_url,

        "provider": "cloudflare",

        "error": None,

        "created_at": _now(),

        "updated_at": _now(),

        "completed_at": None,

        "_ts": time.time()

    }

    # Start background processing.

    asyncio.create_task(

        _process(

            job_id,

            image_path,

            reference

        )

    )

    return {

        "job_id": job_id,

        "status": "queued",

        "progress": 5

    }


# ─────────────────────────────────────────────
# GET JOB STATUS
# ─────────────────────────────────────────────

async def get_job_status(
    job_id: str
) -> Optional[Dict[str, Any]]:

    """
    Retrieve the current status of a design job.
    """

    _gc()

    job = _JOBS.get(
        job_id
    )

    if not job:

        return None

    return public_view(
        job
    )
