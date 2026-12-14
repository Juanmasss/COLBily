# COLBily Mobile - Compilar COLBily Dev EN ESTE PC e instalarla en el Android conectado por USB (o el emulador).
# - Mientras compila, el PC NO se suspende (se lo pide a Windows solo durante este script).
# - Usa el CMake nuevo del paso 3b (entiende rutas largas). Si falta, avisa.
# - La primera vez tarda bastante; las siguientes, poco.
$ErrorActionPreference = 'Continue'
$repo = (Resolve-Path "$PSScriptRoot\..\..\..").Path
$mobile = Join-Path $repo 'mobile'
$logs = Join-Path $mobile '.logs'; New-Item -ItemType Directory -Force $logs | Out-Null
$log = Join-Path $logs 'android-local.txt'
Set-Location $mobile

$cmake = [Environment]::GetEnvironmentVariable('COLBILY_CMAKE_DIR', 'User')
$largas = (Get-ItemProperty 'HKLM:\SYSTEM\CurrentControlSet\Control\FileSystem' -ErrorAction SilentlyContinue).LongPathsEnabled
if (-not $cmake -or -not (Test-Path "$cmake\bin\ninja.exe") -or $largas -ne 1) {
  Write-Host "Falta el paso 3b (rutas largas). Corre 3b-rutas-largas.cmd, reinicia el PC y vuelve a intentar." -ForegroundColor Yellow
  Read-Host "Enter para cerrar"; exit 1
}

# 1. No suspender mientras compila
Add-Type -Namespace COLBily -Name Energia -MemberDefinition '[DllImport("kernel32.dll")] public static extern uint SetThreadExecutionState(uint f);'
[COLBily.Energia]::SetThreadExecutionState([uint32]'0x80000001') | Out-Null
Write-Host "El PC no se va a suspender mientras compila." -ForegroundColor Cyan

# 2. Limpiar restos de intentos anteriores (la unidad R: y las cachés con rutas mezcladas)
if ((subst) -match '^R:\\: => ') { if (Test-Path 'R:\mobile\app.config.ts') { subst R: /D } }
if (-not (Test-Path 'android\.colbily-cmake')) {
  if (Test-Path 'android\gradlew.bat') { & 'android\gradlew.bat' -p android --stop 2>$null | Out-Null }
  Write-Host "Limpiando compilaciones anteriores..."
  if (Test-Path 'android') { Remove-Item 'android' -Recurse -Force -ErrorAction SilentlyContinue }
  Get-ChildItem 'node_modules' -Directory -ErrorAction SilentlyContinue | ForEach-Object {
    foreach ($d in @('android\build', 'android\.cxx')) { $p = Join-Path $_.FullName $d; if (Test-Path $p) { Remove-Item $p -Recurse -Force -ErrorAction SilentlyContinue } }
  }
}

# 3. Dependencias, proyecto Android y CMake nuevo
if (-not (Test-Path 'node_modules')) { Write-Host "Instalando dependencias..."; npm install }
$env:APP_VARIANT = 'development'
if (-not (Test-Path 'android')) { npx expo prebuild --platform android --no-install }
$cm = $cmake -replace '\\', '\\' -replace ':', '\:'
$lp = 'android\local.properties'
$txt = if (Test-Path $lp) { (Get-Content $lp) -notmatch '^cmake\.dir=' } else { @() }
$txt += "cmake.dir=$cm"
Set-Content -Path $lp -Value $txt -Encoding ascii
Set-Content 'android\.colbily-cmake' 'ok'
Write-Host "CMake: $cmake" -ForegroundColor Cyan

Write-Host "`nTelefonos conectados:" -ForegroundColor Cyan
adb devices

# 4. Compilar e instalar (sin Metro; Metro se abre con 5-metro.cmd)
npx expo run:android --no-bundler 2>&1 | Tee-Object -FilePath $log
$ok = $LASTEXITCODE -eq 0

[COLBily.Energia]::SetThreadExecutionState([uint32]'0x80000000') | Out-Null
if ($ok) { Write-Host "`nListo: COLBily Dev quedo instalada. Ahora abre 5-metro.cmd." -ForegroundColor Green }
else { Write-Host "`nAlgo fallo. Avisale a Claude (informe en mobile\.logs\android-local.txt)." -ForegroundColor Red }
Read-Host "Presiona Enter para cerrar"
