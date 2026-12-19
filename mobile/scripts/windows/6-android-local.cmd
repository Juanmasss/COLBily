@echo off
rem COLBily Mobile - Compilar COLBily Dev en este PC e instalarla en el Android por USB (necesita el paso 3b una vez).
rem El PC no se suspende mientras compila.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp06-android-local.ps1"
