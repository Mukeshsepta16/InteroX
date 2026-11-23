"""Where the AI engine writes the images it produces (served under /generated)."""
import os
import uuid
from typing import Optional

import numpy as np

from services.image_ops import encode_jpeg

OUTPUT_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "generated_outputs")


def ensure_dir() -> None:
    os.makedirs(OUTPUT_DIR, exist_ok=True)


def save_jpeg(img: np.ndarray, prefix: str = "img", quality: int = 90) -> str:
    """Save an image and return its public path (e.g. /generated/room_ab12.jpg)."""
    ensure_dir()
    name = f"{prefix}_{uuid.uuid4().hex[:16]}.jpg"
    with open(os.path.join(OUTPUT_DIR, name), "wb") as f:
        f.write(encode_jpeg(img, quality))
    return f"/generated/{name}"


def save_bytes(data: bytes, prefix: str = "img", ext: str = "jpg") -> str:
    ensure_dir()
    name = f"{prefix}_{uuid.uuid4().hex[:16]}.{ext}"
    with open(os.path.join(OUTPUT_DIR, name), "wb") as f:
        f.write(data)
    return f"/generated/{name}"


def cleanup(max_age_hours: float = 72.0) -> int:
    """Delete generated files older than max_age_hours. Returns how many were removed."""
    import time
    ensure_dir()
    cutoff = time.time() - max_age_hours * 3600
    n = 0
    for f in os.listdir(OUTPUT_DIR):
        p = os.path.join(OUTPUT_DIR, f)
        try:
            if os.path.isfile(p) and not f.startswith(".") and os.path.getmtime(p) < cutoff:
                os.remove(p)
                n += 1
        except OSError:
            pass
    return n
