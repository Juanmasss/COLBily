import type { Cuenta, Datos } from '@/data/tipos';
import { DEN, MON, sumaB, limpiaB, type Conteo } from './billetes';
import { bolsDe, cuenta, dispBol, enUso, guardaMon, plataAct, sinDividir } from './cuentas';
import { pct } from './cuotas';
import { hoyISO, MESES_N } from './fechas';
import { money } from './pesos';

/**
 * Cuentas y tarjetas, bolsillos y cuadrar saldos: lo mismo que la web (index.html: abrirCta, mk-guardar,
 * pintarIntHint, abrirBol, bk-guardar, abrirPasar, bp-ok, btn-ajustes). tests/admin.test.ts lo compara.
 */
export const COLORES_CTA = ['#34D399', '#3B9EFF', '#E5257A', '#8B5CF6', '#F59E0B', '#C084FC', '#F97316', '#EF4444', '#A3E635', '#EC4899', '#14B8A6', '#94A3B8'];
export const EMOJIS_BOL = ['👛', '🛒', '🏠', '🐷', '💡', '🚗', '🏍️', '🎓', '✈️', '🎁', '🏥', '🍔', '📱', '🐶', '💼', '🎉', '🧾', '⛽', '💰', '🛟'];
export const icoCta = (k: Cuenta | undefined) => (!k ? '🏦' : k.tipo === 'tarjeta' ? '💳' : k.tipo === 'efectivo' ? '💵' : k.id === 'nequi' ? '📲' : '🏦');
/** lo que le pasó a una cuenta desde su saldo de arranque (sumaCuenta) */
export const sumaCuenta = (d: Datos, c: string) => { const k = cuenta(d, c); return k ? k.saldo - k.saldo_inicial : 0; };

