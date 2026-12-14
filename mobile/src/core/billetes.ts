import type { Datos } from '@/data/tipos';
import { guardaMon } from './cuentas';
import { money } from './pesos';

/**
 * Billetes y monedas del efectivo: la MISMA lógica de la web (index.html: minBilletes, pagarCon,
 * formasDe, autoLlenar, autoVuelta, pintarBM y "mb-ok"). tests/billetes.test.ts la compara con la web.
 */
export const DEN = [2000, 5000, 10000, 20000, 50000, 100000];
export const MON = [50, 100, 200, 500, 1000];
export const BNOM: Record<number, string> = {
  2000: 'Débora Arango', 5000: 'José Asunción Silva', 10000: 'Virginia Gutiérrez',
  20000: 'Alfonso López Michelsen', 50000: 'Gabriel García Márquez', 100000: 'Carlos Lleras Restrepo',
};
export type Conteo = Record<number, number>;

export const sumaB = (o: Conteo | null | undefined) => Object.entries(o || {}).reduce((a, [d, c]) => a + Number(d) * Number(c), 0);
export const cuantosB = (o: Conteo) => Object.values(o || {}).reduce((a, c) => a + Number(c), 0);
export const limpiaB = (o: Conteo) => {
  const r: Conteo = {};
  Object.entries(o || {}).forEach(([d, c]) => { if (Number(c)) r[Number(d)] = Number(c); });
  return r;
};

const _cache: Record<number, Conteo | null> = {};
/** ¿se puede armar este monto exacto solo con billetes? (menor cantidad posible) */
export function minBilletes(monto: number): Conteo | null {
  if (monto < 0 || monto % 1000) return null;
  if (_cache[monto] !== undefined) return _cache[monto] && { ..._cache[monto]! };
  const n = monto / 1000, U = [2, 5, 10, 20, 50, 100], INF = 1e9;
  const dp = new Array(n + 1).fill(INF), pk = new Array(n + 1).fill(-1);
  dp[0] = 0;
  for (let i = 1; i <= n; i++) for (const u of U) if (i >= u && dp[i - u] + 1 < dp[i]) { dp[i] = dp[i - u] + 1; pk[i] = u; }
  let r: Conteo | null = null;
  if (dp[n] < INF) { r = {}; let i = n; while (i > 0) { const u = pk[i]; r[u * 1000] = (r[u * 1000] || 0) + 1; i -= u; } }
  _cache[monto] = r;
  return r && { ...r };
}
export const esBillete = (m: number) => m >= 0 && m % 1000 === 0 && !!minBilletes(m);
/** el pedazo del vuelto que sí cabe en billetes; el resto son monedas */
export function repHasta(c: number) { let m = Math.floor(c / 1000) * 1000; while (m > 0 && !esBillete(m)) m -= 1000; return Math.max(m, 0); }

