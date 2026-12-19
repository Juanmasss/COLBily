import type { Datos } from '@/data/tipos';
import { paramsDe, type Filtro } from './buscar';
import { ctaNom } from './cuentas';
import { fechaD, MESES_N } from './fechas';
import { partesDe, type Mov } from './movs';
import { PALETAS } from './paletas';
import { legible, SERIES } from './tema';

/**
 * Descargar en Excel, como la web (abrirExcel, planoExcel, nombreExcel, descargarExcel): el filtro es el mismo del buscador
 * y el archivo lo arma el mismo excel.js. Se desbloquea cuando llevas un tiempo anotando.
 */
export const EXCEL_MIN = { movs: 30, dias: 14 };
export function progresoExcel(d: Datos, ahora = Date.now()) {
  const n = d.info.movimientos || 0, f = d.info.primer;
  const dias = f ? Math.max(0, Math.floor((ahora - fechaD(f).getTime()) / 864e5)) : 0;
  const pct = Math.round(100 * Math.min(1, (Math.min(n, EXCEL_MIN.movs) / EXCEL_MIN.movs + Math.min(dias, EXCEL_MIN.dias) / EXCEL_MIN.dias) / 2));
  return { n, dias, ok: n >= EXCEL_MIN.movs && dias >= EXCEL_MIN.dias, pct };
}
export const textoBloqueo = (p: ReturnType<typeof progresoExcel>) =>
  `Llevas **${Math.min(p.n, EXCEL_MIN.movs)} de ${EXCEL_MIN.movs}** movimientos y **${Math.min(p.dias, EXCEL_MIN.dias)} de ${EXCEL_MIN.dias}** días. Así el Excel trae datos que de verdad te sirven.`;

export const subExcel = (det: boolean) => det
  ? 'Trae resumen, ingresos vs gastos, categorías, comparación de meses, cuentas, días y plata por mes, con sus gráficas, y los movimientos con categoría y descripción.'
  : 'Trae resumen, ingresos vs gastos, cuentas, días y plata por mes, con sus gráficas, y los movimientos con fecha, tipo, cuenta y monto. Sin categorías ni descripciones.';
/** sin detalles no se filtra por categoría ni descripción (no salen en el archivo) */
export const filtroX = (F: Filtro, det: boolean): Filtro => (det ? F : { ...F, categoria: '', texto: '' });

/** cuánto pesa, más o menos (comprimido): sirve para el aviso */
export function pesoX(n: number, det: boolean) {
  const b = det ? 32000 + 56 * n : 24000 + 23 * n;
  return b >= 1e6 ? `${(b / 1e6).toLocaleString('es-CO', { maximumFractionDigits: 1 })} MB` : `${Math.round(b / 1e3)} KB`;
}
export const pesoTxt = (b: number) => (b >= 1e6 ? `${(b / 1e6).toLocaleString('es-CO', { maximumFractionDigits: 1 })} MB` : `${Math.max(1, Math.round(b / 1e3))} KB`);