/* ---------------- crear / editar una cuenta ---------------- */
export type Periodo = 'dia' | 'mes' | 'anio';
export type FormCuenta = {
  id: string | null; tipo: Cuenta['tipo']; nombre: string; color: string; corte: string; pago: number | null; saldo: string; bill: Conteo;
  int: { on: boolean; tasa: string; per: Periodo; liq: 'diaria' | 'mensual'; desde: string };
  mon: { on: boolean; cnt: Conteo };
  int0: string; mon0: string;
};
export function abrirCuenta(d: Datos, id: string | null, tipoNuevo: Cuenta['tipo'] = 'virtual'): FormCuenta {
  const k = id ? cuenta(d, id) : undefined;
  const libre = COLORES_CTA.find((c) => !enUso(d).some((x) => x.color === c)) || COLORES_CTA[0];
  const ti = !!k && Number(k.interes_tasa) > 0;
  const int = { on: ti, tasa: ti ? String(Number(k!.interes_tasa)) : '', per: ((k && k.interes_periodo) || 'anio') as Periodo,
    liq: ((k && k.interes_liquida) || 'diaria') as 'diaria' | 'mensual', desde: (k && k.interes_desde) || hoyISO() };
  const mon = { on: k ? guardaMon(d, k.id) : d.contarMonedas, cnt: k ? { ...(d.monederos[k.id] || {}) } : {} };
  return {
    id: k ? k.id : null, tipo: k ? k.tipo : tipoNuevo, nombre: k ? k.nombre : '', color: k ? k.color : libre,
    corte: k && k.tipo === 'tarjeta' && k.dia_corte ? String(k.dia_corte) : '', pago: k && k.tipo === 'tarjeta' ? k.dia_pago || null : null,
    saldo: '', bill: {}, int, mon, int0: JSON.stringify(int), mon0: JSON.stringify(mon),
  };
}
/** la tasa de un día (tasaDia de la web, como la calcula la base) */
export function tasaDia(tasa: number, per: string | null | undefined) {
  const t = Number(tasa) / 100; if (!(t > 0)) return 0;
  return per === 'dia' ? t : per === 'mes' ? Math.pow(1 + t, 12 / 365) - 1 : Math.pow(1 + t, 1 / 365) - 1;
}
/** "≈ 9,5% E.A. · con $1.000.000 serían unos $7.590 al mes…" (pintarIntHint) */
export function textoIntereses(d: Datos, f: FormCuenta, mes = new Date().getMonth()) {
  const t = Number(String(f.int.tasa).replace(',', '.'));
  if (!(t > 0)) return 'Escribe la tasa que te da el banco (ej. 0,005 % E.A.).';
  const rd = tasaDia(t, f.int.per), base = f.id ? Math.max(cuenta(d, f.id)?.saldo || 0, 0) : Number(f.saldo) || 0;
  const m = base * (Math.pow(1 + rd, 30) - 1), ea = (Math.pow(1 + rd, 365) - 1) * 100;
  return `≈ ${pct(ea, ea < 1 ? 4 : 2)}% E.A.${base ? ` · con ${money(base)} serían unos ${money(m)} al mes` : ''}. ` +
    `Se anotan solos como un ingreso "Intereses de ${MESES_N[mes]}"${f.int.liq === 'diaria' ? ' que crece cada día' : ' al final de cada mes'}. Si lo borras o le cambias el valor, la app ya no lo toca.`;
}
/** qué se ve en el formulario (pintarCtaModal) */
export function vistaCuenta(d: Datos, f: FormCuenta) {
  const nuevo = !f.id, esT = f.tipo === 'tarjeta';
  return {
    titulo: f.id ? (esT ? 'Editar tarjeta' : 'Editar cuenta') : esT ? 'Nueva tarjeta de crédito' : 'Nueva cuenta o billetera',
    sub: f.id ? `${esT ? 'Tarjeta de crédito' : f.tipo === 'efectivo' ? 'En efectivo, con billetes' : 'Virtual'} · si le cambias el nombre, cambia en todos sus movimientos`
      : esT ? 'Sale arriba con su corte anterior, corte actual y total a pagar' : 'Sale arriba con su saldo, y la puedes escoger al anotar',
    placeholder: esT ? 'ej. Nu, Falabella' : 'ej. Davibank, Alcancía',
    conTipo: nuevo && !esT,
    hintTipo: f.tipo === 'efectivo' ? 'Con billetes: al anotar te pregunto con qué billetes fue, como en la billetera.' : 'Banco, Nequi, Daviplata…: solo se lleva el saldo.',
    conCorte: esT, conPago: esT && (d.version ?? 5) >= 5, conSaldo: nuevo && f.tipo === 'virtual', conBilletes: nuevo && f.tipo === 'efectivo',
    conIntereses: f.tipo === 'virtual', conMonedas: d.contarMonedas && f.tipo === 'efectivo',
  };
}
/** el botón Guardar: qué se manda a la base, o qué falta (mk-guardar) */
export function planCuenta(d: Datos, f: FormCuenta) {
  const nombre = f.nombre.trim();
  if (!nombre) return { ok: false as const, err: 'Ponle un nombre' };
  let corte: number | null = null;
  if (f.tipo === 'tarjeta') {
    corte = Number(f.corte);
    if (!Number.isInteger(corte) || corte < 1 || corte > 28) return { ok: false as const, err: 'El día de corte va del 1 al 28' };
  }
  const nuevo = !f.id;
  const cuentaP = { p_id: f.id, p_nombre: nombre, p_tipo: f.tipo, p_color: f.color, p_dia_corte: corte,
    p_saldo: nuevo && f.tipo === 'virtual' ? Number(f.saldo) || 0 : null, p_billetes: nuevo && f.tipo === 'efectivo' ? limpiaB(f.bill) : null };
  let intereses: Record<string, unknown> | null = null;
  if (f.tipo === 'virtual' && JSON.stringify(f.int) !== f.int0) {
    const t = Number(String(f.int.tasa).replace(',', '.'));
    if (f.int.on && !(t > 0 && t <= 100)) return { ok: false as const, err: 'Escribe la tasa de interés (mayor que 0)' };
    intereses = f.int.on ? { interes_tasa: t, interes_periodo: f.int.per, interes_liquida: f.int.liq, interes_desde: f.int.desde || hoyISO() } : { interes_tasa: null };
  }
  const pago = f.tipo === 'tarjeta' && f.pago !== ((f.id && cuenta(d, f.id)?.dia_pago) || null) ? { dia_pago: f.pago } : null;
  const monedas = d.contarMonedas && f.tipo === 'efectivo' && (JSON.stringify(f.mon) !== f.mon0 || (nuevo && f.mon.on))
    ? { p_guarda: f.mon.on, p_monedas: f.mon.on ? limpiaB(f.mon.cnt) : null } : null;
  return { ok: true as const, cuentaP, intereses, pago, monedas };
}
export const avisoPapeleraCuenta = (k: Cuenta) =>
  `Deja de salir para anotar y no se muestra su ${k.tipo === 'tarjeta' ? 'deuda' : 'saldo'}, pero sus movimientos quedan igual (y los puedes buscar). La recuperas cuando quieras.`;
