#!/usr/bin/env bash
# One-time setup for macOS / Linux. Needs Node 20+, Python 3.10+.
set -e
cd "$(dirname "$0")"
[ -f .env ] || cp .env.example .env
echo "==> Backend";    (cd backend && npm install)
echo "==> Web portal"; (cd web_portal && npm install)
echo "==> AI engine";  (cd ai_engine && python3 -m venv .venv && .venv/bin/pip install -r requirements.txt)
echo
echo "Setup complete. Next:"
echo "  1) Start MongoDB:      docker compose up -d mongodb      (or use your own / Atlas via MONGODB_URI in .env)"
echo "  2) Load starter data:  (cd backend && npm run seed)"
echo "  3) Start everything:   ./start_all.sh"
