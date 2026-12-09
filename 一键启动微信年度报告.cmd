@echo off
setlocal
chcp 65001 >nul
title WeWrapped - Local WeChat Annual Report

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
    echo         Make sure to check "Add Python to PATH" during installation.
    echo.
    pause
    exit /b 1
)

%PY_CMD% "%~dp0packages\extractor\bootstrap.py" serve %*
set "RC=%ERRORLEVEL%"

if not "%RC%"=="0" (
    echo.
    pause
    exit /b %RC%
)

endlocal