/** "Día 1 (el primero del mes)" … "Último día del mes" (opcionesDia) */
export const DIAS_PAGO: [number, string][] = [[1, 'Día 1 (el primero del mes)'], ...Array.from({ length: 29 }, (_, i): [number, string] => [i + 2, `Día ${i + 2}`]), [31, 'Último día del mes']];

/* ---------------- la billetera (lo que se ve al tocar una cuenta) ---------------- */
export function billetera(d: Datos, c: string) {
  const k = cuenta(d, c), caja = k?.tipo === 'efectivo';
  const L = bolsDe(d, c), total = k?.saldo || 0, sd = sinDividir(d, c);
  const pcent = (v: number) => (total > 0 ? Math.max(0, Math.min(100, Math.round((v / total) * 100))) : 0);
  const B = d.billeteras[c] || {}, gm = guardaMon(d, c), M = gm ? d.monederos[c] || {} : {}, tot = sumaB(B) + sumaB(M);
  const dif = Math.round(total - tot);
  return {
    nombre: k?.nombre || '', total, caja: !!caja, sub: caja ? 'En efectivo · bolsillos y billetes' : 'Cuánto es de cada cosa',
    bolsillos: L.map((b) => ({ ...b, pct: pcent(b.saldo) })), sinDividir: sd,
    avisoBols: sd < 0 ? `Los bolsillos suman ${money(-sd)} más de lo que hay en ${k?.nombre}. Saca plata de alguno.` : null,
    vacioBols: `Divide la plata de ${k?.nombre || ''} en bolsillos (mercado, casa, ahorro…). El saldo de arriba no cambia: aquí solo ves cuánto es de cada cosa.`,
    papelera: d.bolsillos.filter((b) => b.cuenta === c && b.borrada),
    gm, billetes: B, monedas: M, totalB: tot,
    titB: gm ? 'Billetes y monedas que tengo' : 'Billetes que tengo · no guardo monedas',
    labTot: gm ? `Total (billetes ${money(sumaB(B))} + monedas ${money(sumaB(M))})` : 'Total en billetes',
    aviso: !caja || dif === 0 ? null : `Hay ${money(Math.abs(dif))} ${dif > 0 ? `de efectivo sin repartir en billetes${gm ? ' y monedas' : ''}` : `de más en los billetes${gm ? ' y monedas' : ''}`}. Pasa cuando se anota plata en efectivo sin decir con qué billetes fue. Cuando quieras lo cuadras en Más › Cuadrar saldos.`,
  };
}

/* ---------------- bolsillos ---------------- */
export const opsBol = (d: Datos, c: string): [string, string][] => [['', 'Sin dividir'], ...bolsDe(d, c).map((b): [string, string] => [b.id, `${b.icono} ${b.nombre}`])];
/** el primer emoji de lo escrito (primerEmoji) */
export const primerEmoji = (s: string) => {
  s = (s || '').trim(); if (!s) return '';
  try { const it = new Intl.Segmenter('es', { granularity: 'grapheme' }).segment(s)[Symbol.iterator]().next(); return it.value ? it.value.segment : s; }
  catch { return [...s].slice(0, 2).join(''); }
};
export function planBolsillo(d: Datos, b: { id: string | null; cuenta: string; nombre: string; icono: string; monto: string }) {
  const nombre = b.nombre.trim(), icono = primerEmoji(b.icono) || '👛';
  const monto = b.id ? 0 : Number(b.monto) || 0;
  if (!nombre) return { ok: false as const, err: 'Ponle un nombre' };
  if (monto < 0) return { ok: false as const, err: 'El monto no puede ser negativo' };
  if (monto > 0 && monto > sinDividir(d, b.cuenta) + 0.5) return { ok: false as const, err: `Sin dividir solo hay ${money(sinDividir(d, b.cuenta))}` };
  return { ok: true as const, params: { p_id: b.id, p_cuenta: b.cuenta, p_nombre: nombre, p_icono: icono, p_monto: monto || null } };
}
export function planPasar(d: Datos, p: { c: string; desde: string; hacia: string; monto: string }) {
  const monto = Number(p.monto) || 0, disp = dispBol(d, p.c, p.desde);
  const nom = (id: string) => { const b = d.bolsillos.find((x) => x.id === id); return b ? `${b.icono} ${b.nombre}` : 'Sin dividir'; };
  if (monto <= 0) return { ok: false as const, err: 'Escribe cuánto vas a pasar' };
  if (p.desde === p.hacia) return { ok: false as const, err: 'Escoge a dónde va' };
  if (monto > disp + 0.5) return { ok: false as const, err: `No alcanza: ${nom(p.desde)} tiene ${money(disp)}` };
  return { ok: true as const, params: { p_cuenta: p.c, p_desde: p.desde || null, p_hacia: p.hacia || null, p_monto: monto, p_nota: null } };
}

