@echo off
rem COLBily Mobile - Arrancar Metro para COLBily Dev (iPhone o Android en la misma red).
rem Deja esta ventana ABIERTA mientras programas. Para cerrar Metro: Ctrl+C o cierra la ventana.
cd /d "%~dp0..\.."
echo Revisando dependencias (si hay nuevas, se instalan)...
call npm install --no-audit --no-fund
set APP_VARIANT=development
echo.
echo En el telefono abre COLBily Dev y escanea el QR (o escribe http://TU-IP:8081).
echo Telefono y PC deben estar en la MISMA red Wi-Fi (el repetidor).
echo.
call npx expo start --dev-client --lan
pause