/** la mejor forma de pagar `monto` con los billetes que tengo: primero la que menos se pasa, después la de menos billetes */
export function pagarCon(monto: number, disp: Conteo): Conteo | null {
  const D = DEN.filter((d) => (disp[d] || 0) > 0);
  const cap = D.reduce((a, d) => a + d * disp[d], 0);
  if (cap < monto) return null;
  const N = cap / 1000, INF = 1e9;
  let prev = new Array(N + 1).fill(INF); prev[0] = 0;
  const capas = [prev.slice()];
  for (const d of D) {
    const u = d / 1000, cur = new Array(N + 1).fill(INF);
    for (let i = 0; i <= N; i++)
      for (let k = 0; k <= disp[d] && k * u <= i; k++) { const v = prev[i - k * u] + k; if (v < cur[i]) cur[i] = v; }
    capas.push(cur.slice()); prev = cur;
  }
  let best = -1;
  for (let i = Math.ceil(monto / 1000); i <= N; i++) if (prev[i] < INF) { best = i; break; }
  if (best < 0) return null;
  const r: Conteo = {}; let i = best;
  for (let j = D.length - 1; j >= 0; j--) {
    const d = D[j], u = d / 1000;
    for (let k = 0; k <= disp[d] && k * u <= i; k++)
      if (capas[j][i - k * u] + k === capas[j + 1][i]) { if (k) r[d] = k; i -= k * u; break; }
  }
  return r;
}
/** todas las formas de que me devuelvan ese vuelto (para las sugerencias) */
export function formasDe(monto: number, tope = 5): Conteo[] {
  if (!esBillete(monto) || monto === 0) return [];
  const res: Conteo[] = [], D = [...DEN].reverse(); let pasos = 0;
  (function rec(i: number, resto: number, acc: Conteo) {
    if (res.length >= 40 || pasos++ > 60000) return;
    if (resto === 0) { res.push({ ...acc }); return; }
    if (i >= D.length) return;
    const d = D[i], max = Math.floor(resto / d);
    for (let k = max; k >= 0; k--) {
      if (k) acc[d] = k; else delete acc[d];
      rec(i + 1, resto - d * k, acc);
      if (res.length >= 40 || pasos > 60000) break;
    }
    delete acc[d];
  })(0, monto, {});
  res.sort((a, b) => cuantosB(a) - cuantosB(b));
  return res.slice(0, tope);
}
/** unas monedas que suman `v` (las de más valor primero) */
export function monedasDe(v: number): Conteo | null {
  const r: Conteo = {}; let x = Math.round(v);
  MON.slice().reverse().forEach((d) => { const k = Math.floor(x / d); if (k > 0) { r[d] = k; x -= k * d; } });
  return x === 0 ? r : null;
}
export const textoB = (o: Conteo) => DEN.slice().reverse().filter((d) => o[d]).map((d) => `${o[d]}×${d / 1000}k`).join(' + ');
export const textoM = (o: Conteo) => MON.slice().reverse().filter((d) => o && o[d]).map((d) => `${o[d]} de ${money(d)}`).join(', ');

/* ---------------- el contador (el modal de la web) ---------------- */
export type ModoB = 'gasto' | 'ingreso' | 'sale' | 'entra';
export const LAB: Record<ModoB, { p: string; hp: string; hm: string; v: string; hv: string }> = {
  gasto: { p: '¿Con qué pagaste?', hp: 'Los billetes que sacaste de la billetera.', hm: 'Billetes de la billetera y monedas que tenías.',
    v: '¿Con qué te devolvieron?', hv: 'Escoge los billetes que te dieron de vuelta.' },
  ingreso: { p: '¿Con qué te pagaron?', hp: 'Los billetes que entraron a la billetera.', hm: 'Los billetes entran a la billetera; las monedas no se guardan.',
    v: '¿Le devolviste algo?', hv: 'Si te pagó de más y le diste vuelto.' },
  sale: { p: '¿Qué entregaste?', hp: 'Los billetes que salieron de la billetera.', hm: 'Billetes de la billetera y monedas que tenías.',
    v: '¿Te devolvieron algo?', hv: 'Si entregaste de más.' },
  entra: { p: '¿Qué recibiste?', hp: 'Los billetes que entraron a la billetera.', hm: 'Los billetes entran a la billetera; las monedas no se guardan.',
    v: '¿Entregaste algo?', hv: 'Si tuviste que dar algo a cambio.' },
};

export type BM = {
  modo: ModoB; dir: 1 | -1; monto: number; caja: string; exacto: boolean; destino: string | null;
  titulo: string; sub: string;
  conMonedas: boolean; gm: boolean;
  entra: Conteo; sale: Conteo; mentra: Conteo; msale: Conteo;
  W: Conteo; MW: Conteo; baseDest: Conteo;
};
export type Lado = 'entra' | 'sale' | 'mentra' | 'msale';
export type Pedido = {
  modo: ModoB; dir: 1 | -1; monto: number; caja: string; exacto: boolean; destino: string | null; titulo: string; sub: string;
  /* al editar: la billetera como si el movimiento no estuviera (base, mbase y baseDest de la web) */
  base?: Record<number, number> | null; mbase?: Record<number, number> | null; baseDest?: Record<number, number> | null;
};

