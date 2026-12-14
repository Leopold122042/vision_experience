@echo off
setlocal
cd /d "%~dp0"
node discovery\web.cjs --open
if errorlevel 1 pause
