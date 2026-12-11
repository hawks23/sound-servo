@echo off
setlocal
cd /d "%~dp0"
where py >nul 2>nul
if errorlevel 1 (
    python "MotorMusicSite\serve.py"
) else (
    py -3 "MotorMusicSite\serve.py"
)
if errorlevel 1 pause
