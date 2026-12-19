"""COLBily · sella app.html y arma lo que se sube a Cloudflare.

La app web es app.html (se abre en colbily.com/app). index.html es la página de inicio
(colbily.com), con su código en inicio.js y entrar.js: no tiene scripts escritos adentro.

Córrelo SIEMPRE después de cambiar app.html, excel.js o un archivo de vendor/:
    python herramientas/empacar.py

Qué hace:
  1. SELLA app.html (en su lugar):
     · la huella SRI (sha384) de vendor/supabase-*.js en su <script integrity="…">
     · las huellas de Chart.js y excel.js en  const SRI={chart:'…',excel:'…'}
     · la Content-Security-Policy: el sha256 de cada <script> escrito dentro de app.html.
       Sin esto, el navegador NO corre un script que cambiaste (y la consola lo dice).
  2. ARMA cloudflare/sitio (para subir como carpeta a Cloudflare Pages) con su archivo _headers,
     cloudflare/sitio.zip y cloudflare/worker.js (un Worker de un solo archivo con todo adentro).
  3. Revisa que no quede ninguna llave secreta en lo que se va a publicar.

Para un Supabase propio (no *.supabase.co), agrega su dirección en CONEXIONES_EXTRA.
"""
import base64, hashlib, json, mimetypes, os, re, shutil, sys

APP = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))     # la carpeta COLBily
SITIO = f'{APP}/cloudflare/sitio'

# ---- a dónde puede conectarse la app. Si tienes Supabase en tu propio servidor, agrega su dirección:
#      CONEXIONES_EXTRA = ['https://supabase.midominio.com', 'wss://supabase.midominio.com']
CONEXIONES_EXTRA = []

ARCH = ['index.html', 'app.html', 'inicio.js', 'entrar.js', 'sw.js', 'excel.js', 'emojis.json', 'manifest.webmanifest',
        'sql/instalar.sql', 'sql/actualizar.sql', 'sql/migrar-a-colbily.sql',
        'icons/icon-512.png', 'icons/icon-192.png', 'icons/apple-touch-icon.png',
        'icons/favicon-32.png', 'icons/favicon-16.png', 'icons/favicon.ico']
VENDOR = sorted(f'vendor/{f}' for f in os.listdir(f'{APP}/vendor') if f.endswith('.js'))
ARCH += VENDOR + sorted(f'vendor/{f}' for f in os.listdir(f'{APP}/vendor') if f.startswith('LICENSE'))

leer = lambda a: open(f'{APP}/{a}', 'rb').read()
sri = lambda a: 'sha384-' + base64.b64encode(hashlib.sha384(leer(a)).digest()).decode()


