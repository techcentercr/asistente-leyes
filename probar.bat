@echo off
setlocal enabledelayedexpansion
title Asistente de leyes
cd /d "%~dp0functions"
where node >nul 2>nul
if errorlevel 1 (
  echo Falta Node.js. Instalelo desde https://nodejs.org y vuelva a abrir este archivo.
  pause
  exit /b 1
)
if not exist .env.local (
  echo Pegue su clave de Gemini y presione Enter. Se guarda solo en esta computadora.
  set /p "CLAVE=Clave: "
  if "!CLAVE!"=="" (
    echo No se escribio ninguna clave.
    pause
    exit /b 1
  )
  >.env.local echo GEMINI_API_KEY=!CLAVE!
)
if not exist node_modules (
  echo Instalando, espere un momento...
  call npm install --no-audit --no-fund
)
echo.
echo La app abre en http://localhost:5000. No cierre esta ventana mientras la usa.
start "" cmd /c "timeout /t 4 >nul & start http://localhost:5000"
call npm run local
pause
