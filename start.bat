@echo off
chcp 65001 >nul
title PhotoNhanh VN - Tiem Photoshop 1 Cham
cd /d "%~dp0"

echo ========================================================
echo   PhotoNhanh VN - Tiem Photoshop 1 Cham (Local Studio)
echo   Xu ly 100%% tren trinh duyet - Bao mat tuyet doi
echo ========================================================
echo.

where node >nul 2>nul
if %errorlevel% neq 0 (
  echo [LOI] Chua cai dat Node.js. Vui long tai Node.js tai https://nodejs.org
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo [1/3] Dang cai dat cac goi thu vien lan dau...
  call npm.cmd install
  if %errorlevel% neq 0 (
    echo [LOI] Cai dat goi that bai!
    pause
    exit /b 1
  )
)

if not exist "public\mediapipe\wasm\vision_wasm_internal.wasm" (
  echo [2/3] Dang chuan bi bo AI tach nen MediaPipe...
  call npm.cmd run copy-mediapipe
)

if not exist "dist\index.html" (
  echo [3/3] Dang dong goi ung dung (build production)...
  call npm.cmd run build
  if %errorlevel% neq 0 (
    echo [LOI] Build ung dung that bai!
    pause
    exit /b 1
  )
)

echo.
echo Dang khoi dong PhotoNhanh VN tai http://127.0.0.1:4173 ...
echo (Dong cua so nay khi ban muon tat ung dung)
echo.

start "" cmd /c "timeout /t 2 /nobreak >nul && start http://127.0.0.1:4173"
call npm.cmd run preview
