import type { Datos } from '@/data/tipos';
import { ctaNom, cuenta, esTC, icoCat } from './cuentas';
import { fechaD, MESES_N } from './fechas';
import { fCorta } from './prestamos';
import { money, moneyK } from './pesos';

/**
 * Datos: la misma lógica de la página Datos de la web (pintarKpis, topMasOtras, coloresPara,
 * chartFlujo, chartSaldo, chartDow, serieEvo, pintarEvo, pintarTabla). Aquí solo se arman los números
 * y los textos; las gráficas las dibuja src/ui/graficas.tsx.
 * Las notas traen **negrita** como en la web (<b>).
 */
export type Modo = 'mes' | 'anio';
export type Periodo = { modo: Modo; y: number; m: number };
type N = number | string;
export type DP = {
  resumen: Record<string, N>;
  gasto_categorias: { categoria: string; total: N; veces: N }[];
  ingreso_categorias: { categoria: string; total: N; veces: N }[];
  gasto_cuentas: { cuenta: string; total: N; veces: N }[];
  por_dia: { fecha: string; gastos: N; ingresos?: N }[];
  por_mes: { mes: string; entradas: N; salidas: N; gastos?: N; ingresos?: N }[];
  saldo_diario: { fecha: string; plata: N }[];
  dia_semana: { dow: number; total: N; veces: N }[];
  top_gastos: Record<string, unknown>[];
};
export const MES3 = MESES_N.map((n) => n.slice(0, 3));
export const DOW = ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'];

