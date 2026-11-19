@echo off
setlocal
title TRỢ LÝ VĂN BẢN & SỐ HÓA TÀI LIỆU
cd /d "%~dp0"

echo =====================================================================
echo              HỆ THỐNG TRỢ LÝ VĂN BẢN & SỐ HÓA TÀI LIỆU
echo =====================================================================
echo.

:: 1. Bo sung cac duong dan runtime vao PATH
set "PATH=%LOCALAPPDATA%\Microsoft\WinGet\Packages\Oven-sh.Bun_Microsoft.Winget.Source_8wekyb3d8bbwe\bun-windows-x64;%USERPROFILE%\.bun\bin;C:\Program Files\nodejs;%APPDATA%\npm;%PATH%"

:: 2. Kiem tra runtime Bun hoac Node
where bun >nul 2>&1
if %errorlevel% equ 0 goto USE_BUN

where node >nul 2>&1
if %errorlevel% equ 0 goto USE_NODE

echo [X] LOI: Khong tim thay Bun hoac Node.js tren may tinh!
echo Vui long cai dat Bun (https://bun.sh) hoac Node.js (https://nodejs.org)
echo.
pause
exit /b 1

:USE_BUN
set "APP_RUNNER=bun server.ts"
echo [V] Moi truong chay: Bun Runtime
goto PREPARE

:USE_NODE
set "APP_RUNNER=npm run dev"
echo [V] Moi truong chay: Node.js Runtime
goto PREPARE

:PREPARE
:: 3. Kiem tra file .env
if not exist ".env" (
    if exist ".env.example" (
        copy /y ".env.example" ".env" >nul
        echo [V] Da tao file .env tu .env.example
    )
)

:: 4. Giai phong cong 3000 neu dang bi chiem dung
echo [*] Kiem tra va giai phong cong 3000 neu bi chiem...
for /f "tokens=5" %%a in ('netstat -aon ^| findstr :3000 ^| findstr LISTENING') do (
    taskkill /f /pid %%a >nul 2>&1
)

:: 5. Tu dong mo trinh duyet sau 2 giay
start "" powershell -NoProfile -WindowStyle Hidden -Command "Start-Sleep -Seconds 2; Start-Process 'http://localhost:3000'"

:: 6. Chay he thong
echo.
echo =====================================================================
echo   He thong dang khoi dong tai: http://localhost:3000
echo   Trinh duyet web se tu dong mo sau 2 giay.
echo   De DUNG he thong:            Dong cua so nay hoac an Ctrl + C
echo =====================================================================
echo.

%APP_RUNNER%

pause
