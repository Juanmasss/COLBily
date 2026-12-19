/**
 * El recorrido nunca te deja sin salida: se prueban todas las combinaciones de paso × página × lo que esté abierto,
 * y se recorre entero como lo haría alguien (también cancelando los formularios y anotando sin descripción).
 */
import type { Datos } from '@/data/tipos';
import { decidir, enDonde, PASOS, TABS, txtDe, ubicar, volverA, type Ctx, type Sub } from '@/core/tutorial';
import * as O from '@/estado/objetivos';

const datos = (n = { cuentas: 1, tarjetas: 0, bolsillos: 0, cats: 3 }) => ({
  cuentas: [
    ...Array.from({ length: n.cuentas }, (_, i) => ({ id: `c${i}`, tipo: 'virtual', borrada: false, nombre: `Cuenta ${i}` })),
    ...Array.from({ length: n.tarjetas }, (_, i) => ({ id: `t${i}`, tipo: 'tarjeta', borrada: false, nombre: `Tarjeta ${i}` })),
  ],
  bolsillos: Array.from({ length: n.bolsillos }, (_, i) => ({ id: `b${i}`, borrada: false })),
  categorias: Array.from({ length: n.cats }, (_, i) => ({ nombre: `Cat ${i}` })),
  apariencia: { usuario_nombre: 'Juanma' }, info: { movimientos: 0, primer: null },
}) as unknown as Datos;
const ctx = (ruta: string, x: Partial<Ctx> = {}): Ctx => ({ d: datos(), ruta, ult: null, eventos: new Set(), ...x });

const RUTAS = ['/', '/anotar', '/movimientos', '/mas', '/cuentas', '/cuenta/nueva', '/cuenta/c0', '/billetera/c0', '/bolsillo/nuevo',
  '/datos', '/cobros', '/cobro/persona', '/categorias', '/categoria/nueva', '/ajustes', '/excel', '/prestamos', '/buscar', '/ayuda'];
const B = [false, true];

describe('decidir: en ninguna combinación te quedas atrapado', () => {
  const casos: string[] = [];
  let n = 0;
  PASOS.forEach((paso, i) => paso.sub.forEach((sub, j) => {
    for (const ruta of RUTAS) for (const caja of B) for (const repaso of B) for (const teclado of B) for (const recogida of B) for (const libreToque of B) for (const hojas of [0, 1]) for (const grande of B) {
      const c = ctx(ruta);
      const D = decidir({ paso, sub, c, caja, repaso, libreToque, hojas, teclado, recogida, grande });
      n++;
      const id = `${paso.id}.${j} en ${ruta} caja=${caja} repaso=${repaso} teclado=${teclado} recogida=${recogida} toque=${libreToque} hojas=${hojas} grande=${grande}`;
      const tab = !!sub.sel?.startsWith('tab:');
      /* con una hoja abierta no se muestra nada (la hoja tiene sus botones) */
      if (hojas) { if (D.modo !== 'nada' || D.bloquea) casos.push(`${id}: tapa la hoja`); continue; }
      /* siempre hay por dónde seguir: se puede tocar abajo, o hay Siguiente, o se puede tocar lo resaltado */
      const sale = !D.bloquea || D.siguiente || (D.mascara === 'hueco' && !D.aroBloquea);
      if (!sale) casos.push(`${id}: sin salida`);
      /* todo oscuro solo en los que se leen (con Siguiente) */
      if (D.mascara === 'todo' && !D.siguiente) casos.push(`${id}: oscuro sin Siguiente`);
      /* nunca oscurece en otra página, ni en un formulario, ni recogida */
      if (!D.aqui && D.mascara !== 'ninguna') casos.push(`${id}: oscurece en otra página`);
      if ((sub.libre || (!sub.sel && !sub.ver)) && D.mascara !== 'ninguna') casos.push(`${id}: oscurece un formulario`);
      if (recogida && (D.mascara !== 'ninguna' || D.modo !== 'pildora')) casos.push(`${id}: recogida pero tapa`);
      /* el pie se oscurece pero siempre se puede tocar (su posición es calculada) */
      if (tab && D.bloquea) casos.push(`${id}: bloquea el pie`);
      /* sin caja medida no hay hueco */
      if (!caja && D.mascara === 'hueco') casos.push(`${id}: hueco sin caja`);
      /* "dejar tocar" deja tocar */
      if (libreToque && D.bloquea) casos.push(`${id}: dejar tocar no funcionó`);
      /* si estás en otra página, siempre te puede llevar */
      if (sub.sel && !D.aqui && !D.llevar) casos.push(`${id}: no sabe llevarte`);
      if (D.llevar === ruta) casos.push(`${id}: te lleva a donde ya estás`);
      /* en la vista previa todo se puede saltar */
      if (repaso && (!D.siguiente || !D.omitir)) casos.push(`${id}: vista previa sin Siguiente/Omitir`);
      /* con el teclado o en un formulario, la tarjeta es corta */
      if ((teclado || sub.libre) && !recogida && D.modo !== 'banda') casos.push(`${id}: tarjeta grande sobre el formulario/teclado`);
      /* si lo resaltado es muy alto, la tarjeta es una banda (si no, tapa su parte de abajo: el botón Buscar) */
      if (grande && caja && !recogida && D.mascara === 'hueco' && D.modo !== 'banda') casos.push(`${id}: tarjeta encima de lo resaltado alto`);
      void i;
    }
  }));
  test('ningún caso sin salida', () => { expect(n).toBeGreaterThan(70000); expect(casos.slice(0, 15)).toEqual([]); });
});

