@echo off
setlocal
cd /d "%~dp0"
node discovery\test-console.cjs
pause