/* ---------------- cuadrar saldos ---------------- */
/** con qué arranca cada cuenta en efectivo al cuadrar: los billetes y monedas que tiene hoy */
export function cuadrarInicial(d: Datos) {
  const ajb: Record<string, Conteo> = {}, ajm: Record<string, Conteo> = {}, saldos: Record<string, string> = {};
  plataAct(d).forEach((k) => {
    if (k.tipo === 'efectivo') {
      ajb[k.id] = {}; Object.entries(d.billeteras[k.id] || {}).forEach(([den, n]) => { if (n > 0) ajb[k.id][Number(den)] = n; });
      ajm[k.id] = {}; Object.entries(d.monederos[k.id] || {}).forEach(([den, n]) => { if (n > 0) ajm[k.id][Number(den)] = n; });
    } else saldos[k.id] = String(Math.round(k.saldo * 100) / 100);
  });
  return { ajb, ajm, saldos };
}
/** lo que se guarda al tocar Cuadrar (btn-ajustes): el saldo de arranque que hace que hoy se vea lo que hay de verdad */
export function planCuadrar(d: Datos, ajb: Record<string, Conteo>, ajm: Record<string, Conteo>, saldos: Record<string, string>, ahora = new Date().toISOString()) {
  const billetes: { cuenta: string; denominacion: number; cantidad: number; actualizado_en: string }[] = [];
  const monedas: typeof billetes = [];
  const iniciales: { cuenta: string; monto: number }[] = [];
  plataAct(d).forEach((k) => {
    if (k.tipo === 'efectivo') {
      const b = ajb[k.id] || {};
      DEN.forEach((den) => billetes.push({ cuenta: k.id, denominacion: den, cantidad: b[den] || 0, actualizado_en: ahora }));
      const gm = guardaMon(d, k.id), m = ajm[k.id] || {};
      if (gm) MON.forEach((den) => monedas.push({ cuenta: k.id, denominacion: den, cantidad: m[den] || 0, actualizado_en: ahora }));
      iniciales.push({ cuenta: k.id, monto: sumaB(b) + (gm ? sumaB(m) : 0) - sumaCuenta(d, k.id) });
    } else {
      const v = saldos[k.id];
      if (v == null || String(v).trim() === '') return;                 // vacío = no se toca
      iniciales.push({ cuenta: k.id, monto: Number(v) - sumaCuenta(d, k.id) });
    }
  });
  return { billetes, monedas, iniciales };
}
export function textoMonedas(d: Datos) {
  const ef = plataAct(d).filter((k) => k.tipo === 'efectivo'), con = ef.filter((k) => k.guarda_monedas);
  return d.contarMonedas
    ? `Las cuentas en efectivo${con.length < ef.length ? ` que guardan monedas (${con.length} de ${ef.length})` : ''} llevan sus monedas como los billetes: las que te devuelven entran y con las que pagas salen. Cuéntalas en Más › Cuadrar saldos o al editar la cuenta (ahí también apagas una sola).`
    : 'Hoy las monedas no se guardan: lo que te devuelven en monedas se pierde y tu efectivo es solo billetes. Actívalo si guardas las monedas y quieres pagar con ellas.';
}
