@echo off
REM Generates the android runner folder (not included in the zip) and applies the settings InterioX needs.
cd /d "%~dp0"
call flutter create . --project-name interiox_mobile --org in.interiox --platforms=android,ios
if errorlevel 1 exit /b 1
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0patch_manifest.ps1"
call flutter pub get
echo.
echo Done. Run:  flutter run   (Android emulator reaches the backend at http://10.0.2.2:5000 automatically)
echo Physical phone: flutter run --dart-define=API_BASE_URL=http://YOUR-PC-LAN-IP:5000/api/v1
