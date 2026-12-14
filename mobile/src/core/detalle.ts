import type { Datos } from '@/data/tipos';
import { cuantosB, sumaB, type Conteo } from './billetes';
import { cuenta, ctaNom, esCaja, esTC, guardaMon, icoCat, pSaldo } from './cuentas';
import { pct, tasaDe, tasaEA } from './cuotas';
import { fechaCompleta, fechaD, fechaMedia, hoyISO, listaMeses } from './fechas';
import { money } from './pesos';
import { cajaDe, efectos } from './editar';
import { entraPlata, NOMT, partesDe, type Mov } from './movs';

/**
 * El detalle de un movimiento: las mismas filas que abrirDetalle() de la web, en datos
 * (la pantalla decide cómo pintarlas). tests/detalle.test.ts lo compara con la web.
 */
export type Linea = { izq: string; sub?: string; eti?: string; der?: string; editar?: string };
export type FilaD = {
  k: string;
  v?: string;                         // el texto
  eti?: string;                       // "en la papelera", "extracto"…
  tono?: 'sube' | 'baja' | 'aviso';
  fuerte?: boolean;
  nota?: string;                      // texto pequeño debajo
  lineas?: Linea[];                   // partes o carteras
  billetes?: { b: Conteo; m: Conteo };
  prestamo?: string;                  // id del préstamo (botón "Ver")
};
export type CobroD = { n: number; meses: string[]; persona: string | null; lista: { nombre: string; icono: string; tipo: string } | null };

/** el corte en el que cae una fecha (tcPeriodo) */
export function tcPeriodo(f: string, dia: number) {
  const d = fechaD(f), c = new Date(d.getFullYear(), d.getMonth(), dia);
  return d >= c ? c : new Date(d.getFullYear(), d.getMonth() - 1, dia);
}
export const diaCorteDe = (d: Datos, id: string | null) => Math.min(Math.max(Number(cuenta(d, id)?.dia_corte) || 15, 1), 28);

/** las filas de una compra a cuotas (filasCuotas) */
export function filasCuotas(d: Datos, x: Mov, hoy = hoyISO()): FilaD[] {
  const n = Number(x.cuotas) || 1, P = Number(x.monto);
  if (n <= 1) return [{ k: 'Cuotas', v: '1 · sin intereses' }];
  const c = Number(x.cuota_valor) || P / n, t = x.tasa_mensual != null ? Number(x.tasa_mensual) : tasaDe(P, n, c), tot = c * n, intr = t === 0 ? 0 : Math.max(tot - P, 0);
  const p0 = tcPeriodo(x.fecha, diaCorteDe(d, x.cuenta)), corte = (k: number) => new Date(p0.getFullYear(), p0.getMonth() + k, p0.getDate());
  const h = fechaD(hoy); let van = 0; for (let k = 1; k <= n; k++) if (corte(k) <= h) van++;
  return [
    { k: 'Cuotas', v: `${n} de ${money(c)}` },
    { k: 'Tasa', v: t == null ? '—' : `${pct(t)}% mensual`, nota: t == null ? undefined : `≈ ${pct(tasaEA(t), 1)}% al año` },
    { k: 'Intereses', v: intr ? money(intr) : 'sin intereses', tono: intr ? 'baja' : undefined },
    { k: 'Pagas en total', v: money(tot), fuerte: true },
    { k: 'Cortes', v: `del ${fechaMedia(corte(1))} al ${fechaMedia(corte(n))}`, nota: `van ${van} de ${n} facturadas` },
  ];
}

/** arriba, grande: el monto con signo y qué es */
export function cabezaDetalle(x: Mov, grupo: Mov[] | null) {
  const entra = entraPlata(x);
  const montoT = grupo ? grupo.reduce((a, r) => a + Number(r.monto), 0) : Number(x.monto);
  return { monto: (entra ? '+' : '−') + money(montoT).replace('-', ''), entra, tipo: NOMT[x.tipo] || x.tipo };
}

