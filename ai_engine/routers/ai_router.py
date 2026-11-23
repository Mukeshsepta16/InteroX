"""InterioX AI Engine — API router. All endpoints live under /api/v1/ai/ and need the X-API-Key header."""
from __future__ import annotations

import asyncio
import hmac
import os
from typing import List, Optional

import numpy as np
from fastapi import APIRouter, Depends, Header, HTTPException, status
from pydantic import BaseModel, Field

from services import image_ops as ops
from services.cost_estimator import estimate_cost
from services.design_generator import get_job_status, queue_design_job
from services.recommender import recommend
from services.settings import internal_key
from services.room_analyzer import analyze_room

router = APIRouter(tags=["AI"])


def verify_api_key(x_api_key: str = Header(...)) -> str:
    expected = internal_key()
    if not hmac.compare_digest(x_api_key.encode(), expected.encode()):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Invalid API key")
    return x_api_key


class Dimensions(BaseModel):
    length_ft: Optional[float] = Field(default=None, gt=0, lt=500)
    width_ft: Optional[float] = Field(default=None, gt=0, lt=500)
    height_ft: Optional[float] = Field(default=10, gt=0, lt=100)


class RoomAnalysisRequest(BaseModel):
    image_url: Optional[str] = None
    image_base64: Optional[str] = None
    room_type: Optional[str] = "Living room"
    dimensions: Optional[Dimensions] = None


class DesignGenerationRequest(BaseModel):
    user_id: Optional[str] = None
    image_url: Optional[str] = None
    image_base64: Optional[str] = None
    reference_image_url: Optional[str] = None
    room_type: Optional[str] = "Living room"
    design_style: Optional[str] = "Modern"
    custom_prompt: Optional[str] = ""
    preferred_colors: List[str] = Field(default_factory=list)
    required_furniture: List[str] = Field(default_factory=list)
    budget_inr: Optional[float] = Field(default=None, gt=0)
    dimensions: Optional[Dimensions] = None
    num_concepts: Optional[int] = Field(default=2, ge=1, le=3)


class CostEstimateRequest(BaseModel):
    room_type: Optional[str] = "Living room"
    design_style: Optional[str] = "Modern"
    budget_inr: Optional[float] = Field(default=None, gt=0)
    dimensions: Optional[Dimensions] = None


class RecommendationsRequest(BaseModel):
    room_type: Optional[str] = "Living room"
    style_preferences: List[str] = Field(default_factory=list)
    budget_inr: Optional[float] = None
    existing_furniture: List[str] = Field(default_factory=list)
    dominant_colors: List[str] = Field(default_factory=list)
    brightness: Optional[float] = None
    area_sqft: Optional[float] = None


async def _load(image_base64: Optional[str], image_url: Optional[str]) -> np.ndarray:
    """Decode the customer's photo (base64 preferred, else a public URL). Bad images → HTTP 400."""
    try:
        if image_base64:
            return await asyncio.to_thread(ops.decode_base64_image, image_base64)
        if image_url:
            data = await asyncio.to_thread(ops.fetch_image_url, image_url)
            return await asyncio.to_thread(ops.decode_image_bytes, data)
    except ops.ImageError as e:
        raise HTTPException(status_code=400, detail=str(e))
    raise HTTPException(status_code=400, detail="A room photo is required (image_base64 or image_url).")


def _dims(d: Optional[Dimensions]):
    return d.model_dump(exclude_none=True) if d else None


@router.post("/analyze-room")
async def api_analyze_room(body: RoomAnalysisRequest, _k: str = Depends(verify_api_key)):
    img = await _load(body.image_base64, body.image_url)
    return await analyze_room(img, body.room_type, _dims(body.dimensions))


@router.post("/generate-design")
async def api_generate_design(body: DesignGenerationRequest, _k: str = Depends(verify_api_key)):
    img = await _load(body.image_base64, body.image_url)
    ref = None
    if body.reference_image_url:
        try:
            ref = await asyncio.to_thread(lambda: ops.decode_image_bytes(ops.fetch_image_url(body.reference_image_url)))
        except ops.ImageError:
            ref = None  # a bad reference photo should not block the design; we just skip the palette
    payload = body.model_dump()
    payload["dimensions"] = _dims(body.dimensions)
    payload.pop("image_base64", None)
    return await queue_design_job(payload, img, ref)


@router.get("/jobs/{job_id}")
async def api_get_job(job_id: str, _k: str = Depends(verify_api_key)):
    job = await get_job_status(job_id)
    if job is None:
        raise HTTPException(status_code=404, detail=f"Job '{job_id}' not found")
    return job


@router.post("/estimate-cost")
async def api_estimate_cost(body: CostEstimateRequest, _k: str = Depends(verify_api_key)):
    return await estimate_cost(body.room_type, body.design_style, body.budget_inr, _dims(body.dimensions))


@router.post("/recommendations")
async def api_recommendations(body: RecommendationsRequest, _k: str = Depends(verify_api_key)):
    return recommend(body.room_type, body.style_preferences, body.budget_inr, body.existing_furniture,
                     body.brightness, body.area_sqft, body.dominant_colors)
