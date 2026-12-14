@echo off
rem COLBily Mobile - Pasar el APK de COLBily Dev al Redmi (carpeta Descargas) SIN instalarlo por USB.
rem Sirve cuando MIUI bloquea "Instalar via USB". Luego lo abres desde el administrador de archivos del Redmi.
cd /d "%~dp0..\.."
set "APK=android\app\build\outputs\apk\debug\app-debug.apk"
if not exist "%APK%" ( echo No encuentro el APK. Corre primero 6-android-local.cmd & pause & exit /b 1 )
echo Telefonos conectados:
adb devices
adb push "%APK%" /sdcard/Download/COLBily-Dev.apk
if errorlevel 1 ( echo No se pudo pasar el archivo. & pause & exit /b 1 )
echo.
echo Listo: en el Redmi abre Archivos ^> Descargas ^> COLBily-Dev.apk e instalalo.
echo Si pregunta, permite instalar apps desde esa aplicacion.
pause
