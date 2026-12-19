# COLBily Mobile - Ver (y manejar) el Redmi en una ventana del PC con scrcpy.
# - La primera vez instala scrcpy (gratis, codigo abierto, de Genymobile) con winget.
# - Usa el adb del Android SDK (el mismo de siempre) para que no choquen dos versiones.
# - Conecta Metro por el cable (adb reverse): COLBily Dev funciona aunque el Wi-Fi no ayude.
# - Abre la ventana "COLBily Redmi". Dejala abierta: Claude la mira y la toca para revisar la app.
#   Para terminar, cierra esa ventana.
# Informe en mobile\.logs\ver-android.txt
$ErrorActionPreference = 'Continue'
$raiz = (Resolve-Path "$PSScriptRoot\..\..\..").Path
$logs = Join-Path $raiz 'mobile\.logs'; New-Item -ItemType Directory -Force $logs | Out-Null
Start-Transcript -Path (Join-Path $logs 'ver-android.txt') -Force | Out-Null

$SDK = [Environment]::GetEnvironmentVariable('ANDROID_HOME', 'User'); if (-not $SDK) { $SDK = Join-Path $env:LOCALAPPDATA 'Android\Sdk' }
$adb = Join-Path $SDK 'platform-tools\adb.exe'
$env:ADB = $adb                     # scrcpy usa este adb y no el suyo

function Buscar-Scrcpy {
  $c = @((Get-Command scrcpy -ErrorAction SilentlyContinue).Source,
         (Join-Path $env:LOCALAPPDATA 'Microsoft\WinGet\Links\scrcpy.exe')) | Where-Object { $_ -and (Test-Path $_) }
  if ($c) { return @($c)[0] }   # @() para que una sola ruta no se tome letra por letra
  $p = Get-ChildItem (Join-Path $env:LOCALAPPDATA 'Microsoft\WinGet\Packages') -Recurse -Filter scrcpy.exe -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($p) { return $p.FullName }
  return $null
}
$scrcpy = Buscar-Scrcpy
if (-not $scrcpy) {
  Write-Host "Instalando scrcpy (solo la primera vez)..." -ForegroundColor Cyan
  winget install --id Genymobile.scrcpy -e --silent --accept-package-agreements --accept-source-agreements
  $scrcpy = Buscar-Scrcpy
}
if (-not $scrcpy) { Write-Host "No se pudo instalar scrcpy. Avisale a Claude." -ForegroundColor Red; Stop-Transcript | Out-Null; Read-Host "Enter para cerrar"; exit 1 }
Write-Host "scrcpy: $scrcpy"
& $scrcpy --version 2>&1 | Select-Object -First 1

Write-Host "`nTelefonos conectados:" -ForegroundColor Cyan
& $adb devices
$hay = (& $adb devices) -match "`tdevice$"
if (-not $hay) {
  Write-Host "No veo el Redmi. Conectalo con el cable, desbloquealo y acepta 'Permitir depuracion USB'." -ForegroundColor Yellow
  Stop-Transcript | Out-Null; Read-Host "Enter para cerrar"; exit 1
}
& $adb reverse tcp:8081 tcp:8081 | Out-Null
Write-Host "Metro conectado por el cable (en COLBily Dev sirve http://localhost:8081)." -ForegroundColor Green
Stop-Transcript | Out-Null
Remove-Item (Join-Path $logs 'scrcpy-intentos.txt') -ErrorAction SilentlyContinue

Write-Host "`nAbriendo la ventana 'COLBily Redmi'..." -ForegroundColor Green
# scrcpy corre aparte (no depende de esta ventana). Si se cierra solo, se prueba con otro modo de dibujo.
$ok = $false
foreach ($modo in @('', 'opengl', 'direct3d')) {
  $extra = if ($modo) { " --render-driver $modo" } else { '' }
  $out = Join-Path $logs 'scrcpy.txt'; $err = Join-Path $logs 'scrcpy-err.txt'
  # cmd minimizado lanza scrcpy: su ventana sale normal y no depende de esta ventana negra
  $linea = "`"$scrcpy`" --window-title `"COLBily Redmi`" --stay-awake --no-audio --max-size 1280 --window-x 40 --window-y 40$extra > `"$out`" 2> `"$err`""
  $p = Start-Process -FilePath cmd.exe -ArgumentList @('/c', "`"$linea`"") -PassThru -WindowStyle Minimized
  Start-Sleep -Seconds 7
  if (-not $p.HasExited) { $ok = $true; Set-Content (Join-Path $logs 'scrcpy-modo.txt') "modo '$modo' abierto"; break }
  Write-Host "scrcpy se cerro (modo '$modo', codigo $($p.ExitCode)). Pruebo otro modo..." -ForegroundColor Yellow
  Add-Content (Join-Path $logs 'scrcpy-intentos.txt') "modo '$modo' cerro con codigo $($p.ExitCode): $(Get-Content (Join-Path $logs 'scrcpy-err.txt') -Raw)"
}
if ($ok) { Write-Host "Listo: la ventana 'COLBily Redmi' esta abierta. Puedes cerrar ESTA ventana negra; la del Redmi sigue." -ForegroundColor Green }
else { Write-Host "scrcpy no se quedo abierto. Avisale a Claude (mobile\.logs\scrcpy-intentos.txt)." -ForegroundColor Red }
Read-Host "Enter para cerrar esta ventana"
