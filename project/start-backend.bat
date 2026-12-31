@echo off
cd /d "%~dp0backend"
"%~dp0backend\.venv\Scripts\python.exe" "%~dp0backend\server.py"
if errorlevel 1 pause
