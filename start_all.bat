@echo off
cd /d "%~dp0"
start "InterioX AI engine" cmd /k "cd ai_engine && .venv\Scripts\python.exe -m uvicorn main:app --port 8001"
start "InterioX backend"   cmd /k "cd backend && npm run dev"
start "InterioX web portal" cmd /k "cd web_portal && npm run dev"
echo Started 3 windows.  Web portal: http://localhost:5173   API: http://localhost:5000/health   AI engine: http://localhost:8001/health
