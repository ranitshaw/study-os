@echo off
cd /d "%~dp0"
if not exist node_modules\next\package.json (
  call npm ci
  if errorlevel 1 goto fail
)
if not exist .env.local echo NOTE: AI features need GEMINI_API_KEY in .env.local.
start "Study OS server" cmd /k "npm run dev -- --hostname localhost --port 3000"
echo Open http://localhost:3000 after the server says Ready.
start "" "http://localhost:3000"
exit /b 0
:fail
echo Dependency installation failed. Check Node.js and internet access.
pause
exit /b 1
