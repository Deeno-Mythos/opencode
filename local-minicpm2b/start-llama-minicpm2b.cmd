@echo off
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0start-llama-minicpm2b.ps1" %*
if errorlevel 1 pause
