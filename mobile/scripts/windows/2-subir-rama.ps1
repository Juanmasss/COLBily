# COLBily Mobile - Paso 2: crear la rama feature/colbily-mobile y subirla a GitHub.
# - NO toca la rama main: agrega mobile/, .github/workflows, .assetsignore y, si cambiaron, la web ya sellada
#   (index.html = la pagina de inicio, inicio.js, entrar.js, app.html = la app web, sw.js, manifest, _headers y cloudflare/,
#   que arma herramientas/empacar.py). La web publica solo cambia cuando eso llega a main.
# - Si encuentra otros cambios sin guardar, se detiene sin subir nada.
# - Al subir, GitHub Actions empieza a compilar el APK y el IPA solo.
$ErrorActionPreference = 'Continue'
$raiz = (Resolve-Path "$PSScriptRoot\..\..\..").Path
Set-Location $raiz
New-Item -ItemType Directory -Force (Join-Path $raiz "mobile\.logs") | Out-Null
Start-Transcript -Path (Join-Path $raiz "mobile\.logs\subir.txt") -Force | Out-Null
$rama = 'feature/colbily-mobile'

$otros = git status --porcelain | Where-Object {
  $_ -notmatch '^\?\? mobile/' -and $_ -notmatch '^(\?\?|A |M | M|AM) mobile/' -and
  $_ -notmatch '^\?\? \.github/' -and $_ -notmatch '^(\?\?|A |M | M|AM) \.github/workflows/mobile-' -and
  $_ -notmatch '^( M|M |MM) \.assetsignore$' -and
  $_ -notmatch '^(\?\?|A |M | M|MM|R |D | D) (index\.html|app\.html|inicio\.js|entrar\.js|sw\.js|manifest\.webmanifest|_headers|cloudflare/.+|herramientas/empacar\.py|README\.md|docs/.+|index\.html -> app\.html)$' -and
  $_ -notmatch '__pycache__'
}
if ($otros) {
  Write-Host "Hay cambios que no son de la app movil. No subo nada:" -ForegroundColor Yellow
  $otros | ForEach-Object { Write-Host "  $_" }
  Stop-Transcript | Out-Null; exit 1
}

$actual = git branch --show-current
if ($actual -eq 'main') {
  git show-ref --verify --quiet "refs/heads/$rama"
  if ($LASTEXITCODE -eq 0) { git switch $rama } else { git switch -c $rama }
} elseif ($actual -ne $rama) {
  Write-Host "Estas en la rama '$actual'. No hago nada para no mezclar cosas." -ForegroundColor Yellow
  Stop-Transcript | Out-Null; exit 1
}
if ((git branch --show-current) -ne $rama) { Write-Host "No pude cambiar a la rama $rama" -ForegroundColor Red; Stop-Transcript | Out-Null; exit 1 }

git add -A -- mobile .github/workflows .assetsignore index.html app.html inicio.js entrar.js sw.js manifest.webmanifest _headers cloudflare herramientas/empacar.py README.md docs
Write-Host "`nLo que se va a guardar:" -ForegroundColor Cyan
git status --short
git diff --cached --quiet
if ($LASTEXITCODE -ne 0) {
  # El mensaje lo deja Claude en mobile\.logs\mensaje.txt (si no, uno generico)
  $msgF = Join-Path $raiz "mobile\.logs\mensaje.txt"
  if (Test-Path $msgF) { git commit -F $msgF; Remove-Item $msgF } else { git commit -m "COLBily Mobile: cambios" }
}
git push -u origin $rama
if ($LASTEXITCODE -eq 0) {
  Write-Host "`nListo: la rama $rama esta en GitHub y main sigue igual." -ForegroundColor Green
} else {
  Write-Host "`nNo se pudo subir. Si se abrio una ventana para iniciar sesion en GitHub, hazlo y vuelve a correr este paso." -ForegroundColor Red
}
git log --oneline -3
Stop-Transcript | Out-Null
