@echo off
setlocal
cd /d "%~dp0"
powershell.exe -NoProfile -File "%~dp0Windows.ps1" -Action Record
if errorlevel 1 pause
