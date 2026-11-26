@echo off
setlocal
cd /d "%~dp0"
title University Knowledge Retrieval System Launcher

echo ====================================================================
echo   University Knowledge Management & Retrieval System
echo   Launching 1-Click Startup & Setup...
echo ====================================================================
echo.

powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0start_chatbot.ps1"

if %ERRORLEVEL% neq 0 (
    echo.
    echo [ERROR] The launcher encountered an issue (Exit Code: %ERRORLEVEL%).
    echo.
    pause
)
