@echo off
REM One-time setup for Windows. Needs Node 20+ and Python 3.10+ (python on PATH).
cd /d "%~dp0"
if not exist .env copy .env.example .env
echo ==^> Backend
pushd backend && call npm install && popd
echo ==^> Web portal
pushd web_portal && call npm install && popd
echo ==^> AI engine
pushd ai_engine
python -m venv .venv
call .venv\Scripts\python.exe -m pip install -r requirements.txt
popd
echo.
echo Setup complete. Next:
echo   1) Start MongoDB:      docker compose up -d mongodb      (or set MONGODB_URI in .env for Atlas / local install)
echo   2) Load starter data:  cd backend ^&^& npm run seed
echo   3) Start everything:   start_all.bat
