#!/usr/bin/env bash
# Starts AI engine, backend and web portal together. Ctrl+C stops all three.
cd "$(dirname "$0")"
trap 'kill 0' EXIT
(cd ai_engine && .venv/bin/python -m uvicorn main:app --port 8001) &
(cd backend && npm run dev) &
(cd web_portal && npm run dev) &
wait
