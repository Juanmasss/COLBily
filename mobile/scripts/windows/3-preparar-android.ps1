# COLBily Mobile - Paso 3: preparar este PC para Android.
# Pide permiso de administrador UNA vez (ventana de Windows "Permitir cambios": toca Si).
# Hace esto, y nada mas:
#   1. Instala Java JDK 17 (Azul Zulu) con winget, si no lo tienes. Tu Java 8 queda igual.
#   2. Configura JAVA_HOME y ANDROID_HOME, y agrega adb/emulador al PATH de tu usuario.
#   3. Acepta las licencias del Android SDK e instala platform-tools, el emulador y una imagen de Android.
#   4. Crea un emulador llamado COLBily_Pixel.
#   5. Abre el puerto 8081 SOLO para equipos de tu red local (para que tu iPhone/Redmi lleguen a Metro).
# Informe en mobile\.logs\preparar.txt
$ErrorActionPreference = 'Continue'
$admin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $admin) {
  Write-Host "Pidiendo permiso de administrador..." -ForegroundColor Cyan
  Start-Process powershell -Verb RunAs -ArgumentList @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', "`"$PSCommandPath`"")
  exit
}
$raiz = (Resolve-Path "$PSScriptRoot\..\..\..").Path
New-Item -ItemType Directory -Force (Join-Path $raiz "mobile\.logs") | Out-Null
Start-Transcript -Path (Join-Path $raiz "mobile\.logs\preparar.txt") -Force | Out-Null
function Paso($t) { Write-Host "`n=== $t ===" -ForegroundColor Cyan }

# 1. JDK 17
Paso "1. Java JDK 17"
function Buscar-JDK17 {
  $c = @()
  foreach ($base in @("$env:ProgramFiles\Zulu", "$env:ProgramFiles\Eclipse Adoptium", "$env:ProgramFiles\Microsoft", "$env:ProgramFiles\Java")) {
    if (Test-Path $base) { $c += Get-ChildItem $base -Directory | Where-Object { $_.Name -match '(zulu-?17|jdk-?17)' } }
  }
  $c | Where-Object { Test-Path (Join-Path $_.FullName 'bin\javac.exe') } | Select-Object -First 1
}
$jdk = Buscar-JDK17
if (-not $jdk) {
  winget install --id Azul.Zulu.17.JDK -e --silent --accept-package-agreements --accept-source-agreements
  $jdk = Buscar-JDK17
}
if ($jdk) { $JAVA = $jdk.FullName; Write-Host "JDK 17: $JAVA" } else { Write-Host "No se pudo instalar el JDK 17" -ForegroundColor Red }

# 2. Variables de entorno (de tu usuario)
Paso "2. Variables de entorno"
$SDK = Join-Path $env:LOCALAPPDATA 'Android\Sdk'
if ($JAVA) { [Environment]::SetEnvironmentVariable('JAVA_HOME', $JAVA, 'User'); $env:JAVA_HOME = $JAVA }
[Environment]::SetEnvironmentVariable('ANDROID_HOME', $SDK, 'User'); $env:ANDROID_HOME = $SDK
$pathU = [Environment]::GetEnvironmentVariable('Path', 'User'); if (-not $pathU) { $pathU = '' }
foreach ($d in @("$SDK\platform-tools", "$SDK\emulator", "$SDK\cmdline-tools\latest\bin")) {
  if (($pathU -split ';') -notcontains $d) { $pathU = ($pathU.TrimEnd(';') + ';' + $d).TrimStart(';') }
}
[Environment]::SetEnvironmentVariable('Path', $pathU, 'User')
$env:Path = "$JAVA\bin;$SDK\platform-tools;$SDK\emulator;$SDK\cmdline-tools\latest\bin;" + $env:Path
Write-Host "JAVA_HOME=$env:JAVA_HOME"; Write-Host "ANDROID_HOME=$env:ANDROID_HOME"

# 3. Android SDK
Paso "3. Android SDK"
$sdkm = "$SDK\cmdline-tools\latest\bin\sdkmanager.bat"
if (-not (Test-Path $sdkm)) {
  Write-Host "Descargando las herramientas de linea de comandos de Android (oficiales de Google)..."
  $zip = Join-Path $env:TEMP 'cmdline-tools.zip'
  Invoke-WebRequest 'https://dl.google.com/android/repository/commandlinetools-win-13114758_latest.zip' -OutFile $zip -UseBasicParsing
  $tmp = Join-Path $env:TEMP 'cmdline-tools-x'; if (Test-Path $tmp) { Remove-Item $tmp -Recurse -Force }
  Expand-Archive $zip -DestinationPath $tmp -Force
  New-Item -ItemType Directory -Force "$SDK\cmdline-tools" | Out-Null
  if (Test-Path "$SDK\cmdline-tools\latest") { Remove-Item "$SDK\cmdline-tools\latest" -Recurse -Force }
  Move-Item "$tmp\cmdline-tools" "$SDK\cmdline-tools\latest"
  Remove-Item $zip -Force
}
if (Test-Path $sdkm) {
  Write-Host "Aceptando licencias..."
  ((("y`n") * 30)) | & $sdkm --licenses | Out-Null
  Write-Host "Instalando platform-tools, emulador e imagen de Android 16 (tarda: son ~2 GB)..."
  & $sdkm --install "platform-tools" "emulator" "cmdline-tools;latest" "system-images;android-36;google_apis;x86_64"
  & $sdkm --list_installed
} else { Write-Host "No encontre sdkmanager" -ForegroundColor Red }

# 4. Emulador
Paso "4. Emulador COLBily_Pixel"
$avdm = "$SDK\cmdline-tools\latest\bin\avdmanager.bat"
$avds = & "$SDK\emulator\emulator.exe" -list-avds 2>$null
if ($avds -contains 'COLBily_Pixel') { Write-Host "Ya existe" }
elseif (Test-Path $avdm) {
  'no' | & $avdm create avd -n COLBily_Pixel -k "system-images;android-36;google_apis;x86_64" -d pixel_7 --force
  & "$SDK\emulator\emulator.exe" -list-avds
}

# 5. Firewall para Metro
Paso "5. Puerto 8081 para Metro (solo red local)"
if (-not (Get-NetFirewallRule -DisplayName 'COLBily Metro 8081' -ErrorAction SilentlyContinue)) {
  New-NetFirewallRule -DisplayName 'COLBily Metro 8081' -Description 'Deja que tu telefono (misma red) se conecte a Metro para COLBily Dev' `
    -Direction Inbound -Protocol TCP -LocalPort 8081 -RemoteAddress LocalSubnet -Action Allow -Profile Any | Out-Null
}
Get-NetFirewallRule -DisplayName 'COLBily Metro 8081' | Select-Object DisplayName, Enabled, Direction, Action | Format-Table

Paso "Comprobacion"
& "$JAVA\bin\java.exe" -version 2>&1
& "$SDK\platform-tools\adb.exe" version 2>&1
Write-Host "`nListo. Cierra esta ventana. (Las terminales que ya tenias abiertas no ven las variables nuevas: abre una nueva.)" -ForegroundColor Green
Stop-Transcript | Out-Null
Read-Host "Presiona Enter para cerrar"
