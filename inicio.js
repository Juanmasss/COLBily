/* COLBily · la página de inicio (colbily.com). La app web está en /app. */
(function () {
  'use strict';

  /* ---------- la versión publicada en GitHub Releases ----------
     Cambia VERSION cuando publiques otra: los botones de descarga apuntan a esos archivos. */
  var VERSION = '1.0.0';
  var REL = 'https://github.com/Juanmasss/COLBily/releases/download/mobile-v' + VERSION + '/';
  var APK = REL + 'COLBily-Android-v' + VERSION + '.apk';
  var IPA = REL + 'COLBily-iOS-v' + VERSION + '-unsigned.ipa';

  var quieto = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  /* ---------- las paletas de la app (las mismas 21 de COLBily web) ---------- */
  var PALETAS = [
    ['principal', 'COLBily', ['#0A211D', '#102E29', '#1F4A42', '#F5F8F6', '#29C795', '#55DDE0']],
    ['blanco-negro', 'Blanco y negro', ['#FFFFFF', '#F4F4F5', '#D4D4D8', '#18181B', '#111111', '#52525B']],
    ['bosque-cafe', 'Verde bosque y café', ['#101713', '#19251C', '#344B39', '#F1E9D8', '#7DBB88', '#B98A61']],
    ['blanco-apple', 'Blanco Apple', ['#F5F5F7', '#FFFFFF', '#D2D2D7', '#1D1D1F', '#007AFF', '#34C759']],
    ['negro-oled', 'Negro OLED', ['#000000', '#0A0A0A', '#292929', '#F5F5F5', '#FFFFFF', '#A3A3A3']],
    ['esmeralda', 'Esmeralda financiera', ['#071A16', '#0D2921', '#205445', '#E4FFF5', '#34D399', '#7DE0BD']],
    ['cafe-crema', 'Café y crema', ['#211A17', '#30251F', '#5B4437', '#F6EBDD', '#D4A373', '#E8C9A6']],
    ['azul-ejecutivo', 'Azul ejecutivo', ['#071426', '#0D2038', '#243D5D', '#EAF2FF', '#4C9AFF', '#55D6D0']],
    ['blanco-azul', 'Blanco y azul', ['#F3F6FB', '#FFFFFF', '#DCE4EF', '#172033', '#3468F5', '#16A6C9']],
    ['grafito-naranja', 'Grafito y naranja', ['#141414', '#202020', '#393939', '#F5F5F5', '#FF922B', '#FFC078']],
    ['vino-rosa', 'Vino y rosa', ['#1D1019', '#2B1825', '#543046', '#FFF0F6', '#F06595', '#D8A7C7']],
    ['morado-lavanda', 'Morado y lavanda', ['#100D1D', '#1B1530', '#403260', '#F3EDFF', '#A78BFA', '#E0B7FF']],
    ['cian', 'Cian tecnológico', ['#061317', '#0B2026', '#1A414B', '#E6FCFF', '#22D3EE', '#4ADEDE']],
    ['oliva-arena', 'Verde oliva y arena', ['#191B12', '#25291B', '#484C32', '#F2F0DE', '#A3B86C', '#D6C79A']],
    ['petroleo-oro', 'Azul petróleo y oro', ['#0D1D22', '#142A30', '#2D4850', '#F2F1E8', '#D9AE58', '#6CC6C0']],
    ['rojo-oscuro', 'Rojo oscuro', ['#180C10', '#271319', '#4A252D', '#FFECEF', '#FF647C', '#E5A0AA']],
    ['menta-blanco', 'Menta y blanco', ['#F0FAF6', '#FFFFFF', '#D0E7DC', '#17362C', '#249B76', '#91D9B7']],
    ['arena-terracota', 'Arena y terracota', ['#F6F0E6', '#FFF9F0', '#E5D6C3', '#34271F', '#C66B45', '#D7A17B']],
    ['noche-plata', 'Azul noche y plata', ['#0C111B', '#151D2A', '#303C4D', '#EDF2F8', '#8BB4E8', '#B6C2D2']],
    ['amarillo-carbon', 'Amarillo y carbón', ['#141414', '#202020', '#404040', '#FAFAF5', '#FACC15', '#F59E0B']],
    ['cyberpunk', 'Cyberpunk', ['#090714', '#151126', '#3A2859', '#F8F4FF', '#F472F5', '#22D3EE']]
  ].map(function (p) { return { id: p[0], n: p[1], c: p[2] }; });
  var PAL = {}; PALETAS.forEach(function (p) { PAL[p.id] = p; });

  /* los estilos del logo (los de la web) */
  var ESTILOS = [
    ['original', 'Original'], ['liquid-glass', 'Liquid Glass'], ['cyberpunk-hud', 'Cyberpunk HUD'], ['neo-brutalism', 'Neo-Brutalism'],
    ['aurora-glass', 'Aurora Glass'], ['gradient-classic', 'Gradient Classic'], ['retro-terminal', 'Retro Terminal'],
    ['neumorphism', 'Neumorphism'], ['flat-classic', 'Flat Classic']
  ].map(function (e) { return { id: e[0], n: e[1] }; });
  var EST = {}; ESTILOS.forEach(function (e) { EST[e.id] = e; });

  /* lo que muestra la portada, en orden: cada estilo con su paleta sugerida en la app */
  var RONDA = [
    ['original', 'principal'], ['liquid-glass', 'noche-plata'], ['cyberpunk-hud', 'cyberpunk'], ['neo-brutalism', 'amarillo-carbon'],
    ['aurora-glass', 'morado-lavanda'], ['gradient-classic', 'vino-rosa'], ['retro-terminal', 'esmeralda'], ['neumorphism', 'blanco-apple'],
    ['flat-classic', 'grafito-naranja'], ['liquid-glass', 'azul-ejecutivo'], ['cyberpunk-hud', 'cian'], ['original', 'petroleo-oro']
  ];

  /* ---------- colores ---------- */
  function hx(h) { h = h.replace('#', ''); return [0, 2, 4].map(function (i) { return parseInt(h.substr(i, 2), 16); }); }
  function mezcla(a, b, t) {
    var A = hx(a), B = hx(b);
    return '#' + A.map(function (v, i) { return Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0'); }).join('');
  }
  function lum(h) {
    var c = hx(h).map(function (v) { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); });
    return .2126 * c[0] + .7152 * c[1] + .0722 * c[2];
  }
  function contraste(a, b) { var x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); }
  function rgba(h, a) { var c = hx(h); return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; }

  /* ---------- el logo de COLBily, dibujado para poder cambiarle los colores ---------- */
  var FORMAS = {
    tapa: 'M188 44H378a56 56 0 0 1 0 112H188Z',
    banda: 'M196 44V156L116 216Q104 226 104 242V330Q104 344 114 354L150 392H392V476H130Q108 476 92 460L42 410Q26 394 26 372V178Q26 156 44 142L170 52Q182 44 196 44Z',
    bowl: 'M206 228L392 168Q428 156 456 180Q478 200 478 236V360Q478 476 360 476H300V392H392Q412 392 412 372V254Q412 234 392 234Z',
    hueco: 'M140 226H404Q424 226 424 246V380Q424 400 404 400H140Q122 400 122 382V244Q122 226 140 226Z',
    card: 'M172 238H390Q412 238 412 260V366Q412 388 390 388H172Q150 388 150 366V260Q150 238 172 238Z',
    top: 'M172 238H390Q412 238 412 260V268H150V260Q150 238 172 238Z'
  };
  function logoSVG(P) {
    var d = function (k) { return '<path id="' + P + '-' + k + '" d="' + FORMAS[k] + '"/>'; };
    var u = function (k, extra) { return '<use href="#' + P + '-' + k + '" ' + (extra || '') + '/>'; };
    var lg = function (id, x2, y2, stops) {
      return '<linearGradient id="' + P + '-' + id + '" x1="0" y1="0" x2="' + x2 + '" y2="' + y2 + '">' +
        stops.map(function (s, i) { return '<stop class="' + id + i + '" offset="' + s + '"/>'; }).join('') + '</linearGradient>';
    };
    var lgw = function (id, stops) {   // de abajo a la izquierda (el color de la banda) hacia arriba a la derecha (blanco)
      return '<linearGradient id="' + P + '-' + id + '" x1="0" y1="1" x2="1" y2="0">' +
        stops.map(function (s, i) { return '<stop class="' + id + i + '" offset="' + s + '"/>'; }).join('') + '</linearGradient>';
    };
    return '<svg class="logo" viewBox="0 0 512 512" aria-hidden="true"><defs>' +
      d('tapa') + d('banda') + d('bowl') + d('hueco') + d('card') + d('top') +
      lg('gb', 1, 1, [0, 1]) + lg('gt', 1, 0, [0, 1]) + lgw('gw', [0, .45, 1]) + lg('gc', 0, 1, [0, 1]) +
      '<linearGradient id="' + P + '-gs" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/>' +
      '<stop offset=".5" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>' +
      '<clipPath id="' + P + '-clip">' + u('banda') + u('tapa') + u('bowl') + '</clipPath></defs>' +
      '<g class="capa-sombra" transform="translate(18 20)" fill="#000">' + u('banda') + u('tapa') + u('bowl') + u('card') + '</g>' +
      '<g class="formas">' +
        u('banda', 'class="l-banda" fill="url(#' + P + '-gb)"') + u('tapa', 'class="l-tapa" fill="url(#' + P + '-gt)"') +
        u('bowl', 'class="l-bowl" fill="url(#' + P + '-gw)"') + u('hueco', 'class="l-hueco"') +
        u('card', 'class="l-card" fill="url(#' + P + '-gc)"') + u('top', 'class="l-top"') +
        '<circle class="l-dot" cx="348" cy="313" r="26"/>' +
      '</g>' +
      '<g class="capa-brillo" clip-path="url(#' + P + '-clip)"><rect class="brillo" x="-260" y="0" width="220" height="512" fill="url(#' + P + '-gs)" transform="skewX(-18)"/></g>' +
      '<g class="capa-neon" fill="none" stroke-width="3">' +
        '<g class="fantasma-a" transform="translate(-6 3)">' + u('banda') + u('tapa') + u('bowl') + '</g>' +
        '<g class="fantasma-b" transform="translate(6 -3)">' + u('banda') + u('tapa') + u('bowl') + '</g>' +
      '</g></svg>';
  }
  function montar(escena, P) {
    escena.insertAdjacentHTML('beforeend', logoSVG(P));
  }
  function pintar(escena, estilo, paleta) {
    var c = PAL[paleta].c;
    escena.style.setProperty('--c0', c[0]); escena.style.setProperty('--c1', c[1]); escena.style.setProperty('--c2', c[2]);
    escena.style.setProperty('--c3', c[3]); escena.style.setProperty('--a', c[4]); escena.style.setProperty('--b', c[5]);
    escena.setAttribute('data-estilo', estilo);
    escena.toggleAttribute('data-claro', lum(c[0]) > .5);
  }

  /* ---------- la portada: el logo da la vuelta por los estilos y las paletas ---------- */
  var portada = $('#escena-portada'), nombre = $('#nombre-escena'), cinta = $('#cinta');
  var vuelta = 0, reloj = null, pausa = false;
  if (portada) {
    montar(portada, 'p');
    RONDA.forEach(function (r) { var i = document.createElement('i'); i.style.setProperty('--x', PAL[r[1]].c[4]); cinta.appendChild(i); });
    var mostrar = function (k) {
      vuelta = (k + RONDA.length) % RONDA.length;
      var r = RONDA[vuelta];
      pintar(portada, r[0], r[1]);
      nombre.innerHTML = '<strong>' + EST[r[0]].n + '</strong>con la paleta ' + PAL[r[1]].n;
      $$('i', cinta).forEach(function (i, j) { i.classList.toggle('va', j === vuelta); });
    };
    var andar = function () {
      clearInterval(reloj);
      if (quieto) return;
      reloj = setInterval(function () { if (!pausa && !document.hidden) mostrar(vuelta + 1); }, 3400);
    };
    mostrar(0); andar();
    var siguiente = function () { mostrar(vuelta + 1); andar(); };
    portada.addEventListener('click', siguiente);
    portada.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); siguiente(); } });
    portada.addEventListener('pointerenter', function () { pausa = true; });
    portada.addEventListener('pointerleave', function () { pausa = false; });
  }

  /* ---------- tus colores: la paleta cambia toda la página ---------- */
  var escoger = $('#escena-escoger'), cajaPal = $('#paletas'), cajaEst = $('#estilos');
  var elegida = { paleta: 'principal', estilo: 'liquid-glass' };
  function temaPagina(id) {
    var c = PAL[id].c, R = document.documentElement.style, claro = lum(c[0]) > .5;
    R.setProperty('--bg', c[0]); R.setProperty('--bg2', c[1]); R.setProperty('--line', c[2]); R.setProperty('--text', c[3]);
    R.setProperty('--a1', c[4]); R.setProperty('--a2', c[5]);
    R.setProperty('--muted', mezcla(c[3], c[0], .3)); R.setProperty('--soft', mezcla(c[3], c[0], .48));
    R.setProperty('--card', mezcla(c[1], c[0], .4));
    R.setProperty('--on-a1', contraste(c[4], '#ffffff') >= contraste(c[4], c[0]) && contraste(c[4], '#ffffff') > 2.6 ? '#ffffff' : (claro ? '#ffffff' : c[0]));
    if (contraste(c[4], document.documentElement.style.getPropertyValue('--on-a1')) < 3) R.setProperty('--on-a1', contraste(c[4], '#000') > contraste(c[4], '#fff') ? '#000000' : '#ffffff');
    R.setProperty('--glow', rgba(c[4], .35));
    document.documentElement.toggleAttribute('data-claro', claro);
    var meta = document.querySelector('meta[name="theme-color"]'); if (meta) meta.setAttribute('content', c[0]);
  }
  if (escoger) {
    montar(escoger, 'e');
    PALETAS.forEach(function (p) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'paleta'; b.setAttribute('aria-pressed', p.id === elegida.paleta ? 'true' : 'false'); b.dataset.id = p.id;
      b.style.setProperty('--pb', p.c[0]); b.style.setProperty('--pt', p.c[3]); b.style.setProperty('--pa', p.c[4]);
      b.innerHTML = '<span class="gotas"><i style="--x:' + p.c[4] + '"></i><i style="--x:' + p.c[5] + '"></i><i style="--x:' + p.c[2] + '"></i></span>' + p.n;
      cajaPal.appendChild(b);
    });
    ESTILOS.forEach(function (e) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'estilo'; b.dataset.id = e.id; b.textContent = e.n;
      b.setAttribute('aria-pressed', e.id === elegida.estilo ? 'true' : 'false');
      cajaEst.appendChild(b);
    });
    var refrescar = function () {
      pintar(escoger, elegida.estilo, elegida.paleta);
      $$('.paleta', cajaPal).forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.id === elegida.paleta ? 'true' : 'false'); });
      $$('.estilo', cajaEst).forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.id === elegida.estilo ? 'true' : 'false'); });
    };
    cajaPal.addEventListener('click', function (e) {
      var b = e.target.closest('.paleta'); if (!b) return;
      elegida.paleta = b.dataset.id; temaPagina(b.dataset.id); refrescar();
    });
    cajaEst.addEventListener('click', function (e) {
      var b = e.target.closest('.estilo'); if (!b) return;
      elegida.estilo = b.dataset.id; refrescar();
    });
    refrescar();
  }

  /* ---------- alguien contando plata ---------- */
  var BILLETES = {
    2000: '#5B8DEF', 5000: '#C98A4B', 10000: '#E0566E', 20000: '#F08A3C', 50000: '#B565A7', 100000: '#3FAE7C'
  };
  var MONTON = [50000, 20000, 10000, 50000, 100000, 2000, 5000, 20000, 50000, 10000, 100000, 20000];
  var pesos = function (n) { return '$ ' + n.toLocaleString('es-CO').replace(/,/g, '.'); };
  var NS = 'http://www.w3.org/2000/svg';
  function el(tag, at, padre) {
    var e = document.createElementNS(NS, tag);
    for (var k in at) e.setAttribute(k, at[k]);
    if (padre) padre.appendChild(e);
    return e;
  }
  function billete(valor, padre) {
    var g = el('g', { 'class': 'billete' }, padre), color = BILLETES[valor];
    el('rect', { x: -110, y: -52, width: 220, height: 104, rx: 10, fill: color }, g);
    el('rect', { x: -110, y: -52, width: 220, height: 104, rx: 10, fill: 'url(#bt-luz)' }, g);
    el('rect', { x: -101, y: -43, width: 202, height: 86, rx: 6, fill: 'none', stroke: 'rgba(255,255,255,.45)', 'stroke-width': 1.5 }, g);
    for (var i = 0; i < 5; i++) el('path', { d: 'M' + (-92 + i * 12) + ' 40 L' + (-62 + i * 12) + ' -40', stroke: 'rgba(255,255,255,.12)', 'stroke-width': 5 }, g);
    el('circle', { cx: 66, cy: 0, r: 27, fill: 'rgba(255,255,255,.22)' }, g);
    el('circle', { cx: 66, cy: 0, r: 18, fill: 'none', stroke: 'rgba(255,255,255,.5)', 'stroke-width': 1.5 }, g);
    var t = el('text', { x: -92, y: 12, fill: '#fff', 'font-family': 'Manrope, system-ui, sans-serif', 'font-weight': 800, 'font-size': 30 }, g);
    t.textContent = '$' + valor.toLocaleString('es-CO').replace(/,/g, '.');
    var p = el('text', { x: -92, y: -24, fill: 'rgba(255,255,255,.8)', 'font-family': 'Inter, system-ui, sans-serif', 'font-weight': 600, 'font-size': 11, 'letter-spacing': 2 }, g);
    p.textContent = 'PESOS';
    return g;
  }
  function mano(padre) {
    /* una mano dibujada, que agarra la esquina del billete */
    var g = el('g', { 'class': 'mano' }, padre);
    el('path', { d: 'M40 -6 C62 -18 96 -14 112 6 L150 52 C160 66 150 84 132 80 L84 70 C58 66 40 50 34 30 Z', fill: '#E7B48C' }, g);
    el('path', { d: 'M38 -4 C30 -20 8 -26 -6 -18 C-16 -12 -12 0 0 2 L30 8 Z', fill: '#DDA57B' }, g);
    el('path', { d: 'M46 18 C30 22 12 26 2 22 C-8 18 -6 6 6 4 L44 0 Z', fill: '#E7B48C' }, g);
    el('path', { d: 'M112 6 L150 52 C160 66 150 84 132 80 L118 77 C132 70 136 56 126 44 Z', fill: 'rgba(0,0,0,.08)' }, g);
    el('path', { d: 'M128 70 L190 98 L210 60 L150 34 Z', fill: '#3B6E8F' }, g);
    return g;
  }
  var mesa = $('#mesa'), svgMesa = $('#mesa-svg'), contador = $('#contador'), ultimo = $('#ultimo');
  if (mesa && svgMesa) {
    var defs = el('defs', {}, svgMesa);
    var gl = el('linearGradient', { id: 'bt-luz', x1: 0, y1: 0, x2: 1, y2: 1 }, defs);
    el('stop', { offset: 0, 'stop-color': '#fff', 'stop-opacity': .28 }, gl); el('stop', { offset: .6, 'stop-color': '#fff', 'stop-opacity': 0 }, gl);
    el('stop', { offset: 1, 'stop-color': '#000', 'stop-opacity': .15 }, gl);
    var sombra = el('filter', { id: 'bt-sombra', x: '-20%', y: '-20%', width: '140%', height: '160%' }, defs);
    el('feDropShadow', { dx: 0, dy: 6, stdDeviation: 6, 'flood-color': '#000', 'flood-opacity': .35 }, sombra);
    var capa = el('g', { filter: 'url(#bt-sombra)' }, svgMesa);
    var IZQ = { x: 175, y: 190 }, DER = { x: 425, y: 212 };
    var total = 0, enMesa = [], corriendo = false, visible = false;
    var mueve = function (g, x, y, r, s) { g.style.transform = 'translate(' + x + 'px,' + y + 'px) rotate(' + r + 'deg) scale(' + (s || 1) + ')'; };
    var preparar = function () {
      enMesa.forEach(function (g) { g.remove(); }); enMesa = [];
      for (var i = MONTON.length - 1; i >= 0; i--) {
        var g = billete(MONTON[i], capa); g.dataset.valor = MONTON[i];
        mueve(g, IZQ.x + (i % 3) * 1.5, IZQ.y - (MONTON.length - i) * 1.6, -4 + (i % 4)); enMesa.push(g);
      }
      enMesa.reverse();   // el de arriba primero
      total = 0; contador.textContent = pesos(0);
    };
    var laMano = mano(svgMesa); laMano.style.transformBox = 'view-box'; mueve(laMano, IZQ.x + 40, IZQ.y + 60, 0);
    var contarHasta = function (desde, hasta) {
      var t0 = performance.now();
      var paso = function (t) {
        var k = Math.min(1, (t - t0) / 450), v = Math.round((desde + (hasta - desde) * (1 - Math.pow(1 - k, 3))) / 1000) * 1000;
        contador.textContent = pesos(v); if (k < 1) requestAnimationFrame(paso);
      };
      requestAnimationFrame(paso);
    };
    var esperar = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
    var animar = function (g, de, a, ms) {
      return new Promise(function (r) {
        if (!g.animate) { g.style.transform = a; return r(); }
        var an = g.animate([{ transform: de }, { transform: a }], { duration: ms, easing: 'cubic-bezier(.45,.05,.25,1)', fill: 'forwards' });
        an.onfinish = function () { g.style.transform = a; an.cancel(); r(); };
      });
    };
    var T = function (x, y, r, s) { return 'translate(' + x + 'px,' + y + 'px) rotate(' + r + 'deg) scale(' + (s || 1) + ')'; };
    var contados = 0;
    var ronda = async function () {
      if (corriendo) return; corriendo = true;
      while (visible) {
        if (!enMesa.length || contados >= MONTON.length) {
          await esperar(1600);
          capa.style.transition = 'opacity .5s'; capa.style.opacity = '0'; await esperar(520);
          contados = 0; preparar(); capa.style.opacity = '1'; await esperar(500);
          continue;
        }
        var g = enMesa.shift(), v = +g.dataset.valor;
        var desde = g.style.transform;
        capa.appendChild(g);                                         // queda encima
        await animar(laMano, laMano.style.transform, T(IZQ.x + 70, IZQ.y - 40, -6), 260);
        var rot = -8 + Math.random() * 16, dx = (Math.random() - .5) * 18, dy = (Math.random() - .5) * 10 - contados * 1.4;
        var hasta = T(DER.x + dx, DER.y + dy, rot), medio = T((IZQ.x + DER.x) / 2, IZQ.y - 70, -14, 1.08);
        var manoMedio = T((IZQ.x + DER.x) / 2 + 70, IZQ.y - 110, -10), manoFin = T(DER.x + dx + 70, DER.y + dy - 40, rot - 4);
        var a1 = animar(g, desde, medio, 300).then(function () { return animar(g, medio, hasta, 320); });
        var a2 = animar(laMano, laMano.style.transform, manoMedio, 300).then(function () { return animar(laMano, manoMedio, manoFin, 320); });
        await Promise.all([a1, a2]);
        contados++;
        contarHasta(total, total + v); total += v;
        ultimo.textContent = '+ ' + pesos(v).replace('$ ', '$'); ultimo.classList.add('ve');
        setTimeout(function () { ultimo.classList.remove('ve'); }, 600);
        await esperar(260);
      }
      corriendo = false;
    };
    preparar();
    if (quieto) {
      /* sin movimiento: el montón ya contado */
      enMesa.forEach(function (g, i) { mueve(g, DER.x + (i % 3) * 3, DER.y - i * 1.6, -6 + (i % 5) * 3); });
      total = MONTON.reduce(function (a, b) { return a + b; }, 0); contador.textContent = pesos(total); enMesa = [];
    } else if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) {
        visible = es[0].isIntersecting && !document.hidden;
        if (visible) ronda();
      }, { threshold: .35 }).observe(mesa);
      document.addEventListener('visibilitychange', function () { if (document.hidden) visible = false; });
    }
  }

  /* ---------- los teléfonos: números y gráficas se arman al verlos ---------- */
  var dona = $('#dona'), barras = $('#barras');
  if (dona) {
    var partes = [[34, '#29C795'], [26, '#4C9AFF'], [22, '#F08A3C'], [18, '#F06595']], C = 2 * Math.PI * 28, acum = 0;
    el('circle', { cx: 38, cy: 38, r: 28, stroke: 'rgba(127,127,127,.18)' }, dona);
    partes.forEach(function (p) {
      var largo = C * p[0] / 100 - 2;
      var c = el('circle', { cx: 38, cy: 38, r: 28, stroke: p[1], 'stroke-dasharray': largo + ' ' + C, 'stroke-dashoffset': quieto ? -acum : C - acum }, dona);
      c.dataset.fin = -acum; acum += C * p[0] / 100;
    });
  }
  if (barras) {
    [30, 55, 20, 70, 45, 90, 35, 60, 25, 80, 50, 65, 40, 100].forEach(function (h, i, a) {
      var b = document.createElement('i'); b.style.setProperty('--h', h + '%'); if (i === a.length - 1) b.className = 'hoy';
      b.style.transitionDelay = (i * 40) + 'ms'; barras.appendChild(b);
    });
  }
  var contarNum = function (e) {
    var fin = +e.dataset.contar, t0 = performance.now();
    var paso = function (t) {
      var k = Math.min(1, (t - t0) / 1100), v = Math.round(fin * (1 - Math.pow(1 - k, 3)) / 100) * 100;
      e.textContent = '$' + v.toLocaleString('es-CO').replace(/,/g, '.');
      if (k < 1) requestAnimationFrame(paso); else e.textContent = '$' + fin.toLocaleString('es-CO').replace(/,/g, '.');
    };
    requestAnimationFrame(paso);
  };
  if ('IntersectionObserver' in window && !quieto) {
    var vistos = new IntersectionObserver(function (es) {
      es.forEach(function (x) {
        if (!x.isIntersecting) return;
        vistos.unobserve(x.target);
        if (x.target.dataset.contar) contarNum(x.target);
        if (x.target.id === 'tel-datos') {
          x.target.classList.add('ve');
          $$('circle[data-fin]', x.target).forEach(function (c) { c.style.strokeDashoffset = c.dataset.fin; });
        }
      });
    }, { threshold: .5 });
    $$('[data-contar]').forEach(function (e) { vistos.observe(e); });
    var td = $('#tel-datos'); if (td) vistos.observe(td);
  } else {
    var td2 = $('#tel-datos'); if (td2) td2.classList.add('ve');
  }

  /* ---------- descargar: los botones según el aparato ---------- */
  $$('.enlace-apk').forEach(function (a) { a.href = APK; });
  $$('.enlace-ipa').forEach(function (a) { a.href = IPA; });
  $$('.v-num').forEach(function (s) { s.textContent = VERSION; });
  var ua = navigator.userAgent || '';
  var esIOS = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  var esAndroid = /Android/.test(ua);
  var principal = $('#descargar-principal');
  if (principal) {
    var txt = principal.querySelector('span');
    if (esAndroid) { principal.href = APK; txt.textContent = 'Descargar para Android'; $('#op-android').classList.add('resalta'); }
    else if (esIOS) { principal.href = '#guia-iphone'; txt.textContent = 'Instalar en iPhone'; $('#op-iphone').classList.add('resalta'); }
  }

  /* pestañas de iPhone: Sideloadly / SideStore */
  var tabs = $$('[role="tab"]');
  var abrir = function (t) {
    tabs.forEach(function (x) {
      var si = x === t; x.setAttribute('aria-selected', si ? 'true' : 'false'); x.tabIndex = si ? 0 : -1;
      document.getElementById(x.getAttribute('aria-controls')).hidden = !si;
    });
  };
  tabs.forEach(function (t, i) {
    t.addEventListener('click', function () { abrir(t); });
    t.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      var n = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length]; abrir(n); n.focus();
    });
  });
})();