describe('los pasos están bien armados', () => {
  test('lo que se resalta dice en qué página está, y la página del paso es esa', () => {
    for (const p of PASOS) p.sub.forEach((s, j) => {
      if (!s.sel || s.sel.startsWith('tab:')) return;
      expect([p.id, j, !!s.donde]).toEqual([p.id, j, true]);
      if (s.pag) expect([p.id, j, enDonde(s.pag, s.donde!)]).toEqual([p.id, j, true]);
    });
  });
  test('cada formulario sabe a dónde volver si lo cancelas', () => {
    for (const p of PASOS) p.sub.forEach((s, j) => {
      if (!s.libre) return;
      expect([p.id, j, !!s.req, s.atras != null && s.atras < j]).toEqual([p.id, j, true, true]);
    });
  });
  test('los pasos sin "hecho" y sin Siguiente avanzan con listo', () => {
    for (const p of PASOS) p.sub.forEach((s, j) => {
      if (s.ver || s.listo) return;
      /* sin Siguiente ni listo: tiene que terminar el paso (hecho) y ser el último sub-paso */
      expect([p.id, j, !!p.hecho, j === p.sub.length - 1]).toEqual([p.id, j, true, true]);
    });
  });
  test('anotar sin descripción también cuenta (antes se quedaba esperando)', () => {
    const p = PASOS.find((x) => x.id === 'movimiento')!;
    expect(p.hecho!(ctx('/anotar', { eventos: new Set(['movimiento']), ult: '' }), 0)).toBe(true);
    const b = PASOS.find((x) => x.id === 'buscar')!;
    expect(txtDe(b.sub[0], ctx('/movimientos', { ult: '' }))).toContain('almuerzo');
  });
});

describe('volver al sub-paso de antes', () => {
  const libres: [string, number, Sub][] = [];
  PASOS.forEach((p) => p.sub.forEach((s, j) => { if (s.libre) libres.push([p.id, j, s]); }));
  test.each(libres)('%s.%i', (_id, _j, s) => {
    expect(volverA(s, ctx('/'), false)).toBeNull();           // nunca entraste (ej. Siguiente en la vista previa): no te devuelve
    expect(volverA(s, ctx('/'), true)).toBe(s.atras);         // entraste y saliste: vuelve
    const dentro = RUTAS.find((r) => s.req!(ctx(r)))!;
    expect(volverA(s, ctx(dentro), true)).toBeNull();          // sigues en el formulario
  });
});

