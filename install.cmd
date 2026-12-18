@echo off
setlocal
cd /d "%~dp0" || exit /b 1
if not exist ".venv\Scripts\python.exe" (
  python -m venv .venv || exit /b 1
)
.venv\Scripts\python.exe -m pip install -r requirements.txt || exit /b 1
.venv\Scripts\python.exe -m pip check || exit /b 1
call npm.cmd --prefix react-app ci --include=dev --no-fund || exit /b 1
echo Datcord dependencies installed.