export function filasDetalle(d: Datos, x: Mov, grupo: Mov[] | null, cobro: CobroD | null, hoy = hoyISO()): FilaD[] {
  const filas: FilaD[] = [];
  const entra = entraPlata(x);
  const papC = (id: string | null) => (cuenta(d, id)?.borrada ? 'en la papelera' : undefined);
  const bol = (id: string | null) => d.bolsillos.find((b) => b.id === id);
  if (x.nota) filas.push({ k: 'Qué fue', v: x.nota });
  filas.push({ k: 'Fecha', v: fechaCompleta(x.fecha) });
  if (x.tipo === 'traslado') filas.push({ k: 'De → a', v: `${ctaNom(d, x.cuenta_origen)} → ${ctaNom(d, x.cuenta)}`,
    eti: papC(x.cuenta_origen) || papC(x.cuenta) });
  else if (x.tipo === 'pago_tc') filas.push({ k: 'Tarjeta', v: ctaNom(d, x.cuenta), eti: papC(x.cuenta) }, { k: 'Pagada desde', v: ctaNom(d, x.cuenta_origen), eti: papC(x.cuenta_origen) });
  else if (grupo) filas.push({
    k: entra ? `Entró a ${grupo.length} carteras` : `Pagado con ${grupo.length} carteras`,
    lineas: grupo.map((r) => ({ izq: ctaNom(d, r.cuenta), eti: papC(r.cuenta), sub: r.bolsillo && bol(r.bolsillo) ? bol(r.bolsillo)!.nombre : undefined, der: money(Number(r.monto)), editar: r.id })),
    nota: 'La fecha, la categoría y la descripción son de todo el pago: si las cambias en una parte, cambian en todas.',
  });
  else filas.push({ k: esTC(d, x.cuenta) ? 'Tarjeta' : 'Cuenta', v: ctaNom(d, x.cuenta), eti: papC(x.cuenta) });
  const nbol = (id: string | null) => { const b = bol(id); return b ? { v: `${b.icono} ${b.nombre}`, eti: b.borrada ? 'en la papelera' : undefined } : null; };
  if (x.tipo === 'traslado') {
    const a = nbol(x.bolsillo_origen), b = nbol(x.bolsillo);
    if (x.bolsillo_origen && a) filas.push({ k: 'Sale del bolsillo', ...a });
    if (x.bolsillo && b) filas.push({ k: 'Entra al bolsillo', ...b });
  } else if (x.tipo === 'pago_tc') { const a = nbol(x.bolsillo_origen); if (x.bolsillo_origen && a) filas.push({ k: 'Bolsillo', ...a }); }
  else { const b = nbol(x.bolsillo); if (x.bolsillo && b && !grupo) filas.push({ k: 'Bolsillo', ...b }); }
  const pap = (n: string | null) => (d.categorias.some((c) => c.nombre === n && c.borrada_en) ? 'en la papelera' : undefined);
  const ps = partesDe(x);
  if (ps.length) filas.push({ k: `Dividido en ${ps.length}`, lineas: ps.map((p) => ({ izq: `${icoCat(d, p.categoria)} ${p.categoria}`, eti: pap(p.categoria), sub: p.nota || undefined, der: money(Number(p.monto)) })) });
  else if (x.categoria) filas.push({ k: 'Categoría', v: `${icoCat(d, x.categoria)} ${x.categoria}`, eti: pap(x.categoria) });
  if (esTC(d, x.cuenta) && x.tipo === 'gasto') filas.push(...filasCuotas(d, x, hoy));

  /* con qué billetes y monedas fue (en efectivo) */
  if (x.billetes || x.monedas_det) {
    const parte = (o: Conteo | null | undefined, neg: boolean) => { const r: Conteo = {}; Object.entries(o || {}).forEach(([den, c]) => { const n = Number(c); if (neg ? n < 0 : n > 0) r[Number(den)] = Math.abs(n); }); return r; };
    const salB = parte(x.billetes, true), entB = parte(x.billetes, false), salM = parte(x.monedas_det, true), entM = parte(x.monedas_det, false);
    const caja = cajaDe(d, x) || '', ef = efectos(d, x)[caja] || 0, sale = ef < 0 || (ef === 0 && x.tipo === 'gasto');
    const dosCajas = x.tipo === 'traslado' && esCaja(d, x.cuenta) && esCaja(d, x.cuenta_origen);
    if (cuantosB(salB) + cuantosB(salM)) filas.push({ k: dosCajas ? 'Pasaron' : sale ? (x.tipo === 'gasto' ? 'Pagaste con' : 'Entregaste') : 'Diste de vuelto', billetes: { b: salB, m: salM } });
    if (cuantosB(entB) + cuantosB(entM)) filas.push({ k: sale ? 'Te devolvieron' : 'Te pagaron con', billetes: { b: entB, m: entM } });
    const nb = sumaB(x.billetes);
    filas.push({
      k: ctaNom(d, caja) + (grupo ? ' (su parte)' : ''),
      v: nb ? `${nb < 0 ? '−' : '+'}${money(Math.abs(nb))} en billetes` : 'no cambió', tono: nb ? (nb < 0 ? 'baja' : 'sube') : undefined, fuerte: !!nb,
      nota: x.monedas_det ? (Number(x.monedas) === 0 && guardaMon(d, caja)
        ? `las monedas ${sumaB(x.monedas_det) >= 0 ? 'entraron a' : 'salieron de'} ${ctaNom(d, caja)}` : 'las monedas no se guardan') : undefined,
    });
    if (dosCajas && nb) filas.push({ k: ctaNom(d, x.cuenta), v: `+${money(Math.abs(nb))} en billetes`, tono: 'sube', fuerte: true });
  }
  if (!x.monedas_det && Number(x.monedas) > 0) filas.push({ k: 'En monedas', v: `${money(Number(x.monedas))} que no guardaste`, tono: 'aviso' });
  if (cobro && cobro.persona) {
    const l = cobro.lista;
    filas.push({ k: l && l.tipo === 'gasto' ? 'Pago de' : 'Cobro de', v: cobro.persona, nota: `${l ? `${l.icono} ${l.nombre} · ` : ''}${listaMeses(cobro.meses)}` });
  } else if (x.cobro_de) filas.push({ k: 'Cobro de', v: x.cobro_de });
  filas.push(x.historico ? { k: 'De dónde salió', eti: 'extracto' } : { k: 'De dónde salió', v: 'Lo anotaste tú' });
  /* un préstamo (lo que salió o lo que te pagaron) */
  const pp = d.prestamoPagos.find((q) => q.movimiento_id === x.id);
  const pr = (d.prestamos ?? []).find((p) => p.movimiento_id === x.id) || (pp && (d.prestamos ?? []).find((p) => p.id === pp.prestamo_id));
  if (pr) { const s = pSaldo(pr, d.prestamoPagos); filas.push({ k: 'Préstamo', v: `${pr.persona} · ${s > 0 ? `te debe ${money(s)}` : 'al día ✓'}`, prestamo: pr.id }); }
  return filas;
}

/** el aviso antes de borrar (md-borrar) */
export function avisoBorrar(d: Datos, x: Mov, grupo: Mov[] | null, cobro: CobroD | null) {
  let aviso = cobro && cobro.n > 1 ? `¿Borrar este movimiento? Queda como NO pagado en ${listaMeses(cobro.meses)}.`
    : cobro && cobro.n ? '¿Borrar este movimiento? Queda como NO pagado ese mes.' : '¿Borrar este movimiento?';
  if (x.historico) aviso = 'Este viene de los extractos y sirve para que cuadre el historial. ¿Seguro que lo borras?';
  const G = grupo && grupo[0] && grupo[0].pago_grupo === x.pago_grupo ? grupo : null;
  if (G) aviso = `¿Borrar este pago? Se borran sus ${G.length} partes (${G.map((r) => ctaNom(d, r.cuenta)).join(', ')}) y cada cartera vuelve a como estaba.`;
  return { aviso, grupo: !!G };
}
