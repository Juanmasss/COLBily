# COLBily Mobile - Paso 4: crear TU llave de firma de Android (una sola vez en la vida de la app).
# - La guarda FUERA del repo, en C:\Users\<tu usuario>\COLBily-firma\  (nunca se sube a GitHub).
# - Si ya existe, NO la reemplaza (reemplazarla impediria actualizar la app).
# - Te abre la carpeta y la pagina de Secrets de GitHub para que pegues 4 datos.
# No muestra la contrasena en pantalla ni la guarda en el informe.
$ErrorActionPreference = 'Stop'
$dir = Join-Path $env:USERPROFILE 'COLBily-firma'
$ks = Join-Path $dir 'colbily-release.keystore'
$datos = Join-Path $dir 'LEEME-datos-de-la-llave.txt'
$b64 = Join-Path $dir 'ANDROID_KEYSTORE_BASE64.txt'
New-Item -ItemType Directory -Force $dir | Out-Null

$java = [Environment]::GetEnvironmentVariable('JAVA_HOME', 'User')
if (-not $java) { $java = $env:JAVA_HOME }
$keytool = Join-Path $java 'bin\keytool.exe'
if (-not (Test-Path $keytool)) { Write-Host "No encuentro keytool. Corre primero el paso 3." -ForegroundColor Red; Read-Host "Enter para cerrar"; exit 1 }

if (Test-Path $ks) {
  Write-Host "Ya tienes una llave en $ks. No la toco." -ForegroundColor Yellow
} else {
  $abc = [char[]]'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789'
  $bytes = New-Object byte[] 28; [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
  $pw = -join ($bytes | ForEach-Object { $abc[$_ % $abc.Length] })
  & $keytool -genkeypair -storetype PKCS12 -keystore $ks -alias colbily -keyalg RSA -keysize 4096 -validity 10000 `
    -storepass $pw -keypass $pw -dname "CN=COLBily, O=Juanmasss, C=CO" 2>&1 | Out-Null
  if (-not (Test-Path $ks)) { Write-Host "No se pudo crear la llave" -ForegroundColor Red; Read-Host "Enter para cerrar"; exit 1 }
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
  Write-Host "Llave creada." -ForegroundColor Green
}
[Convert]::ToBase64String([IO.File]::ReadAllBytes($ks)) | Out-File -FilePath $b64 -Encoding ascii -NoNewline
Write-Host "Abriendo la carpeta de la llave y la pagina de Secrets de GitHub..."
Start-Process explorer.exe $dir
Start-Process 'https://github.com/Juanmasss/COLBily/settings/secrets/actions'
Write-Host "`nAbre LEEME-datos-de-la-llave.txt y crea los 4 secrets en GitHub. Luego avisale a Claude." -ForegroundColor Green
Read-Host "Presiona Enter para cerrar"