export function crearBM(d: Datos, o: Pedido): BM {
  const bm: BM = {
    ...o, conMonedas: false, gm: !o.exacto && guardaMon(d, o.caja),
    entra: {}, sale: {}, mentra: {}, msale: {},
    W: o.base || d.billeteras[o.caja] || {}, MW: o.mbase || d.monederos[o.caja] || {}, baseDest: o.baseDest || (o.destino && d.billeteras[o.destino]) || {},
  };
  return autoLlenar(bm);
}
const ladoPrincipal = (b: BM): 'entra' | 'sale' => (b.dir < 0 ? 'sale' : 'entra');
const ladoVuelto = (b: BM): 'entra' | 'sale' => (b.dir < 0 ? 'entra' : 'sale');

/** solo billetes: se propone la forma de pagar y el vuelto. Con monedas no se llena nada solo. */
export function autoLlenar(b0: BM): BM {
  const b = { ...b0, entra: {}, sale: {}, mentra: {}, msale: {} } as BM;
  if (b.conMonedas) return b;
  if (b.dir < 0) b.sale = pagarCon(b.monto, b.W) || {};
  else b.entra = minBilletes(b.monto) || minBilletes(repHasta(b.monto)) || {};
  return autoVuelta(b);
}
/** rellena solo el lado del vuelto, con la opción de menos billetes */
export function autoVuelta(b0: BM): BM {
  const b = { ...b0 };
  if (b.conMonedas || b.exacto) return b;
  if (b.dir < 0) { const c = sumaB(b.sale) - b.monto; b.entra = c > 0 ? minBilletes(repHasta(c)) || {} : {}; }
  else { const c = sumaB(b.entra) - b.monto; b.sale = c > 0 ? minBilletes(repHasta(c)) || {} : {}; }
  return b;
}
export function conMonedas(b: BM, v: boolean): BM {
  return v === b.conMonedas ? b : autoLlenar({ ...b, conMonedas: v });
}
/** + / − en una fila (como los botones de la web) */
export function tocar(b0: BM, lado: Lado, d: number, k: 1 | -1): BM {
  const b = { ...b0, [lado]: { ...b0[lado] } } as BM;
  const n = (b[lado][d] || 0) + k;
  if (n <= 0) delete b[lado][d]; else b[lado][d] = n;
  return lado === ladoPrincipal(b) ? autoVuelta(b) : b;
}
export function ponerForma(b: BM, f: Conteo): BM {
  return { ...b, [ladoVuelto(b)]: { ...f } };
}

export type Fila = { d: number; n: number; max: number | null; lado: Lado; moneda?: boolean };
export type Vista = {
  exacto: boolean;
  textos: (typeof LAB)[ModoB];
  principal: { filas: Fila[]; monedas: Fila[]; tot: number; billetes: number; mon: number; bien: boolean; falta: string | null };
  vuelto: null | { vuelto: number; enB: number; formas: Conteo[]; filas: Fila[]; monedas: Fila[]; tot: number; billetes: number; mon: number; bien: boolean; texto: string };
  avisos: string[];
  ok: boolean;
  monedas: number;            // lo que no explican los billetes (BM._monedas de la web)
  det: Conteo | null;          // las monedas que te devolvieron (con monedero)
  queda: { nueva: number; cambio: number; billetes: number; mon: number | null };
  quedaDestino?: number;
  sinBilletes: boolean;        // exacto que no cuadra: se puede guardar sin decir los billetes
};

