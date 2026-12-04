@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is required. See README.md.
  pause
  exit /b 1
)
call npx --yes http-server@14.1.1 site -a 127.0.0.1 -p 8765 -c-1
pause
