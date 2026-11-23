"""InterioX AI Engine — FastAPI entry point.

Run from the ai_engine directory:
    python -m uvicorn main:app --port 8001
"""

import logging
import os
from contextlib import asynccontextmanager

from dotenv import load_dotenv

_here = os.path.dirname(os.path.abspath(__file__))
load_dotenv(os.path.join(_here, "..", ".env"))  # monorepo root .env
load_dotenv(os.path.join(_here, ".env"), override=True)  # optional ai_engine/.env override

from fastapi import FastAPI  # noqa: E402
from fastapi.middleware.cors import CORSMiddleware  # noqa: E402
from fastapi.staticfiles import StaticFiles  # noqa: E402

from routers.ai_router import router as ai_router  # noqa: E402
from routers.boq_router import boq_router  # noqa: E402
from services import storage  # noqa: E402

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s  %(levelname)-8s  %(name)s — %(message)s",
)
logger = logging.getLogger("interiox.ai_engine")

storage.ensure_dir()


def _image_provider() -> str:
    """Return the configured image provider, preferring IMAGE_PROVIDER."""
    return (
        os.getenv("IMAGE_PROVIDER")
        or os.getenv("AI_PROVIDER")
        or "cloudflare"
    ).strip().lower()


def _provider_config():
    provider = _image_provider()
    if provider == "cloudflare":
        model = os.getenv(
            "CLOUDFLARE_IMAGE_MODEL",
            "@cf/black-forest-labs/flux-2-klein-4b",
        ).strip()
        configured = bool(
            os.getenv("CLOUDFLARE_ACCOUNT_ID", "").strip()
            and os.getenv("CLOUDFLARE_API_TOKEN", "").strip()
        )
        return provider, model, configured

    if provider == "gemini":
        model = os.getenv("GEMINI_IMAGE_MODEL", "gemini-3.1-flash-image").strip()
        configured = bool(os.getenv("GEMINI_API_KEY", "").strip())
        return provider, model, configured

    if provider == "stability":
        model = os.getenv("STABILITY_IMAGE_MODEL", "").strip()
        configured = bool(os.getenv("STABILITY_API_KEY", "").strip())
        return provider, model, configured

    return provider, os.getenv("IMAGE_MODEL", "").strip(), False


@asynccontextmanager
async def lifespan(app: FastAPI):
    removed = storage.cleanup(
        max_age_hours=float(os.getenv("GENERATED_RETENTION_HOURS", "72"))
    )
    provider, model, credentials_configured = _provider_config()
    logger.info(
        "AI Engine ready. provider=%s credentials_configured=%s model=%s outputs=%s (cleaned %d old files)",
        provider,
        credentials_configured,
        model or "not-set",
        storage.OUTPUT_DIR,
        removed,
    )
    if not credentials_configured:
        logger.error(
            "Credentials for image provider '%s' are missing or provider is unsupported. "
            "Check the relevant variables in the root .env or ai_engine/.env.",
            provider,
        )
    yield


app = FastAPI(
    title="InterioX AI Engine",
    version="2.0.0",
    lifespan=lifespan,
    description="Internal service: AI-powered room redesign, room analysis, cost estimates and style recommendations.",
)

# Browsers never call this service directly; the backend does, so CORS stays closed by default.
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        origin
        for origin in os.getenv("AI_CORS_ORIGINS", "").split(",")
        if origin
    ],
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)

app.mount(
    "/generated",
    StaticFiles(directory=storage.OUTPUT_DIR),
    name="generated_outputs",
)
app.include_router(ai_router, prefix="/api/v1/ai")
app.include_router(boq_router, prefix="/api/v1/ai")


@app.get("/", tags=["Health"])
async def root():
    provider, model, credentials_configured = _provider_config()
    return {
        "service": "InterioX AI Engine",
        "version": app.version,
        "status": "operational",
        "provider": provider,
        "model": model,
        "credentials_configured": credentials_configured,
    }


@app.get("/health", tags=["Health"])
async def health():
    provider, model, credentials_configured = _provider_config()
    return {
        "status": "healthy" if credentials_configured else "degraded",
        "service": "interiox-ai-engine",
        "version": app.version,
        "provider": provider,
        "model": model,
        "credentials_configured": credentials_configured,
        "object_recognition": bool(os.getenv("YOLO_MODEL_PATH")),
    }
