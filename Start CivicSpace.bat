@echo off
cd /d "%~dp0"
echo Starting CivicSpace Community Hall Booking & Management System...
start "CivicSpace Server" /min cmd /k "node server/index.js"
timeout /t 2 /nobreak >nul
start http://localhost:5000
