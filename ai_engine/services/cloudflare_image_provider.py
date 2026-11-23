"""Cloudflare Workers AI image editing provider for InterioX.

Uses FLUX.2 Klein 4B with a reference room image. Cloudflare expects
multipart/form-data; reference images must be smaller than 512x512.
"""
from __future__ import annotations

import base64
import os
from typing import Optional

import requests

DEFAULT_MODEL = "@cf/black-forest-labs/flux-2-klein-4b"


class CloudflareImageError(RuntimeError):
    """Raised when Cloudflare image generation fails."""


def _small_reference(image_bytes: bytes, max_side: int = 511) -> bytes:
    """Resize and JPEG-encode a reference image to less than 512px per side."""
    try:
        import cv2
        import numpy as np

        image = cv2.imdecode(np.frombuffer(image_bytes, dtype=np.uint8), cv2.IMREAD_COLOR)
        if image is None:
            raise ValueError("Could not decode reference image")
        height, width = image.shape[:2]
        scale = min(max_side / max(height, width), 1.0)
        if scale < 1.0:
            image = cv2.resize(
                image,
                (max(1, int(width * scale)), max(1, int(height * scale))),
                interpolation=cv2.INTER_AREA,
            )
        ok, encoded = cv2.imencode(".jpg", image, [int(cv2.IMWRITE_JPEG_QUALITY), 88])
        if not ok:
            raise ValueError("Could not encode reference image")
        return encoded.tobytes()
    except Exception as exc:
        raise CloudflareImageError(f"Could not prepare reference image: {exc}") from exc


def generate_image(
    prompt: str,
    image_bytes: Optional[bytes] = None,
    *,
    width: int = 1024,
    height: int = 768,
    timeout: int = 180,
) -> bytes:
    """Generate an image or redesign a supplied room photo; return raw image bytes."""
    account_id = os.getenv("CLOUDFLARE_ACCOUNT_ID", "").strip()
    token = os.getenv("CLOUDFLARE_API_TOKEN", "").strip()
    model = os.getenv("CLOUDFLARE_IMAGE_MODEL", DEFAULT_MODEL).strip()
    if not account_id:
        raise CloudflareImageError("CLOUDFLARE_ACCOUNT_ID is not configured.")
    if not token:
        raise CloudflareImageError("CLOUDFLARE_API_TOKEN is not configured.")
    if not prompt or not prompt.strip():
        raise CloudflareImageError("An image-generation prompt is required.")

    width = max(256, min(int(width), 1920))
    height = max(256, min(int(height), 1920))
    url = f"https://api.cloudflare.com/client/v4/accounts/{account_id}/ai/run/{model}"
    headers = {"Authorization": f"Bearer {token}"}
    data = {"prompt": prompt.strip(), "width": str(width), "height": str(height)}
    files = None
    if image_bytes:
        files = {
            "input_image_0": (
                "room_reference.jpg",
                _small_reference(image_bytes),
                "image/jpeg",
            )
        }

    try:
        response = requests.post(
            url, headers=headers, data=data, files=files, timeout=timeout
        )
    except requests.RequestException as exc:
        raise CloudflareImageError(f"Cloudflare request failed: {exc}") from exc

    if not response.ok:
        raise CloudflareImageError(
            f"Cloudflare returned HTTP {response.status_code}: {response.text[:1200]}"
        )
    content_type = response.headers.get("content-type", "").lower()
    if content_type.startswith("image/"):
        return response.content

    try:
        payload = response.json()
    except ValueError as exc:
        raise CloudflareImageError(
            f"Unexpected Cloudflare response: {response.text[:500]}"
        ) from exc
    result = payload.get("result") or {}
    image_data = result.get("image") if isinstance(result, dict) else None
    if image_data:
        try:
            return base64.b64decode(image_data)
        except Exception as exc:
            raise CloudflareImageError("Cloudflare returned invalid base64 image data.") from exc
    raise CloudflareImageError(
        f"Cloudflare did not return an image: {payload.get('errors') or str(payload)[:800]}"
    )
