@echo off
cd /d "%~dp0"
where python >nul 2>nul
if %errorlevel%==0 (
    python run.py
    goto :end
)
where py >nul 2>nul
if %errorlevel%==0 (
    py -3 run.py
    goto :end
)
echo Python 3 was not found on your PATH. Please install Python 3 and try again.
pause
:end
