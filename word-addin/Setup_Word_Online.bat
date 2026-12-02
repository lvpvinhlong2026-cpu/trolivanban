@echo off
setlocal
title CAI DAT TRO LY VAN BAN AI (BAN WEB ONLINE) VAO WORD
cd /d "%~dp0"

net session >nul 2>&1
if %errorlevel% neq 0 (
    echo [*] Dang yeu cau quyen Administrator de dang ky Add-in vao Word...
    powershell -NoProfile -Command "Start-Process -FilePath '%~f0' -Verb RunAs"
    exit /b
)

powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$dir = '%~dp0online-catalog'; " ^
  "if (-not (Test-Path $dir)) { New-Item -ItemType Directory -Path $dir | Out-Null }; " ^
  "Copy-Item '%~dp0manifest-vercel.xml' (Join-Path $dir 'manifest.xml') -Force; " ^
  "cmd /c 'net share LVPWordAddin /delete /y' 2>$null | Out-Null; " ^
  "cmd /c ('net share LVPWordAddin=\"' + $dir + '\" /GRANT:Everyone,READ') | Out-Null; " ^
  "$guid = '{9c8a4b21-7e3d-4c5e-9a12-3f8d5b6e4a10}'; " ^
  "$reg = 'HKCU:\Software\Microsoft\Office\16.0\WEF\TrustedCatalogs\' + $guid; " ^
  "New-Item -Path $reg -Force | Out-Null; " ^
  "Set-ItemProperty -Path $reg -Name 'Id' -Value $guid -Type String; " ^
  "Set-ItemProperty -Path $reg -Name 'Url' -Value ('\\' + $env:COMPUTERNAME + '\LVPWordAddin') -Type String; " ^
  "Set-ItemProperty -Path $reg -Name 'Flags' -Value 1 -Type DWord; " ^
  "Write-Host '[V] Da cai dat xong! Mo Word -> Insert -> My Add-ins -> Shared Folder -> Tro Ly Van Ban AI.' -ForegroundColor Green"

echo.
pause