def sellar():
    h = open(f'{APP}/app.html', encoding='utf-8').read()
    # 1. supabase-js: <script src="vendor/supabase-X.js" integrity="…">
    sup = [v for v in VENDOR if os.path.basename(v).startswith('supabase-')]
    cha = [v for v in VENDOR if os.path.basename(v).startswith('chart-')]
    assert len(sup) == 1 and len(cha) == 1, 'en vendor/ tiene que haber un supabase-*.js y un chart-*.js'
    h, n = re.subn(r'<script src="vendor/supabase-[^"]+" integrity="[^"]*"></script>',
                   f'<script src="{sup[0]}" integrity="{sri(sup[0])}"></script>', h)
    assert n == 1, 'no encontré el <script src="vendor/supabase-…" integrity="…"> en app.html'
    h, n = re.subn(r"s\.src='vendor/chart-[^']+';", f"s.src='{cha[0]}';", h)
    assert n == 1, 'no encontré la carga de Chart.js'
    # 2. las huellas de lo que se carga después
    h, n = re.subn(r"const SRI=\{chart:'[^']*',excel:'[^']*'\};",
                   f"const SRI={{chart:'{sri(cha[0])}',excel:'{sri('excel.js')}'}};", h)
    assert n == 1, 'no encontré  const SRI={chart:…,excel:…};  en app.html'
    # 3. la política: sha256 de cada <script> escrito en el archivo (después de poner las huellas)
    sin_coment = re.sub(r'<!--[\s\S]*?-->', '', h)            # un <script> dentro de un comentario no cuenta
    scripts = re.findall(r'<script>([\s\S]*?)</script>', sin_coment)
    hs = ' '.join("'sha256-" + base64.b64encode(hashlib.sha256(s.encode('utf-8')).digest()).decode() + "'" for s in scripts)
    conex = ' '.join(['https://*.supabase.co', 'wss://*.supabase.co'] + CONEXIONES_EXTRA)
    csp = ("default-src 'self'; script-src 'self' " + hs + "; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; "
           "font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: blob:; connect-src 'self' " + conex + "; "
           "manifest-src 'self'; worker-src 'self'; frame-src 'none'; object-src 'none'; base-uri 'none'; "
           "form-action 'none'")
    h, n = re.subn(r'(<meta http-equiv="Content-Security-Policy" id="csp" content=")[^"]*(">)',
                   lambda m: m.group(1) + csp + m.group(2), h)
    assert n == 1, 'no encontré la <meta> de Content-Security-Policy en app.html'
    assert '<script>' not in open(f'{APP}/index.html', encoding='utf-8').read(), 'index.html (la página de inicio) no puede tener scripts escritos adentro: van en inicio.js'
    open(f'{APP}/app.html', 'w', encoding='utf-8').write(h)
    print(f'app.html sellado: {len(scripts)} scripts en la política, SRI de {sup[0]}, {cha[0]} y excel.js')
    return csp


def revisar_secretos():
    """Nada que parezca una llave secreta puede salir publicado."""
    malo = re.compile(rb'sb_secret_[A-Za-z0-9_-]{10,}|"role"\s*:\s*"service_role"|service_role_key\s*[:=]')
    for a in ARCH:
        if a.startswith('vendor/'): continue
        raw = leer(a)
        if malo.search(raw): sys.exit(f'ALTO: {a} parece tener una llave secreta. No se empacó nada.')
        for tok in re.findall(rb'eyJ[A-Za-z0-9_-]{10,}\.(eyJ[A-Za-z0-9_-]{10,})\.[A-Za-z0-9_-]{10,}', raw):
            try:
                p = json.loads(base64.urlsafe_b64decode(tok + b'=' * (-len(tok) % 4)))
                if p.get('role') not in (None, 'anon'): sys.exit(f'ALTO: {a} tiene una llave con rol {p.get("role")}.')
            except ValueError:
                pass


def encabezados(csp):
    return {
        'Content-Security-Policy': csp + "; frame-ancestors 'none'",
        'X-Frame-Options': 'DENY',
        'X-Content-Type-Options': 'nosniff',
        'Referrer-Policy': 'no-referrer',
        'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()',
        'Strict-Transport-Security': 'max-age=31536000',
        'Cross-Origin-Opener-Policy': 'same-origin',
        'Cross-Origin-Resource-Policy': 'same-origin',
    }


