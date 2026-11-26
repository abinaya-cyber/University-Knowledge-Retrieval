@echo off
setlocal
title Stop University Chatbot

echo ====================================================================
echo   Stopping University Chatbot Services...
echo ====================================================================

powershell -NoProfile -ExecutionPolicy Bypass -Command ^
    "$ports = @(8000, 5173); foreach ($p in $ports) { $conns = Get-NetTCPConnection -LocalPort $p -ErrorAction SilentlyContinue; foreach ($c in $conns) { Stop-Process -Id $c.OwningProcess -Force -ErrorAction SilentlyContinue; Write-Host ('Stopped process on port ' + $p) -ForegroundColor Green } }"

echo.
echo Services on port 8000 (Backend) and port 5173 (Frontend) have been stopped.
echo.
pause
