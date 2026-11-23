# InterioX fixes applied (first pass)

## Gemini-only generation and configuration
- Set the default image model to `gemini-3.1-flash-image` (Google's currently documented Gemini image-generation model).
- Removed Stability AI/local-provider defaults from the shipped environment example and Docker Compose configuration.
- Updated AI Engine startup and `/health` to report Gemini configuration accurately; missing `GEMINI_API_KEY` now reports `degraded` instead of claiming the local provider is healthy.
- Updated backend's local AI Engine default to `http://localhost:8001`, matching `start_all.bat`.
- Updated the admin Settings page and landing-page copy to describe Gemini AI redesign rather than local colour previews.
- Updated AI image-processing module documentation so it no longer claims Stability AI performs design generation.
- Fixed mutable list defaults in FastAPI/Pydantic request models with `Field(default_factory=list)`.

## Test fixes
- Replaced the real-network Gemini dependency in the AI end-to-end test with a deterministic mocked Gemini renderer.
- Added a regression test proving Gemini failures mark the job as failed and do not silently fall back to local rendering.

## Validation
- `python -m compileall -q ai_engine` — passed.
- `cd ai_engine && python -m pytest -q` — 15 passed.
- Real Gemini API generation was not exercised here because it requires the user's API key and network/API quota.

## Local setup after replacing project files
1. Keep your existing root `.env` private; do not share it or commit it.
2. Set `AI_ENGINE_URL=http://localhost:8001`.
3. Set `AI_PROVIDER=gemini`.
4. Set `GEMINI_IMAGE_MODEL=gemini-3.1-flash-image`.
5. Keep your own valid `GEMINI_API_KEY` value in `.env`.
6. Stop the old AI Engine process and restart with `start_all.bat` (or run `python -m uvicorn main:app --host 127.0.0.1 --port 8001` from `ai_engine`).
7. Confirm `/health` reports `provider: gemini`, the model name, and `api_key_configured: true`.

The ZIP intentionally excludes `.env`, virtual environments, node_modules, IDE caches and generated output files. Copy the corrected source over your project while preserving your own `.env` and local uploads.
