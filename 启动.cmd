@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"
if exist "江岸手记.exe" (
  start "" "%~dp0江岸手记.exe"
  exit /b
)
python -B -X utf8 work\app\desktop.py
if errorlevel 1 pause
