# COLBily Mobile - Paso 3b (una sola vez): permitir rutas largas en Windows para compilar Android.
# React Native compila partes en C++ que crean rutas de mas de 260 letras, el limite viejo de Windows.
# Pide permiso de administrador UNA vez y hace esto, y nada mas:
#   1. Activa "rutas largas" en Windows (LongPathsEnabled = 1). Es un ajuste oficial de Microsoft.
#   2. Activa rutas largas en Git (core.longpaths).
#   3. Instala una version nueva de CMake/Ninja del Android SDK que si entiende rutas largas.
# Informe en mobile\.logs\rutas-largas.txt
$ErrorActionPreference = 'Continue'
$admin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $admin) {
  Start-Process powershell -Verb RunAs -ArgumentList @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', "`"$PSCommandPath`"")
  exit
}
$raiz = (Resolve-Path "$PSScriptRoot\..\..\..").Path
Start-Transcript -Path (Join-Path $raiz "mobile\.logs\rutas-largas.txt") -Force | Out-Null

Write-Host "`n=== 1. Rutas largas en Windows ===" -ForegroundColor Cyan
New-ItemProperty -Path 'HKLM:\SYSTEM\CurrentControlSet\Control\FileSystem' -Name 'LongPathsEnabled' -Value 1 -PropertyType DWORD -Force | Out-Null
Write-Host ("LongPathsEnabled = " + (Get-ItemProperty 'HKLM:\SYSTEM\CurrentControlSet\Control\FileSystem').LongPathsEnabled)

Write-Host "`n=== 2. Rutas largas en Git ===" -ForegroundColor Cyan
git config --system core.longpaths true
Write-Host ("core.longpaths = " + (git config --system --get core.longpaths))

Write-Host "`n=== 3. CMake nuevo del Android SDK ===" -ForegroundColor Cyan
$SDK = [Environment]::GetEnvironmentVariable('ANDROID_HOME', 'User'); if (-not $SDK) { $SDK = Join-Path $env:LOCALAPPDATA 'Android\Sdk' }
$env:JAVA_HOME = [Environment]::GetEnvironmentVariable('JAVA_HOME', 'User')
$sdkm = Get-ChildItem "$SDK\cmdline-tools" -Recurse -Filter sdkmanager.bat -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty FullName
Write-Host "sdkmanager: $sdkm"
$lista = & $sdkm --list 2>$null | Select-String -Pattern '^\s*cmake;(3\.31\.\d+)' | ForEach-Object { $_.Matches[0].Groups[1].Value } | Sort-Object { [version]$_ } -Unique
$ver = $lista | Select-Object -Last 1
if (-not $ver) { $ver = '3.31.6' }
Write-Host "Instalando cmake;$ver"
& $sdkm --install "cmake;$ver"
$ninja = "$SDK\cmake\$ver\bin\ninja.exe"
if (Test-Path $ninja) { Write-Host ("Ninja: " + (& $ninja --version)); Write-Host ("CMake: " + ((& "$SDK\cmake\$ver\bin\cmake.exe" --version) | Select-Object -First 1)) }
[Environment]::SetEnvironmentVariable('COLBILY_CMAKE_DIR', "$SDK\cmake\$ver", 'User')
Write-Host "COLBILY_CMAKE_DIR = $SDK\cmake\$ver"

Write-Host "`nListo. IMPORTANTE: reinicia el PC antes de compilar, para que Windows aplique las rutas largas." -ForegroundColor Green
Stop-Transcript | Out-Null
Read-Host "Presiona Enter para cerrar"
