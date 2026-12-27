@echo off
setlocal
cd /d "%~dp0"
powershell.exe -NoProfile -File "%~dp0Windows.ps1" -Action Preview
if errorlevel 1 pause