describe('ubicar: la tarjeta nunca se sale de la pantalla ni tapa lo resaltado si cabe', () => {
  test('al azar', () => {
    let semilla = 7;
    const az = () => { semilla = (semilla * 16807) % 2147483647; return semilla / 2147483647; };
    for (let k = 0; k < 5000; k++) {
      const H = 600 + az() * 400, arriba = 40 + az() * 30, abajo = 20 + az() * 100, alto = 80 + az() * 500;
      const t = az() * H * 0.9, r = az() < 0.2 ? null : { t, b: Math.min(H, t + 20 + az() * H * 0.8) };
      const u = ubicar({ H, arriba, abajo, alto, r, centro: az() < 0.5 });
      const a = Math.min(alto, u.max);
      expect(u.top).toBeGreaterThanOrEqual(arriba - 0.01);
      /* abajo queda libre (el pie); solo si lo resaltado está ahí (un botón del pie), la tarjeta va justo encima de él */
      expect(u.top + a).toBeLessThanOrEqual(Math.max(H - abajo, r ? r.t - 10 : 0) + 0.01);
      expect(u.top + a).toBeLessThanOrEqual(H);
      expect(u.max).toBeGreaterThan(0);
      if (r && (alto <= H - abajo - r.b - 10 || alto <= r.t - 10 - arriba)) {
        const solapa = u.top < r.b && u.top + a > r.t;
        expect(solapa).toBe(false);
      }
    }
  });
});

/* ===== el recorrido entero, como lo haría alguien ===== */
const TOCAR: Record<string, string> = {
  'cartera-cuentas': '/cuentas', 'cta-nueva': '/cuenta/nueva', 'cartera-cuenta': '/billetera/c0', 'bol-nuevo': '/bolsillo/nuevo', 'tc-nueva': '/cuenta/nueva',
  'tab:1': '/anotar', 'tab:2': '/movimientos', 'tab:3': '/mas', 'mas-datos': '/datos', 'mas-cobros': '/cobros', 'cobro-nueva': '/cobro/persona',
  'mas-cats': '/categorias', 'cat-nueva': '/categoria/nueva',
};
type Sim = { i: number; j: number; b0: number; ruta: string; n: { cuentas: number; tarjetas: number; bolsillos: number; cats: number }; ev: Set<string>; visto: boolean; log: string[] };
const cx = (s: Sim): Ctx => ({ d: datos(s.n), ruta: s.ruta, ult: s.ev.has('movimiento') ? '' : null, eventos: s.ev });
/** lo mismo que hacen los efectos del componente, en orden */
function entrar(s: Sim & { ult?: string }) {
  const p = PASOS[s.i], sub = p.sub[s.j];
  if (s.ult === `${s.i}.${s.j}`) return;   // el componente lo hace solo al cambiar de sub-paso
  s.ult = `${s.i}.${s.j}`;
  if (sub.pag && sub.pag !== s.ruta) s.ruta = sub.pag;
  else if (sub.sel?.startsWith('tab:') && !TABS.includes(s.ruta)) s.ruta = '/';
  s.visto = false;
}
function revisar(s: Sim): boolean {
  const p = PASOS[s.i], sub = p.sub[s.j], c = cx(s);
  if (p.hecho && !sub.ver && p.hecho(c, s.b0)) { s.log.push(`${p.id} hecho`); s.i++; s.j = 0; s.b0 = -1; return true; }
  if (sub.listo?.(c)) { s.j++; return true; }
  if (sub.req?.(c)) { s.visto = true; return false; }
  const j = volverA(sub, c, s.visto);
  if (j != null) { s.log.push(`${p.id} vuelve a ${j}`); s.j = j; return true; }
  return false;
}
function correr(cancelar: boolean) {
  const s: Sim = { i: 0, j: 0, b0: -1, ruta: '/', n: { cuentas: 0, tarjetas: 0, bolsillos: 0, cats: 3 }, ev: new Set(), visto: false, log: [] };
  const cancelados = new Set<string>();
  for (let vuelta = 0; vuelta < 200 && s.i < PASOS.length; vuelta++) {
    const p = PASOS[s.i];
    if (s.b0 === -1) s.b0 = p.base ? p.base(cx(s)) : 0;
    entrar(s);
    while (revisar(s)) { if (s.i >= PASOS.length) return s; if (s.b0 === -1) s.b0 = PASOS[s.i].base?.(cx(s)) ?? 0; entrar(s); }
    const sub = PASOS[s.i].sub[s.j];
    const D = decidir({ paso: PASOS[s.i], sub, c: cx(s), caja: true, repaso: false, libreToque: false, hojas: 0, teclado: false, recogida: false });
    /* lo que haría la persona */
    if (sub.ver) {
      expect(D.siguiente).toBe(true);
      if (s.j + 1 < PASOS[s.i].sub.length) s.j++; else { s.i++; s.j = 0; s.b0 = -1; }
      continue;
    }
    if (sub.sel === 'buscador') { expect(D.mascara).toBe('hueco'); s.ev.add('buscar'); continue; }
    if (sub.sel) {
      /* lo resaltado se puede tocar */
      expect([PASOS[s.i].id, s.j, D.aroBloquea]).toEqual([PASOS[s.i].id, s.j, false]);
      s.ruta = TOCAR[sub.sel]; continue;
    }
    /* un formulario: la primera vez lo cancela (si se pide), después lo guarda */
    const id = `${PASOS[s.i].id}.${s.j}`;
    expect(D.mascara).toBe('ninguna');
    if (sub.req) { s.visto = true; }
    if (cancelar && !cancelados.has(id)) {
      cancelados.add(id);
      s.ruta = PASOS[s.i].id === 'movimiento' ? '/movimientos' : { cuenta: '/cuentas', bolsillo: '/billetera/c0', tarjeta: '/cuentas', cobro: '/cobros', categoria: '/categorias' }[PASOS[s.i].id] ?? '/';
      if (PASOS[s.i].id === 'movimiento') s.ruta = '/anotar';   // en anotar no hay "cancelar": se queda
      continue;
    }
    const pid = PASOS[s.i].id;
    if (pid === 'cuenta') { s.n.cuentas++; s.ruta = '/cuentas'; }
    else if (pid === 'bolsillo') { s.n.bolsillos++; s.ruta = '/billetera/c0'; }
    else if (pid === 'tarjeta') { s.n.tarjetas++; s.ruta = '/cuentas'; }
    else if (pid === 'movimiento') s.ev.add('movimiento');   // sin descripción
    else if (pid === 'cobro') { s.ev.add('cobro'); s.ruta = '/cobros'; }
    else if (pid === 'categoria') { s.n.cats++; s.ruta = '/categorias'; }
  }
  return s;
}
describe('el recorrido completo', () => {
  test('haciendo todo bien llega al final', () => {
    const s = correr(false);
    expect(s.i).toBeGreaterThanOrEqual(PASOS.length);
    expect(s.log.filter((x) => x.endsWith('hecho'))).toEqual(['cuenta hecho', 'bolsillo hecho', 'tarjeta hecho', 'movimiento hecho', 'cobro hecho', 'categoria hecho']);
  });
  test('cancelando cada formulario una vez, vuelve atrás y también llega al final', () => {
    const s = correr(true);
    expect(s.i).toBeGreaterThanOrEqual(PASOS.length);
    expect(s.log.filter((x) => x.includes('vuelve'))).toEqual(['cuenta vuelve a 1', 'bolsillo vuelve a 1', 'tarjeta vuelve a 0', 'cobro vuelve a 1', 'categoria vuelve a 1']);
  });
});