const iso = (y: number, m: number, dd: number) => `${y}-${String(m + 1).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
export const rango = (P: Periodo): [string, string] =>
  P.modo === 'mes' ? [iso(P.y, P.m, 1), iso(P.y, P.m, new Date(P.y, P.m + 1, 0).getDate())] : [`${P.y}-01-01`, `${P.y}-12-31`];
export const claveP = (P: Periodo) => (P.modo === 'mes' ? `m${P.y}-${P.m}` : `a${P.y}`);
export const etiquetaP = (P: Periodo) => (P.modo === 'mes' ? `${MESES_N[P.m][0].toUpperCase()}${MESES_N[P.m].slice(1)} ${P.y}` : String(P.y));

/** a dónde se puede ir: no antes del primer año con movimientos ni después de hoy */
export function navP(P: Periodo, primerAnio: number, hoy = new Date()) {
  const idx = P.y * 12 + P.m, hoyIdx = hoy.getFullYear() * 12 + hoy.getMonth();
  return P.modo === 'mes'
    ? { prev: idx > primerAnio * 12, next: idx < hoyIdx }
    : { prev: P.y > primerAnio, next: P.y < hoy.getFullYear() };
}
export function moverP(P: Periodo, paso: 1 | -1): Periodo {
  if (P.modo === 'anio') return { ...P, y: P.y + paso };
  let m = P.m + paso, y = P.y;
  if (m < 0) { m = 11; y--; } if (m > 11) { m = 0; y++; }
  return { ...P, y, m };
}
export function cambiarModo(P: Periodo, modo: Modo, hoy = new Date()): Periodo {
  if (modo === P.modo) return P;
  return modo === 'mes' ? { modo, y: P.y, m: P.y === hoy.getFullYear() ? hoy.getMonth() : 11 } : { ...P, modo };
}

/** días que cuentan para el promedio: si el periodo está en curso, hasta hoy */
export function diasPeriodo(P: Periodo, hoyIso: string) {
  const [a, b] = rango(P);
  if (a > hoyIso) return 0;
  const fin = b < hoyIso ? b : hoyIso;
  return Math.round((fechaD(fin).getTime() - fechaD(a).getTime()) / 864e5) + 1;
}

export type Kpi = { k: string; v: string; tono: '' | 'sube' | 'baja'; det: string; ancho?: boolean };
export function kpis(d: Datos, r: DP, P: Periodo, hoyIso: string): Kpi[] {
  const R = r.resumen, n = (k: string) => Number(R[k] || 0), dias = diasPeriodo(P, hoyIso);
  const prom = dias ? n('gastos') / dias : 0, top = r.top_gastos[0];
  const neto = n('entradas') - n('salidas');
  const L: Kpi[] = [
    { k: 'Entró', v: money(n('entradas')), tono: 'sube', det: 'a tus cuentas' },
    { k: 'Salió', v: money(n('salidas')), tono: 'baja', det: 'gastos + pagos a tarjetas' },
    { k: 'Neto', v: money(neto), tono: neto < 0 ? 'baja' : 'sube', det: 'entró − salió' },
    { k: 'Gastaste', v: money(n('gastos')), tono: '', det: `${moneyK(prom)} al día · con TC` },
    { k: r.gasto_cuentas.filter((x) => esTC(d, x.cuenta)).length > 1 ? 'Con tarjetas' : 'Con la tarjeta', v: money(n('gastado_con_tc')), tono: '', det: `le pagaste ${moneyK(n('pagado_a_la_tc'))}` },
    { k: 'Movimientos', v: String(n('movimientos')), tono: '', det: `${n('n_gastos')} gastos · ${n('n_ingresos')} ingresos` },
  ];
  if (top) L.push({ k: 'El gasto más grande', v: money(Number(top.monto)), tono: 'baja', det: `${String(top.nota || top.categoria)} · ${fCorta(String(top.fecha))}`, ancho: true });
  return L;
}

/* ---------- colores: el color sigue a la categoría (no al puesto) ---------- */
export function colorPref(d: Datos, n: string, nPal: number) {
  const c = d.categorias.find((x) => x.nombre === n);
  if (c) return d.categorias.filter((x) => x.tipo === c.tipo).indexOf(c) % nPal;
  let h = 0; for (const ch of n) h = ((h * 31 + ch.charCodeAt(0)) >>> 0); return h % nPal;
}
export function coloresPara(d: Datos, nombres: string[], PAL: string[], GRIS: string) {
  const usados = new Set<string>(), r: Record<string, string> = {};
  nombres.forEach((n) => {
    const i = colorPref(d, n, PAL.length);
    for (let k = 0; k < PAL.length; k++) { const c = PAL[(i + k) % PAL.length]; if (!usados.has(c)) { r[n] = c; usados.add(c); return; } }
    r[n] = GRIS;
  });
  return r;
}
export function coloresCuentas(d: Datos, ids: string[], PAL: string[], GRIS: string) {
  const usados = new Set<string>(), r: Record<string, string> = {};
  ids.forEach((id) => {
    let c = cuenta(d, id)?.color as string | undefined;
    if (!c || usados.has(c)) c = PAL.find((p) => !usados.has(p)) || GRIS;
    usados.add(c); r[id] = c;
  });
  return r;
}

/* ---------- círculos ---------- */
export type Item = { nombre: string; etiqueta: string; ico?: string; total: number; veces: number; otras?: number; color: string };
export function topMasOtras(lista: { categoria?: string; cuenta?: string; total: N; veces: N }[], n: number) {
  const top: { nombre: string; total: number; veces: number; otras?: number }[] =
    lista.slice(0, n).map((x) => ({ nombre: String(x.categoria ?? x.cuenta), total: Number(x.total), veces: Number(x.veces) }));
  const resto = lista.slice(n);
  if (resto.length) top.push({ nombre: 'Otras', total: resto.reduce((a, x) => a + Number(x.total), 0), veces: resto.reduce((a, x) => a + Number(x.veces), 0), otras: resto.length });
  return top;
}
export function donaGasto(d: Datos, r: DP, PAL: string[], GRIS: string): Item[] {
  const T = topMasOtras(r.gasto_categorias, 5);
  const cm = coloresPara(d, T.filter((x) => !x.otras).map((x) => x.nombre), PAL, GRIS);
  return T.map((x) => ({ ...x, etiqueta: x.nombre, ico: x.otras ? undefined : icoCat(d, x.nombre), color: x.otras ? GRIS : cm[x.nombre] }));
}
export function donaCuentas(d: Datos, r: DP, PAL: string[], GRIS: string): Item[] {
  const cc = coloresCuentas(d, r.gasto_cuentas.map((x) => x.cuenta), PAL, GRIS);
  return r.gasto_cuentas.map((x) => ({ nombre: x.cuenta, etiqueta: ctaNom(d, x.cuenta), ico: icoCta(d, x.cuenta), total: Number(x.total), veces: Number(x.veces), color: cc[x.cuenta] }));
}
const icoCta = (d: Datos, id: string) => { const k = cuenta(d, id); return !k ? '🏦' : k.tipo === 'tarjeta' ? '💳' : k.tipo === 'efectivo' ? '💵' : id === 'nequi' ? '📲' : '🏦'; };
export const pct = (x: number, total: number) => (total ? Math.round((x / total) * 100) : 0);

/* ---------- barras por categoría ---------- */
export const barrasCats = (d: Datos, lista: DP['gasto_categorias']) =>
  lista.map((x) => ({ nombre: x.categoria, lab: `${icoCat(d, x.categoria)} ${x.categoria}`, total: Number(x.total), veces: Number(x.veces) }));

/* ---------- día a día (mes) / mes a mes (año) ---------- */
export function flujoMes(r: DP, P: Periodo, hoyIso: string) {
  const ult = new Date(P.y, P.m + 1, 0).getDate(), Pd: Record<number, number> = {};
  r.por_dia.forEach((x) => { Pd[Number(x.fecha.slice(8, 10))] = Number(x.gastos); });
  const labels: string[] = [], data: number[] = [];
  for (let i = 1; i <= ult; i++) { labels.push(String(i)); data.push(Pd[i] || 0); }
  const tot = data.reduce((a, b) => a + b, 0), dias = diasPeriodo(P, hoyIso);
  if (!tot) return { vacio: 'Sin gastos en este mes' as const, labels, data, mx: 0, nota: '' };
  const mx = Math.max(...data), dmx = data.indexOf(mx) + 1;
  return { vacio: null, labels, data, mx, nota: `Promedio **${money(dias ? tot / dias : 0)}** al día · el día que más: el **${dmx}** con **${money(mx)}**` };
}
export function flujoAnio(r: DP) {
  const Pm: Record<number, DP['por_mes'][number]> = {};
  r.por_mes.forEach((x) => { Pm[Number(x.mes.slice(5, 7)) - 1] = x; });
  const ent = MES3.map((_, i) => Number(Pm[i]?.entradas || 0)), sal = MES3.map((_, i) => Number(Pm[i]?.salidas || 0));
  if (!ent.some(Boolean) && !sal.some(Boolean)) return { vacio: 'Nada en este año' as const, ent, sal, nota: '' };
  const meses = Object.keys(Pm).length, g = Number(r.resumen.gastos);
  return { vacio: null, ent, sal, nota: `Gastaste en promedio **${money(meses ? g / meses : 0)}** al mes` };
}

/* ---------- cómo se movió la plata ---------- */
export function saldo(r: DP, hoyIso: string) {
  const pts = r.saldo_diario.filter((x) => x.fecha <= hoyIso);
  if (!pts.length) return { vacio: 'Todavía no hay datos de este periodo' as const, fechas: [] as string[], vals: [] as number[], iMx: -1, iMn: -1, nota: '' };
  const vals = pts.map((x) => Number(x.plata));
  const mx = Math.max(...vals), mn = Math.min(...vals), iMx = vals.indexOf(mx), iMn = vals.indexOf(mn);
  return {
    vacio: null, fechas: pts.map((x) => x.fecha), vals, iMx, iMn,
    nota: `Plata total en tus cuentas (sin tarjetas) según el historial · máximo **${money(mx)}** el ${fCorta(pts[iMx].fecha)} · mínimo **${money(mn)}** el ${fCorta(pts[iMn].fecha)} · ${pts[pts.length - 1].fecha === hoyIso ? 'hoy' : 'cerró en'} **${money(vals[vals.length - 1])}**`,
  };
}
/** la etiqueta del eje x del saldo: el día (mes) o el mes cuando arranca (año) */
export const ejeSaldo = (f: string, modo: Modo) => (modo === 'mes' ? String(Number(f.slice(8, 10))) : f.slice(8, 10) === '01' ? MES3[Number(f.slice(5, 7)) - 1] : null);
const SEM_C = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
/** "lun, 14 de dic" (el título del tooltip de la web) */
export const fechaTip = (f: string) => `${SEM_C[fechaD(f).getDay()]}, ${fCorta(f)}`;

/* ---------- día de la semana ---------- */
export function dow(r: DP) {
  const Pw: Record<number, DP['dia_semana'][number]> = {};
  r.dia_semana.forEach((x) => { Pw[x.dow] = x; });
  const data = DOW.map((_, i) => Number(Pw[i + 1]?.total || 0)), veces = DOW.map((_, i) => Number(Pw[i + 1]?.veces || 0));
  return { data, veces, mx: Math.max(0, ...data), vacio: data.some(Boolean) ? null : 'Sin gastos en este periodo' };
}

/* ================= EN EL TIEMPO ================= */
export type FilaEvo = {
  mes: string; lab: string; largo: string; meses?: number;
  entradas: number; salidas: number; neto: number; gastado_con_tc: number; pagado_a_la_tc: number;
  plata_max: number; plata_min: number; plata_fin: number; dia_del_max: string;
  [k: string]: number | string | undefined;
};
export type Evo = { meses: Record<string, N>[]; cats: { mes: string; categoria: string; total: N }[]; ctas: { mes: string; cuenta: string; saldo_fin: N }[] };
/** una fila por periodo: los meses tal cual, o sumados por año */
export function serieEvo(E: Evo, modo: Modo): FilaEvo[] {
  const M = E.meses.map((r) => { const o: Record<string, N> = { ...r }; for (const k in o) if (k !== 'mes' && k !== 'dia_del_max') o[k] = Number(o[k]); return o as unknown as FilaEvo; });
  if (modo === 'mes') return M.map((r) => { const [y, m] = r.mes.split('-'); return { ...r, lab: `${MES3[Number(m) - 1]} ${y.slice(2)}`, largo: `${MESES_N[Number(m) - 1]} de ${y}` }; });
  const A: Record<string, FilaEvo> = {};
  M.forEach((r) => {
    const y = r.mes.slice(0, 4);
    if (!A[y]) A[y] = { ...r, lab: y, largo: y, meses: 0 };
    const a = A[y];
    if (a.meses) {
      (['entradas', 'salidas', 'neto', 'gastado_con_tc', 'pagado_a_la_tc'] as const).forEach((k) => { a[k] += r[k]; });
      if (r.plata_max > a.plata_max) { a.plata_max = r.plata_max; a.dia_del_max = r.dia_del_max; }
      a.plata_min = Math.min(a.plata_min, r.plata_min);
      ['plata_fin', 'efectivo_fin', 'bancolombia_fin', 'nequi_fin', 'deuda_tc_fin'].forEach((k) => { a[k] = r[k]; });
    }
    a.meses = (a.meses || 0) + 1;
  });
  return Object.values(A);
}
export function notaEvo(S: FilaEvo[], anual: boolean) {
  const ult = S[S.length - 1], ant = S[S.length - 2];
  if (!ult) return '';
  return `La línea es con cuánto cerraste cada ${anual ? 'año' : 'mes'}; la franja va del mínimo al máximo que tuviste.`
    + (ant ? ` Frente a ${ant.largo}: **${ult.plata_fin >= ant.plata_fin ? '+' : ''}${money(ult.plata_fin - ant.plata_fin)}**.` : '')
    + (anual && S.length < 2 ? ' Cuando lleves más de un año anotando, aquí vas a ver cómo cambia año a año.' : '');
}
const idxDe = (S: FilaEvo[], anual: boolean) => { const idx: Record<string, number> = {}; S.forEach((r, i) => { idx[anual ? r.lab : r.mes.slice(0, 7)] = i; }); return idx; };
const per = (mes: string, anual: boolean) => (anual ? mes.slice(0, 4) : mes.slice(0, 7));
/** con cuánto cerró cada cuenta (y lo que se debía en cada tarjeta), también las de la papelera */
export function cuentasEvo(d: Datos, E: Evo, S: FilaEvo[], anual: boolean, PAL: string[], GRIS: string) {
  const idx = idxDe(S, anual), porCta: Record<string, (number | null)[]> = {};
  E.ctas.forEach((r) => { const i = idx[per(r.mes, anual)]; if (i === undefined) return; (porCta[r.cuenta] ??= S.map(() => null))[i] = Number(r.saldo_fin); });
  const orden = (id: string) => (cuenta(d, id) as { orden?: number } | undefined)?.orden ?? 99;
  const ids = Object.keys(porCta).filter((id) => porCta[id].some((v) => v))
    .sort((a, b) => (Number(esTC(d, a)) - Number(esTC(d, b))) || (orden(a) - orden(b)) || ctaNom(d, a).localeCompare(ctaNom(d, b)));
  const cc = coloresCuentas(d, ids, PAL, GRIS);
  return ids.map((id) => ({ nombre: (esTC(d, id) ? 'Deuda ' : '') + ctaNom(d, id), datos: porCta[id], color: cc[id], punteada: esTC(d, id) }));
}
/** categorías en el tiempo: las 6 que más pesan + otras */
export function catsEvo(d: Datos, E: Evo, S: FilaEvo[], anual: boolean, PAL: string[], GRIS: string) {
  const tot: Record<string, number> = {};
  E.cats.forEach((c) => { tot[c.categoria] = (tot[c.categoria] || 0) + Number(c.total); });
  const top = Object.keys(tot).sort((a, b) => tot[b] - tot[a]).slice(0, 6), cm = coloresPara(d, top, PAL, GRIS);
  const idx = idxDe(S, anual);
  const series = [...top, 'Otras'].map((n) => ({ nombre: n, datos: S.map(() => 0), color: n === 'Otras' ? GRIS : cm[n] }));
  E.cats.forEach((c) => { const i = idx[per(c.mes, anual)]; if (i === undefined) return; series[top.includes(c.categoria) ? top.indexOf(c.categoria) : top.length].datos[i] += Number(c.total); });
  return series.filter((s) => s.datos.some(Boolean));
}
const diaLargo = (f: string) => { const x = fechaD(f); return `${x.getDate()} de ${MESES_N[x.getMonth()]} de ${x.getFullYear()}`; };
/** la tabla "Plata por mes" (o por año) */
export function tablaEvo(S: FilaEvo[]) {
  if (!S.length) return null;
  const pico = S.reduce((a, b) => (b.plata_max > a.plata_max ? b : a));
  return {
    pico: money(pico.plata_max), picoDia: pico.dia_del_max ? diaLargo(pico.dia_del_max) : '—',
    filas: [...S].reverse().map((x) => ({
      largo: x.largo, entradas: x.entradas, salidas: x.salidas, neto: x.neto,
      sub: `Máximo **${money(x.plata_max)}** el ${x.dia_del_max ? fCorta(x.dia_del_max) : '—'} · mínimo **${money(x.plata_min)}** · cerró en **${money(x.plata_fin)}**`
        + (x.gastado_con_tc || x.pagado_a_la_tc ? ` · TC: gasté **${money(x.gastado_con_tc)}**, pagué **${money(x.pagado_a_la_tc)}**` : ''),
    })),
  };
}