def armar(csp):
    shutil.rmtree(SITIO, ignore_errors=True)
    for a in ARCH:
        os.makedirs(os.path.dirname(f'{SITIO}/{a}'), exist_ok=True)
        shutil.copy(f'{APP}/{a}', f'{SITIO}/{a}')
    H = encabezados(csp)
    # Cloudflare Pages: los encabezados de seguridad para todo, y caché larga para vendor/ (tienen versión y SRI)
    hdr = ('/*\n' + ''.join(f'  {k}: {v}\n' for k, v in H.items()) +
           '/index.html\n  Cache-Control: no-cache\n/\n  Cache-Control: no-cache\n/app\n  Cache-Control: no-cache\n/app.html\n  Cache-Control: no-cache\n'
           '/inicio.js\n  Cache-Control: no-cache\n/entrar.js\n  Cache-Control: no-cache\n/sw.js\n  Cache-Control: no-cache\n'
           '/vendor/*\n  Cache-Control: public, max-age=31536000, immutable\n')
    open(f'{SITIO}/_headers', 'w', encoding='utf-8').write(hdr)
    # el mismo, en la raíz: lo usa el Worker conectado a GitHub (wrangler.jsonc + .assetsignore)
    open(f'{APP}/_headers', 'w', encoding='utf-8').write(hdr)
    TIPOS = {'.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8',
             '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json',
             '.sql': 'text/plain; charset=utf-8', '.png': 'image/png', '.ico': 'image/x-icon',
             '.md': 'text/plain; charset=utf-8', '.txt': 'text/plain; charset=utf-8'}
    fs = {}
    for a in ARCH:
        ext = os.path.splitext(a)[1]; raw = leer(a)
        if ext in ('.png', '.ico'): fs['/' + a] = {'t': TIPOS[ext], 'b': 1, 'd': base64.b64encode(raw).decode()}
        else: fs['/' + a] = {'t': TIPOS[ext], 'd': raw.decode('utf-8')}
    w = '''/* COLBily · Toda tu plata en un solo lugar.
   Worker de Cloudflare de un solo archivo: trae la app completa adentro
   (la página de inicio, la app, sw.js, excel.js, librerías, emojis, íconos y los SQL).
   Cómo subirlo: Cloudflare › Workers & Pages › Create › Worker › Edit code,
   borra lo que trae, pega TODO este archivo y toca Deploy.
   No guarda datos ni llaves: cada persona conecta su propio Supabase desde la app.
   Lo arma herramientas/empacar.py: no lo edites a mano. */
const ARCHIVOS = ''' + json.dumps(fs, ensure_ascii=False) + ''';
const SEGURIDAD = ''' + json.dumps(H, ensure_ascii=False, indent=2) + ''';

export default {
  async fetch(request) {
    if (request.method !== 'GET' && request.method !== 'HEAD')
      return new Response('Método no permitido', { status: 405, headers: { ...SEGURIDAD, allow: 'GET, HEAD' } });
    const url = new URL(request.url);
    if (url.protocol === 'http:') { url.protocol = 'https:'; return Response.redirect(url.toString(), 301); }
    let ruta;
    try { ruta = decodeURIComponent(url.pathname); } catch (e) { ruta = ''; }
    if (ruta === '/' || ruta === '') ruta = '/index.html';
    if (ruta === '/app/') { url.pathname = '/app'; return Response.redirect(url.toString(), 301); }   // sin la / final: así cargan vendor/, icons/…
    if (ruta === '/app') ruta = '/app.html';
    const f = Object.prototype.hasOwnProperty.call(ARCHIVOS, ruta) ? ARCHIVOS[ruta] : null;
    if (!f) return new Response('No encontramos esta página.', { status: 404, headers: { ...SEGURIDAD, 'content-type': 'text/plain; charset=utf-8' } });
    const cuerpo = f.b ? Uint8Array.from(atob(f.d), c => c.charCodeAt(0)) : f.d;
    return new Response(request.method === 'HEAD' ? null : cuerpo, { headers: {
      ...SEGURIDAD,
      'content-type': f.t,
      'cache-control': ['/index.html', '/app.html', '/inicio.js', '/entrar.js', '/sw.js'].includes(ruta) ? 'no-cache'
        : ruta.startsWith('/vendor/') ? 'public, max-age=31536000, immutable' : 'public, max-age=3600'
    } });
  }
};
'''
    open(f'{APP}/cloudflare/worker.js', 'w', encoding='utf-8').write(w)
    print('worker.js', len(w.encode()) // 1024, 'KB')
    if os.path.exists(f'{APP}/cloudflare/sitio.zip'): os.remove(f'{APP}/cloudflare/sitio.zip')
    shutil.make_archive(f'{APP}/cloudflare/sitio', 'zip', SITIO)
    print('cloudflare/sitio y sitio.zip listos')


if __name__ == '__main__':
    csp = sellar()
    revisar_secretos()
    armar(csp)
