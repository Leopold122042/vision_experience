@echo off
setlocal
cd /d "%~dp0"
node run.cjs --test --open
if errorlevel 1 pause
