@echo off
rem COLBily Mobile - Compilar COLBily Dev EN ESTE PC e instalarla en el Android conectado por USB (o el emulador).
rem La primera vez tarda bastante (descarga Gradle y el NDK). Las siguientes son mucho mas rapidas.
rem Al terminar, abre 5-metro.cmd para ver los cambios en vivo.
cd /d "%~dp0..\.."
if not exist node_modules (
  echo Instalando dependencias la primera vez...
  call npm install
)
echo Telefonos conectados:
adb devices
set APP_VARIANT=development
if not exist .logs mkdir .logs
powershell -NoProfile -Command "npx expo run:android --no-bundler 2>&1 | Tee-Object -FilePath .logs\android-local.txt"
pause
