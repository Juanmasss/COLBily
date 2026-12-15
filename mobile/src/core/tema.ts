import { PALETAS, type Paleta } from './paletas';

/**
 * Colores de COLBily a partir de una paleta: la MISMA cuenta que hace la web (temaDe en index.html)
 * con el estilo "Original". Los estilos de la web no se migran: en el teléfono el aspecto es el
 * nativo (Liquid Glass en iPhone, Material en Android) y solo cambian los colores.
 * tests/tema.test.ts compara el resultado con el de la web para las 21 paletas.
 */
export const hx = (h: string): number[] => {
  h = String(h).replace('#', '');
  return [0, 2, 4].map((i) => parseInt(h.substr(i, 2), 16));
};
export const toHex = (a: number[]) =>
  '#' + a.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('').toUpperCase();
export const mezcla = (a: string, b: string, t: number) => {
  const A = hx(a), B = hx(b);
  return toHex(A.map((v, i) => v + (B[i] - v) * t));
};
export const rgba = (h: string, a: number) => {
  const [r, g, b] = hx(h);
  return `rgba(${r},${g},${b},${a})`;
};
export const lum = (h: string) => {
  const c = hx(h).map((v) => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
export const contraste = (a: string, b: string) => {
  const x = lum(a), y = lum(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};
/** legible() de la web: el color, corrido hacia `hacia` hasta que se lea sobre `fondo` */
export function legible(c: string, fondo: string, min: number, hacia: string) {
  for (let t = 0; t <= 1.0001; t += 0.04) { const m = mezcla(c, hacia, t); if (contraste(m, fondo) >= min) return m; }
  return hacia;
}
/** como legible() de la web, pero tiene que leerse sobre todas las superficies */
function legibleEn(c: string, fondos: string[], min: number, hacia: string) {
  for (let t = 0; t <= 1.0001; t += 0.04) {
    const m = mezcla(c, hacia, t);
    if (fondos.every((f) => contraste(m, f) >= min)) return m;
  }
  return hacia;
}
const tri = (h: string) => hx(h).join(',');

export const SERIES = {
  oscuro: ['#3987e5', '#d95926', '#199e70', '#c98500', '#d55181', '#008300', '#9085e9', '#e66767'],
  claro: ['#2a78d6', '#eb6834', '#1baf7a', '#eda100', '#e87ba4', '#008300', '#4a3aa7', '#e34948'],
};

/** Las variables CSS de la web (--bg, --card, …) para una paleta con el estilo Original. */
export function varsDe(p: Paleta): Record<string, string> {
  const [bg0, card0, borde, text, a1, a2] = p.c;
  const claro = lum(bg0) > 0.4;
  const blanco = '#FFFFFF', negro = '#000000', mid = mezcla(a1, a2, 0.5), orb = claro ? 0.2 : 0.34;
  const neuBg = lum(bg0) > 0.85 ? mezcla(bg0, text, 0.07) : lum(bg0) < 0.012 ? mezcla(bg0, blanco, 0.075) : bg0;
  const X = {
    bg2: claro ? mezcla(bg0, text, 0.045) : mezcla(card0, negro, 0.28),
    mat1: mezcla(card0, blanco, claro ? 0.55 : 0.075), mat2: mezcla(card0, negro, claro ? 0.045 : 0.14),
    mat3: mezcla(card0, negro, claro ? 0.085 : 0.3),
    tn1: mezcla(card0, a1, claro ? 0.14 : 0.17), tn2: mezcla(card0, a2, claro ? 0.14 : 0.17),
  };
  const up0 = p.up || (claro ? '#047857' : '#34D3A0'), warn0 = claro ? '#B45309' : '#FBBF24';
  const tn3 = mezcla(card0, up0, 0.12), tn4 = mezcla(card0, warn0, 0.12);
  const bg = bg0, card = card0;
  const hoja = claro ? card : mezcla(card, text, 0.025);
  const fondos = [card];
  const oscuroDe = claro ? text : bg;
  const sobre = (c: string) => (contraste(blanco, c) >= 3 ? blanco : oscuroDe);
  const minC = (c: string, cols: string[]) => Math.min(...cols.map((x) => contraste(c, x)));
  const sobreDe = (cols: string[]) => {
    const b = minC(blanco, cols), o = minC(oscuroDe, cols);
    return b >= 4.5 || b >= o ? blanco : oscuroDe;
  };
  const leg = (c: string, min: number) => legibleEn(c, fondos, min, text);
  const legT = (c: string, min: number) => legibleEn(c, fondos, min, text);
  const up = legT(up0, 4.5);
  const down = legT(p.down || (claro ? '#E11D48' : '#FF6690'), 4.5);
  const warn = legT(warn0, 4.5);
  const c1 = leg(a1, 3), c2 = leg(a2, 3);
  const onAcc = sobre(mezcla(a1, a2, 0.35));
  const E = { a1, a2, mid };
  const v: Record<string, string> = {
    '--bg': bg, '--card': card, '--line-s': borde, '--text': text,
    '--panel': rgba(card, claro ? 0.9 : 0.74), '--sheet': hoja,
    '--line': rgba(borde, claro ? 0.95 : 0.8),
    '--muted': leg(mezcla(text, card, 0.5), 4.6),
    '--muted2': leg(mezcla(text, card, 0.32), 7),
    '--faint': leg(mezcla(text, card, 0.62), 3),
    '--fill': rgba(text, claro ? 0.05 : 0.045), '--fill2': rgba(text, claro ? 0.09 : 0.08),
    '--violet': a1, '--cyan': a2, '--blue': mid,
    '--c1': c1, '--c2': c2,
    '--acc-text': legT(mid, 4.6),
    '--a1-text': legT(a1, 4.6),
    '--on-acc': onAcc,
    '--a1-soft': rgba(a1, claro ? 0.12 : 0.15), '--a1-line': rgba(a1, claro ? 0.45 : 0.38),
    '--blue-soft': rgba(mid, claro ? 0.12 : 0.14), '--blue-line': rgba(mid, claro ? 0.45 : 0.3),
    '--glow': rgba(mid, claro ? 0.22 : 0.38), '--orb1': rgba(a1, claro ? 0.12 : 0.26), '--orb2': rgba(a2, claro ? 0.1 : 0.22),
    '--up': up, '--down': down, '--warn': warn,
    '--up-soft': rgba(up, claro ? 0.1 : 0.09), '--up-line': rgba(up, claro ? 0.45 : 0.42), '--up-text': legT(up, 4.6),
    '--down-soft': rgba(down, 0.08), '--down-line': rgba(down, 0.42),
    '--warn-soft': rgba(warn, claro ? 0.1 : 0.07), '--warn-line': rgba(warn, claro ? 0.4 : 0.35),
    '--warn-text': legT(mezcla(warn, text, 0.55), 7),
    '--on-up': sobre(up),
    '--scrim': claro ? 'rgba(20,22,30,.42)' : rgba(bg, 0.84),
  };
  const a1dd = mezcla(E.a1, negro, 0.42), bordes = [card, bg];
  Object.assign(v, {
    '--a1': E.a1, '--a2': E.a2, '--am': E.mid,
    '--bg-rgb': tri(bg), '--card-rgb': tri(card), '--text-rgb': tri(text), '--a1-rgb': tri(E.a1), '--a2-rgb': tri(E.a2),
    '--am-rgb': tri(E.mid), '--line-rgb': tri(borde),
    '--ink': text, '--on-ink': sobreDe([text]), '--on-a1': sobreDe([E.a1]), '--on-a2': sobreDe([E.a2]), '--on-c1': sobreDe([c1]),
    '--a2-text': legT(a2, 4.6),
    '--a1-l': mezcla(E.a1, blanco, 0.24), '--a1-d': mezcla(E.a1, negro, 0.2), '--a1-dd': a1dd,
    '--line-2': legibleEn(borde, bordes, 1.45, text), '--line-3': legibleEn(borde, bordes, 3, text),
    '--bg-2': X.bg2, '--tn1': X.tn1, '--tn2': X.tn2, '--tn3': tn3, '--tn4': tn4,
    '--sombra': claro ? rgba(text, 0.2) : 'rgba(0,0,0,.55)', '--sombra-2': claro ? rgba(text, 0.11) : 'rgba(0,0,0,.34)',
    '--brillo': claro ? 'rgba(255,255,255,.9)' : 'rgba(255,255,255,.11)', '--brillo-2': claro ? 'rgba(255,255,255,.55)' : 'rgba(255,255,255,.05)',
    '--vidrio': rgba(card, claro ? 0.66 : 0.6), '--vidrio-2': rgba(card, claro ? 0.48 : 0.42),
    '--vidrio-3': rgba(claro ? card : mezcla(card, text, 0.03), claro ? 0.92 : 0.88),
    '--vidrio-bd': claro ? 'rgba(255,255,255,.75)' : 'rgba(255,255,255,.13)', '--vidrio-ln': claro ? rgba(text, 0.17) : 'rgba(255,255,255,.17)',
    '--orb-a': String(orb), '--neon-a': claro ? '0' : '.42',
    '--neu-bg': neuBg, '--neu-d': mezcla(neuBg, negro, claro ? 0.17 : 0.55), '--neu-l': mezcla(neuBg, blanco, claro ? 0.85 : 0.075),
    '--neu-bd': claro ? 'transparent' : rgba(text, 0.045),
    '--mat-1': X.mat1, '--mat-2': X.mat2, '--mat-3': X.mat3, '--mat-bd': mezcla(card, negro, claro ? 0.24 : 0.55),
    '--clay-hi': claro ? 'rgba(255,255,255,.8)' : 'rgba(255,255,255,.075)', '--clay-lo': claro ? rgba(text, 0.11) : 'rgba(0,0,0,.34)',
    '--clay-s': claro ? rgba(text, 0.3) : 'rgba(0,0,0,.6)',
    '--duro': claro ? text : E.a1,
    '--grabado': onAcc === blanco ? '0 -1px 0 rgba(0,0,0,.3)' : '0 1px 0 rgba(255,255,255,.35)',
  });
  return v;
}

/** Los colores que usan las pantallas de la app (nombres en español, sacados de las variables de la web). */
export type Tema = {
  id: string; nombre: string; claro: boolean;
  fondo: string; fondo2: string; tarjeta: string; hoja: string; borde: string; linea: string;
  texto: string; suave: string; suave2: string; tenue: string;
  relleno: string; relleno2: string;
  a1: string; a2: string; medio: string; c1: string; c2: string;
  acentoTexto: string; sobreAcento: string; a1Suave: string; a1Linea: string;
  sube: string; baja: string; aviso: string; subeSuave: string; bajaSuave: string; avisoSuave: string; avisoTexto: string;
  velo: string; series: string[];
};

export function temaDe(id: string | null | undefined): Tema {
  const p = PALETAS.find((x) => x.id === id) || PALETAS[0];
  const v = varsDe(p);
  const claro = lum(p.c[0]) > 0.4;
  return {
    id: p.id, nombre: p.n, claro,
    fondo: v['--bg'], fondo2: v['--bg-2'], tarjeta: v['--card'], hoja: v['--sheet'], borde: v['--line-s'], linea: v['--line'],
    texto: v['--text'], suave: v['--muted'], suave2: v['--muted2'], tenue: v['--faint'],
    relleno: v['--fill'], relleno2: v['--fill2'],
    a1: v['--a1'], a2: v['--a2'], medio: v['--am'], c1: v['--c1'], c2: v['--c2'],
    acentoTexto: v['--acc-text'], sobreAcento: v['--on-acc'], a1Suave: v['--a1-soft'], a1Linea: v['--a1-line'],
    sube: v['--up'], baja: v['--down'], aviso: v['--warn'], subeSuave: v['--up-soft'], bajaSuave: v['--down-soft'],
    avisoSuave: v['--warn-soft'], avisoTexto: v['--warn-text'],
    velo: v['--scrim'], series: claro ? SERIES.claro : SERIES.oscuro,
  };
}
