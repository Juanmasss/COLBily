@echo off
rem COLBily Mobile - Conectar COLBily Dev a Metro POR EL CABLE USB (sin Wi-Fi ni firewall). Solo Android.
rem Deja abierta la ventana de 5-metro.cmd. Si desconectas el cable, vuelve a correr este archivo.
adb devices
adb reverse tcp:8081 tcp:8081
if errorlevel 1 ( echo No se pudo. Revisa que el Redmi este conectado y con Depuracion USB. & pause & exit /b 1 )
echo.
echo Listo. En COLBily Dev escribe esta direccion:  http://localhost:8081
echo (o cierra y abre la app: puede que aparezca sola en la lista)
pause
