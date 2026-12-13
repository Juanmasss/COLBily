@echo off
rem COLBily Mobile - Arrancar Metro para COLBily Dev (iPhone o Android en la misma red).
rem Deja esta ventana ABIERTA mientras programas. Para cerrar Metro: Ctrl+C o cierra la ventana.
cd /d "%~dp0..\.."
if not exist node_modules (
  echo Instalando dependencias la primera vez, tarda unos minutos...
  call npm install
)
set APP_VARIANT=development
echo.
echo En el telefono abre COLBily Dev y escoge este computador, o escribe: http://TU-IP:8081
echo.
call npx expo start --dev-client --lan
pause