export function evaluar(b: BM, nom: (id: string) => string): Vista {
  if (b.exacto) {
    const tot = sumaB(b.sale), falta = b.monto - tot, ok = falta === 0;
    const filas: Fila[] = [];
    DEN.slice().reverse().forEach((d) => {
      const max = b.W[d] || 0;
      if (max === 0 && !(b.sale[d] || 0)) return;
      filas.push({ d, n: b.sale[d] || 0, max, lado: 'sale' });
    });
    const avisos: string[] = [];
    if (!DEN.some((d) => b.W[d])) avisos.push(`${nom(b.caja)} no tiene billetes`);
    if (falta > 0) avisos.push(`Faltan ${money(falta)} para los ${money(b.monto)}.`);
    else if (falta < 0) avisos.push(`Te estás pasando por ${money(-falta)}.`);
    return {
      exacto: true, textos: { ...LAB.sale, p: '¿Qué billetes pasaste?', hp: `Los billetes que pasan de ${nom(b.caja)} a ${nom(b.destino || '')}. Tienen que dar exacto: aquí no hay vuelto.` },
      principal: { filas, monedas: [], tot, billetes: tot, mon: 0, bien: ok, falta: null }, vuelto: null, avisos, ok, monedas: 0, det: null,
      queda: { nueva: sumaB(b.W) - tot, cambio: -tot, billetes: sumaB(b.W) - tot, mon: null },
      quedaDestino: sumaB(b.baseDest) + tot, sinBilletes: !ok,
    };
  }
  const L = LAB[b.modo], pr = ladoPrincipal(b), vu = ladoVuelto(b), CM = b.conMonedas, GM = b.gm;
  const prB = sumaB(b[pr]), prM = CM ? sumaB(b[('m' + pr) as Lado]) : 0, totPr = prB + prM;
  const vuB = sumaB(b[vu]), vuM = CM ? sumaB(b[('m' + vu) as Lado]) : 0, totVu = vuB + vuM;
  const neto = sumaB(b.entra) - sumaB(b.sale);
  const monedas = b.dir * b.monto - neto;
  const vuelto = Math.max(totPr - b.monto, 0);
  const enB = repHasta(vuelto);

  const pf: Fila[] = [];
  DEN.slice().reverse().forEach((d) => {
    const max = pr === 'sale' ? b.W[d] || 0 : null;
    if (max === 0 && !(b[pr][d] || 0)) return;
    pf.push({ d, n: b[pr][d] || 0, max, lado: pr });
  });
  const pm: Fila[] = [];
  if (CM) MON.slice().reverse().forEach((d) => {
    const lado = ('m' + pr) as Lado;
    const max = GM && pr === 'sale' ? b.MW[d] || 0 : null;
    if (max === 0 && !(b[lado][d] || 0)) return;
    pm.push({ d, n: b[lado][d] || 0, max, lado, moneda: true });
  });
  const falta = (b.dir < 0 || CM) && totPr < b.monto
    ? `Con eso no alcanza: faltan ${money(b.monto - totPr)} para los ${money(b.monto)}.${!CM && b.dir < 0 ? ' Si pusiste monedas, toca Billetes y monedas.' : ''}` : null;

  let vista: Vista['vuelto'] = null;
  if (vuelto > 0 || (CM && totVu > 0)) {
    const vf: Fila[] = [];
    DEN.slice().reverse().forEach((d) => {
      const max = vu === 'sale' ? (b.W[d] || 0) + (b.entra[d] || 0) : null;
      if (d > vuelto && !(b[vu][d] || 0)) return;
      if (max === 0 && !(b[vu][d] || 0)) return;
      vf.push({ d, n: b[vu][d] || 0, max, lado: vu });
    });
    const vm: Fila[] = [];
    if (CM) MON.slice().reverse().forEach((d) => {
      const lado = ('m' + vu) as Lado;
      if (d <= vuelto || (b[lado][d] || 0)) {
        const max = GM && vu === 'sale' ? (b.MW[d] || 0) + (b.mentra[d] || 0) : null;
        vm.push({ d, n: b[lado][d] || 0, max, lado, moneda: true });
      }
    });
    vista = {
      vuelto, enB, formas: CM ? [] : formasDe(enB, 5), filas: vf, monedas: vm, tot: totVu, billetes: vuB, mon: vuM,
      bien: CM ? totVu === vuelto : totVu === enB,
      texto: CM ? `Son ${money(vuelto)} de vuelto. Di con qué billetes y monedas.`
        : `${L.hv} Son ${money(vuelto)}${enB < vuelto ? `, y de esos solo ${money(enB)} caben en billetes` : ''}.`,
    };
  }

  const avisos: string[] = [];
  const monAhora = GM ? sumaB(b.MW) : 0;
  const dMon = GM ? (CM ? sumaB(b.mentra) - sumaB(b.msale) : Math.max(monedas, 0)) : 0;
  const nueva = sumaB(b.W) + neto + monAhora + dMon;
  let ok: boolean, mon: number, det: Conteo | null = null;
  if (!CM) {
    const md = GM && monedas > 0 && monedas < 2000 ? monedasDe(monedas) : null;
    if (md) {
      avisos.push(`${b.dir < 0 ? 'Te devuelven' : 'Te dan'} ${money(monedas)} en monedas y entran a ${nom(b.caja)} (${textoM(md)}). Si fueron otras, toca Billetes y monedas.`);
      det = md;
    } else if (monedas > 0 && monedas < 2000)
      avisos.push(`${b.dir < 0 ? 'Te devuelven' : 'Te dan'} ${money(monedas)} en monedas y como no las guardas, se pierden. ${b.dir < 0
        ? `En la práctica esto te costó ${money(b.monto + monedas)}.` : `De los ${money(b.monto)} en la billetera te quedan ${money(b.monto - monedas)}.`}`);
    else if (monedas >= 2000)
      avisos.push(`Quedan ${money(monedas)} sin contar, y eso es mucho para monedas. Te falta agregar algún billete, o toca Billetes y monedas.`);
    else if (monedas < 0) avisos.push(`Ojo: estás contando ${money(-monedas)} de más.`);
    ok = totPr > 0 && monedas >= 0 && monedas < 2000 && nueva >= 0;
    mon = GM ? 0 : Math.max(monedas, 0);
  } else {
    const resto = totPr - b.monto - totVu;
    if (totPr >= b.monto && resto > 0) avisos.push(`Falta decir con qué fueron ${money(resto)} del vuelto.`);
    else if (totPr >= b.monto && resto < 0) avisos.push(`Ojo: en el vuelto estás contando ${money(-resto)} de más.`);
    ok = totPr >= b.monto && totPr > 0 && resto === 0 && nueva >= 0;
    mon = GM ? 0 : sumaB(b.mentra) - sumaB(b.msale);
  }
  return {
    exacto: false, textos: L,
    principal: { filas: pf, monedas: pm, tot: totPr, billetes: prB, mon: prM, bien: (CM ? totPr >= b.monto : true) && totPr > 0, falta },
    vuelto: vista, avisos, ok, monedas: mon, det,
    queda: { nueva, cambio: neto + dMon, billetes: sumaB(b.W) + neto, mon: GM ? monAhora + dMon : null },
    sinBilletes: false,
  };
}

/** lo que se guarda en el movimiento (el botón "Listo" de la web) */
export function confirmar(b: BM, v: Vista): { billetes: Conteo | null; monedas: number; monedas_det: Conteo | null } {
  const delta: Conteo = {}, det: Conteo = {};
  DEN.forEach((d) => { const x = (b.entra[d] || 0) - (b.sale[d] || 0); if (x) delta[d] = x; });
  if (b.conMonedas) MON.forEach((d) => { const x = (b.mentra[d] || 0) - (b.msale[d] || 0); if (x) det[d] = x; });
  else if (v.det) Object.assign(det, v.det);
  return { billetes: Object.keys(delta).length ? delta : null, monedas: v.monedas, monedas_det: Object.keys(det).length ? det : null };
}
