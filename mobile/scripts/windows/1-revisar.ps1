# COLBily Mobile - Paso 1: revisar que hay instalado en este computador.
# No instala ni cambia nada. Solo escribe un informe en mobile\.logs\revisar.txt
$raiz = (Resolve-Path "$PSScriptRoot\..\..\..").Path
$logs = Join-Path $raiz "mobile\.logs"
New-Item -ItemType Directory -Force $logs | Out-Null
$log = Join-Path $logs "revisar.txt"
$o = New-Object System.Collections.Generic.List[string]
function V($titulo, $cmd) {
  $o.Add("== $titulo")
  try { $r = (& cmd /c "$cmd 2>&1") | Out-String; $o.Add($r.Trim()) } catch { $o.Add("ERROR: $_") }
}
$o.Add("Fecha: " + (Get-Date -Format s))
$os = Get-CimInstance Win32_OperatingSystem
$o.Add("Windows: " + $os.Caption + " " + $os.Version + " (" + $os.OSArchitecture + ")")
$cpu = Get-CimInstance Win32_Processor
$o.Add("CPU: " + $cpu.Name + " | Virtualizacion en firmware: " + $cpu.VirtualizationFirmwareEnabled)
$o.Add("RAM GB: " + [math]::Round($os.TotalVisibleMemorySize/1MB,1))
$c = Get-PSDrive C; $o.Add("Disco C libre GB: " + [math]::Round($c.Free/1GB,1))
V "node" "node -v"
V "npm" "npm -v"
V "git" "git --version"
V "java" "java -version"
V "javac" "javac -version"
V "adb (donde)" "where adb"
V "adb" "adb version"
V "winget" "winget --version"
V "JAVA_HOME" "echo %JAVA_HOME%"
V "ANDROID_HOME" "echo %ANDROID_HOME%"
V "ANDROID_SDK_ROOT" "echo %ANDROID_SDK_ROOT%"
$o.Add("== Android SDK en la ruta por defecto: " + (Test-Path "$env:LOCALAPPDATA\Android\Sdk"))
$o.Add("== Android Studio instalado: " + ((Test-Path "$env:ProgramFiles\Android\Android Studio") -or (Test-Path "$env:LOCALAPPDATA\Programs\Android Studio")))
V "Hyper-V / plataforma de hipervisor" "powershell -NoProfile -Command ""(Get-CimInstance Win32_ComputerSystem).HypervisorPresent"""
$o.Add("== Red")
try { Get-NetConnectionProfile | ForEach-Object { $o.Add("  " + $_.InterfaceAlias + " | red: " + $_.Name + " | tipo: " + $_.NetworkCategory) } } catch { $o.Add("  no se pudo leer") }
try { Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.IPAddress -notlike '127.*' -and $_.IPAddress -notlike '169.254*' } | ForEach-Object { $o.Add("  IP: " + $_.IPAddress + " (" + $_.InterfaceAlias + ")") } } catch {}
Set-Location $raiz
V "git rama" "git branch --show-current"
V "git estado" "git status --short"
V "git ultimo commit" "git log --oneline -1"
V "git remoto" "git remote -v"
V "git usuario" "git config user.name"
$o | Out-File -FilePath $log -Encoding utf8
Write-Host ""
Write-Host "Listo. Informe guardado en $log" -ForegroundColor Green
Write-Host "Ya puedes cerrar esta ventana."
