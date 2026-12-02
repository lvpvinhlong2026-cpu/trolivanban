@echo off
setlocal
title CAI DAT TRO LY VAN BAN AI VAO WORD
cd /d "%~dp0"

:: Tu dong xin quyen Administrator de tao Shared Folder cho Word
net session >nul 2>&1
if %errorlevel% neq 0 (
    echo [*] Dang yeu cau quyen Administrator de dang ky Add-in vao Word...
    powershell -NoProfile -Command "Start-Process -FilePath '%~f0' -Verb RunAs"
    exit /b
)

powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0install.ps1"
echo.
pause