/* ===== lo que se señala: si la pantalla está dos veces, se mide la que se ve ===== */
describe('objetivos: se mide el de la página que se está viendo', () => {
  type F = { measureInWindow: (cb: (x: number, y: number, w: number, h: number) => void) => void; measureLayout: (r: unknown, ok: () => void, fail: () => void) => void };
  const falso = (y: number, pag: object): F => ({
    measureInWindow: (cb) => cb(10, y, 100, 40),
    measureLayout: (r, ok, fail) => (r === pag ? ok() : fail()),
  });
  test('dos pantallas iguales montadas: gana la de la página que se ve, y al desmontar se quita', async () => {
    const abajo = {}, arriba = {};
    const vA = falso(500, abajo), vB = falso(300, arriba);
    const ref = O.objetivo('prueba');
    const quitarB = ref(vB);          // la de arriba se montó primero…
    const quitarA = ref(vA);          // …y la de abajo después (antes ganaba la última: el hueco salía corrido)
    const salir = O.registrarPagina({ mover: () => {}, nodo: () => arriba });
    expect((await O.medir('prueba'))?.y).toBe(300);
    salir();
    const salir2 = O.registrarPagina({ mover: () => {}, nodo: () => abajo });
    expect((await O.medir('prueba'))?.y).toBe(500);
    quitarA?.();
    expect(await O.medir('prueba')).toBeNull();   // la de abajo ya no está y la otra no es de esta página
    salir2();
    expect((await O.medir('prueba'))?.y).toBe(300);   // sin página registrada: la que quede
    quitarB?.();
    expect(await O.medir('prueba')).toBeNull();
  });
});
