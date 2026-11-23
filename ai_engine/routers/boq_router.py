"""Add /boq/generate and /boq/scope routes to the AI engine router."""
from __future__ import annotations

import hmac
import os
from typing import List, Optional

from fastapi import APIRouter, Depends, Header, HTTPException, status
from pydantic import BaseModel, Field

from services.boq_generator import generate_boq
from services.scope_detector import detect_missing_scope
from services.material_optimizer import optimize as optimize_materials
from services.settings import internal_key

boq_router = APIRouter(tags=["BOQ"])


def verify_api_key(x_api_key: str = Header(...)) -> str:
    expected = internal_key()
    if not hmac.compare_digest(x_api_key.encode(), expected.encode()):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Invalid API key")
    return x_api_key


class BoqRequest(BaseModel):
    room_type: str = "Living room"
    style: str = "Modern"
    length_ft: Optional[float] = Field(default=None, gt=0, lt=500)
    width_ft: Optional[float] = Field(default=None, gt=0, lt=500)
    height_ft: Optional[float] = Field(default=10.0, gt=0, lt=50)
    design_description: Optional[str] = Field(default=None, max_length=2000)


class ScopeRequest(BaseModel):
    room_type: str
    boq_items: List[dict] = Field(default_factory=list)


def _flag_enabled() -> bool:
    return os.getenv("BUILDSENSE_BOQ", "true").lower() not in ("false", "0", "off")


@boq_router.post("/boq/generate")
async def api_generate_boq(body: BoqRequest, _k: str = Depends(verify_api_key)):
    if not _flag_enabled():
        raise HTTPException(status_code=501, detail="BOQ feature is disabled")
    if not os.getenv("GEMINI_API_KEY", "").strip():
        raise HTTPException(status_code=503, detail="GEMINI_API_KEY is not configured")
    try:
        result = await generate_boq(
            room_type=body.room_type,
            style=body.style,
            length_ft=body.length_ft,
            width_ft=body.width_ft,
            height_ft=body.height_ft,
            design_description=body.design_description,
        )
    except RuntimeError as exc:
        raise HTTPException(status_code=422, detail=str(exc))
    return result


@boq_router.post("/boq/scope")
async def api_detect_scope(body: ScopeRequest, _k: str = Depends(verify_api_key)):
    if not _flag_enabled():
        raise HTTPException(status_code=501, detail="BOQ feature is disabled")
    suggestions = detect_missing_scope(body.room_type, body.boq_items)
    return {"suggestions": suggestions, "count": len(suggestions)}


# ── Material Optimizer ────────────────────────────────────────────────────────

class MaterialOptimizeRequest(BaseModel):
    items: List[dict] = Field(..., description="BOQ line items (name, category, qty, unit)")


@boq_router.post("/boq/optimize-materials")
def api_optimize_materials(body: MaterialOptimizeRequest, _k: str = Depends(verify_api_key)):
    """
    Pure-geometry sheet/tile optimiser – no Gemini call.
    Returns exact order quantities, wastage %, and sheets saved vs naive ordering.
    Results are estimates; real-world cutting layout may vary.
    """
    result = optimize_materials(body.items)
    return {
        "items": [
            {
                "name": item.name,
                "category": item.category,
                "qty_sqft": item.qty_sqft,
                "panel_key": item.panel_key,
                "sqft_per_panel": item.sqft_per_panel,
                "sheets_required": item.sheets_required,
                "waste_pct": item.waste_pct,
                "naive_sheets": item.naive_sheets,
                "sheets_saved": item.sheets_saved,
                "offcut_reuse": item.offcut_reuse,
            }
            for item in result.items
        ],
        "total_waste_saved_vs_naive": result.total_waste_saved_vs_naive,
        "summary": result.summary,
        "disclaimer": "Sheet counts are estimates based on standard panel sizes. Verify with your fabricator before ordering.",
    }
