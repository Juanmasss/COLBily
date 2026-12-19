# COLBily Mobile - Paso 4: crear TU llave de firma de Android (una sola vez en la vida de la app).
# - La guarda FUERA del repo, en C:\Users\<tu usuario>\COLBily-firma\  (nunca se sube a GitHub).
# - Si ya existe una llave CON sus datos, NO la reemplaza (reemplazarla impediria actualizar la app).
# - Te abre la carpeta y la pagina de Secrets de GitHub para que pegues 4 datos.
# No muestra la contrasena en pantalla. El informe (sin contrasenas) va a mobile\.logs\llave.txt
$ErrorActionPreference = 'Continue'
$raiz = (Resolve-Path "$PSScriptRoot\..\..\..").Path
$inf = Join-Path $raiz 'mobile\.logs\llave.txt'
New-Item -ItemType Directory -Force (Split-Path $inf) | Out-Null
function Log($t) { Write-Host $t; Add-Content -Path $inf -Value $t -Encoding utf8 }
Set-Content -Path $inf -Value ("Fecha: " + (Get-Date -Format s)) -Encoding utf8
try {
  $dir = Join-Path $env:USERPROFILE 'COLBily-firma'
  $ks = Join-Path $dir 'colbily-release.keystore'
  $datos = Join-Path $dir 'LEEME-datos-de-la-llave.txt'
  $b64 = Join-Path $dir 'ANDROID_KEYSTORE_BASE64.txt'
  New-Item -ItemType Directory -Force $dir | Out-Null
  Log "Carpeta: $dir"

  $java = [Environment]::GetEnvironmentVariable('JAVA_HOME', 'User'); if (-not $java) { $java = $env:JAVA_HOME }
  $keytool = Join-Path $java 'bin\keytool.exe'
  Log "keytool: $keytool (existe: $(Test-Path $keytool))"
  if (-not (Test-Path $keytool)) { throw "No encuentro keytool. Corre primero el paso 3." }

  # Una llave sin su archivo de datos no sirve (no se sabe la contrasena): se aparta y se crea otra.
  if ((Test-Path $ks) -and -not (Test-Path $datos)) {
    $aparte = "$ks.sin-datos-" + (Get-Date -Format 'yyyyMMddHHmmss')
    Move-Item $ks $aparte
    Log "Habia una llave sin datos (de un intento anterior). La aparte como $(Split-Path $aparte -Leaf) y creo una nueva."
  }

  if (Test-Path $ks) {
    Log "Ya tienes una llave con sus datos. No la toco."
  } else {
    $abc = [char[]]'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789'
    $bytes = New-Object byte[] 28; [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
    $pw = -join ($bytes | ForEach-Object { $abc[$_ % $abc.Length] })
    # Primero se guardan los datos, despues se crea la llave: asi nunca queda una llave sin contrasena conocida.
    @"
COLBily - llave de firma de Android
====================================
GUARDA ESTA CARPETA EN OTRO LUGAR SEGURO (USB, gestor de contrasenas, Drive privado).
Si pierdes la llave o la contrasena, no podras actualizar COLBily en Android sin desinstalarla.

Datos para GitHub (repo COLBily > Settings > Secrets and variables > Actions > New repository secret):

  ANDROID_KEYSTORE_BASE64   = todo el contenido del archivo ANDROID_KEYSTORE_BASE64.txt
  ANDROID_KEYSTORE_PASSWORD = $pw
  ANDROID_KEY_ALIAS         = colbily
  ANDROID_KEY_PASSWORD      = $pw

Archivo de la llave: $ks
"@ | Out-File -FilePath $datos -Encoding utf8
    $p = Start-Process -FilePath $keytool -NoNewWindow -Wait -PassThru -ArgumentList @(
      '-genkeypair', '-storetype', 'PKCS12', '-keystore', "`"$ks`"", '-alias', 'colbily', '-keyalg', 'RSA', '-keysize', '4096',
      '-validity', '10000', '-storepass', $pw, '-keypass', $pw, '-dname', '"CN=COLBily, O=Juanmasss, C=CO"')
    Log "keytool termino con codigo $($p.ExitCode)"
    if (-not (Test-Path $ks)) { Remove-Item $datos -Force; throw "keytool no creo la llave." }
    Log "Llave creada."
  }
  [Convert]::ToBase64String([IO.File]::ReadAllBytes($ks)) | Out-File -FilePath $b64 -Encoding ascii -NoNewline
  Log "Archivos en la carpeta: $((Get-ChildItem $dir | ForEach-Object Name) -join ', ')"
  Start-Process explorer.exe $dir
  Start-Process 'https://github.com/Juanmasss/COLBily/settings/secrets/actions'
  Write-Host "`nAbre LEEME-datos-de-la-llave.txt y crea los 4 secrets en GitHub. Luego avisale a Claude." -ForegroundColor Green
} catch {
  Log "ERROR: $($_.Exception.Message)"
  Write-Host "Algo fallo. Avisale a Claude (el informe esta en mobile\.logs\llave.txt)." -ForegroundColor Red
}
Read-Host "Presiona Enter para cerrar"
