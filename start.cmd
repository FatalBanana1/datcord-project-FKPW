@echo off
setlocal
cd /d "%~dp0" || exit /b 1
if not exist ".venv\Scripts\python.exe" call install.cmd || exit /b 1
if not exist "react-app\node_modules\.bin\vite.cmd" call install.cmd || exit /b 1
call npm.cmd --prefix react-app run build || exit /b 1
.venv\Scripts\python.exe -m app.local || exit /b 1
.venv\Scripts\python.exe -m app
