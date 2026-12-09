@echo off
setlocal
chcp 65001 >nul
title WeWrapped - Export Standalone Offline HTML

cd /d "%~dp0"
set "PYTHONUTF8=1"
set "PYTHONIOENCODING=utf-8"

set "PY_CMD="
where python >nul 2>nul && set "PY_CMD=python"
if not defined PY_CMD (
    where py >nul 2>nul && set "PY_CMD=py -3"
)

if not defined PY_CMD (
    echo.
    echo [ERROR] Python 3 not found. Please install Python 3.10+ from https://www.python.org/downloads/
    echo.
    pause
    exit /b 1
)

%PY_CMD% "%~dp0packages\extractor\bootstrap.py" export-html %*
set "RC=%ERRORLEVEL%"

echo.
pause
exit /b %RC%