type Grupo = { ids: string[]; total: number; cuentas: string[]; n: number };
/** los pagos con varias carteras: qué partes llegaron, cuánto suman y con qué carteras */
export function gruposDe(d: Datos, filas: Mov[]) {
  const G: Record<string, Grupo> = {};
  filas.forEach((x) => {
    if (!x.pago_grupo) return;
    const g = (G[x.pago_grupo] ??= { ids: [], total: 0, cuentas: [], n: Number((x as { pago_n?: number }).pago_n) || 0 });
    g.ids.push(x.id); g.total += Number(x.monto) || 0; g.cuentas.push(ctaNom(d, x.cuenta)); g.n = Math.max(g.n, g.ids.length);
  });
  return G;
}
/** el movimiento como va en el Excel: nombres en vez de códigos; con detalles, un dividido sale en una fila por categoría */
export function planoExcel(d: Datos, x: Mov, det: boolean, G: Record<string, Grupo>) {
  const bn = (id: string | null | undefined) => (id ? d.bolsillos.find((z) => z.id === id)?.nombre ?? '' : '');
  const dos = x.tipo === 'traslado' || x.tipo === 'pago_tc';
  const b: Record<string, unknown> = {
    fecha: x.fecha, tipo: x.tipo, monto: Number(x.monto) || 0, cuenta: ctaNom(d, x.cuenta),
    desde: dos ? (x.cuenta_origen ? ctaNom(d, x.cuenta_origen) : 'Otra cuenta') : '',
    bolsillo: [bn(x.bolsillo_origen), bn(x.bolsillo)].filter(Boolean).join(' → '),
    categoria: x.categoria, nota: x.nota || '', extracto: !!x.historico, cuotas: Number(x.cuotas) || null,
    cuadre: x.categoria === 'Ajuste de cuadre', creado: x.created_at,
  };
  const g = x.pago_grupo ? G[x.pago_grupo] : undefined;
  if (g && g.ids.length > 1) { const i = g.ids.indexOf(x.id); Object.assign(b, { pago: `${i + 1} de ${g.n}`, uno: i === 0 ? 1 : 0, total: g.total, cuentasPago: g.cuentas.join(' + ') }); }
  const ps = partesDe(x);
  if (!det || ps.length < 2 || !(x.tipo === 'gasto' || x.tipo === 'ingreso')) return [b];
  const L = ps.map((p) => ({ categoria: p.categoria, monto: Number(p.monto) || 0, nota: p.nota || '' }));
  /* si las partes no sumaran el total (no debería pasar), la diferencia va en la categoría del movimiento */
  const dif = Math.round(((b.monto as number) - L.reduce((a, l) => a + l.monto, 0)) * 100) / 100;
  if (dif) L.push({ categoria: x.categoria ?? '', monto: dif, nota: '' });
  return L.map((l, i) => ({ ...b, categoria: l.categoria, monto: l.monto, cuadre: false,
    nota: [x.nota, l.nota].filter(Boolean).join(' · '), notaMov: x.nota || '', parte: `${i + 1} de ${L.length}`, uno: i === 0 ? 1 : 0, np: L.length, total: b.monto }));
}
export function nombreExcel(F: Filtro, todos: boolean, det: boolean) {
  let per = 'todas las fechas';
  if (todos) per = 'todos';
  else if (F.fmodo === 'mes') per = `${MESES_N[F.mes]} ${F.anio}`;
  else if (F.fmodo === 'anio') per = String(F.anio);
  else if (F.fmodo === 'dia' && F.dia) per = F.dia;
  else if (F.fmodo === 'rango') { const p = paramsDe(F); if (p.p_desde || p.p_hasta) per = `${p.p_desde || 'inicio'} a ${p.p_hasta || 'hoy'}`; }
  return `Movimientos ${per} ${det ? 'con' : 'sin'} detalles.xlsx`.replace(/[\\/:*?"<>|]+/g, '-');
}
/** la plata de cada mes, dentro de las fechas del archivo */
export const plataExcel = (pm: Record<string, unknown>[], desde: string | null, hasta: string | null) => pm
  .filter((m) => (!desde || String(m.mes) >= desde.slice(0, 7) + '-01') && (!hasta || String(m.mes) <= hasta))
  .map((m) => ({ mes: m.mes, fin: Number(m.plata_fin), max: Number(m.plata_max), diaMax: m.dia_del_max, min: Number(m.plata_min), prom: Number(m.plata_promedio) }));
/** el color del archivo: el acento de la paleta, que se lea sobre blanco */
export const colorExcel = (tema: string | null | undefined) => {
  const pal = PALETAS.find((x) => x.id === tema) || PALETAS[0];
  return { color: legible(pal.c[4], '#FFFFFF', 4.5, '#1F2328'), up: '#047857', down: '#E11D48', serie: SERIES.claro };
};
