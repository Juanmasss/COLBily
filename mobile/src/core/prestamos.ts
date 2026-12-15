import type { Datos, Prestamo, PrestamoPago } from '@/data/tipos';
import { catsAct, ctaNom, esCaja, esTC } from './cuentas';
import { pct } from './cuotas';
import { fechaD } from './fechas';
import { money } from './pesos';

/**
 * Préstamos: lo mismo que la web (index.html: pTotal, pSaldo, deudores, filaPrestamo, pintarPrestamos,
 * pr-ok / guardarPrestamo, abrirPPago / pp-ok / guardarPPago, abrirPDet). tests/prestamos.test.ts lo compara.
 * Borrar un préstamo, un pago o una persona NUNCA borra movimientos.
 */
const r2 = (n: number) => Math.round(n * 100) / 100;
export const pTotal = (p: Prestamo) =>
  Number(p.cuotas) > 1 && p.cuota_valor != null && Number(p.tasa_mensual) > 0 ? r2(Number(p.cuota_valor) * Number(p.cuotas)) : Number(p.monto);
export const pPagos = (d: Datos, p: Prestamo) => d.prestamoPagos.filter((x) => x.prestamo_id === p.id);
export const pPagado = (d: Datos, p: Prestamo) => r2(pPagos(d, p).reduce((a, x) => a + Number(x.monto), 0));
export const pSaldoD = (d: Datos, p: Prestamo) => Math.max(r2(pTotal(p) - pPagado(d, p) - Number(p.perdonado || 0)), 0);
export const pCuotas = (p: Prestamo) => Number(p.cuotas) > 1 && p.cuota_valor != null;
export const pCuotasPagadas = (d: Datos, p: Prestamo) => pPagos(d, p).reduce((a, x) => a + (Number(x.cuotas) || 0), 0);
export const pCuotaValor = (p: Prestamo) => Number(p.cuota_valor) || r2(Number(p.monto) / Math.max(Number(p.cuotas) || 1, 1));
export const clavePer = (n: string | null | undefined) => String(n || '').trim().toLocaleLowerCase('es');
export const persAct = (d: Datos) => (d.prestamoPersonas || []).filter((x) => !x.borrada_en);
const PCOL = ['244,114,182', '96,165,250', '52,211,153', '251,191,36', '167,139,250', '34,211,238', '248,113,113', '163,230,53'];
/** el color de cada persona (colPer): "r,g,b" */
export const colPer = (n: string) => { let h = 0; for (const ch of clavePer(n)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return PCOL[h % PCOL.length]; };
const MES_C = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sept', 'oct', 'nov', 'dic'];
/** "3 de dic" (fCorta de la web) */
export const fCorta = (f: string) => { const x = fechaD(f); return `${x.getDate()} de ${MES_C[x.getMonth()]}`; };

export function deudoresD(d: Datos) {
  const m: Record<string, { nombre: string; saldo: number; n: number }> = {};
  (d.prestamos ?? []).forEach((p) => {
    const sd = pSaldoD(d, p); if (sd <= 0) return;
    const k = clavePer(p.persona);
    (m[k] ??= { nombre: p.persona.trim(), saldo: 0, n: 0 }); m[k].saldo += sd; m[k].n++;
  });
  return Object.values(m).map((x) => ({ ...x, saldo: r2(x.saldo) })).sort((a, b) => b.saldo - a.saldo);
}
/** cada préstamo, en datos (filaPrestamo) */
export function filaPrestamo(d: Datos, p: Prestamo) {
  const sd = pSaldoD(d, p), tot = pTotal(p), pag = pPagado(d, p), ok = sd <= 0, cu = pCuotas(p);
  let s = '';
  if (cu) {
    const n = Number(p.cuotas), v = pCuotasPagadas(d, p);
    s = `${n} cuotas de ${money(pCuotaValor(p))}${Number(p.tasa_mensual) > 0 ? ` (con ${pct(Number(p.tasa_mensual))}% mensual)` : ''} · van ${Math.min(v, n)} de ${n}`;
  } else if (pag > 0 && !ok) s = `te ha abonado ${money(pag)} de ${money(tot)}`;
  const ultimo = pPagos(d, p).slice(-1)[0];
  const info = [fCorta(p.fecha), p.cuenta ? ctaNom(d, p.cuenta) : 'no salió plata', p.nota || ''].filter(Boolean).join(' · ');
  const pagado = ok && ultimo ? `pagado el ${fCorta(ultimo.fecha!)}${Number(p.perdonado) > 0 ? ` · le regalaste ${money(Number(p.perdonado))}` : ''}` : '';
  return { p, ok, total: tot, saldo: sd, info, linea: s, pagado, barra: !ok && pag > 0 ? Math.min(100, Math.round((pag / tot) * 100)) : null };
}
/** la página: por persona, primero las que deben (pintarPrestamos) */
export function porPersona(d: Datos, ver: string | null) {
  const g: Record<string, { k: string; nombre: string; l: Prestamo[] }> = {};
  (d.prestamos ?? []).forEach((p) => { const k = clavePer(p.persona); (g[k] ??= { k, nombre: p.persona.trim(), l: [] }).l.push(p); });
  let G = Object.values(g).map((v) => ({ ...v, saldo: v.l.reduce((a, p) => a + pSaldoD(d, p), 0) }))
    .sort((a, b) => Number(b.saldo > 0) - Number(a.saldo > 0) || b.saldo - a.saldo || a.nombre.localeCompare(b.nombre, 'es'));
  if (ver) G = G.filter((x) => x.k === ver);
  return G.map((x) => ({ ...x, color: colPer(x.nombre), deben: x.l.filter((p) => pSaldoD(d, p) > 0), pagados: x.l.filter((p) => pSaldoD(d, p) <= 0) }));
}
export function resumenPrestamos(d: Datos) {
  const L = deudoresD(d), tot = L.reduce((a, x) => a + x.saldo, 0);
  return { total: tot, personas: L, det: tot > 0 ? `${L.length} ${L.length === 1 ? 'persona' : 'personas'} · ${(d.prestamos ?? []).filter((p) => pSaldoD(d, p) > 0).length} préstamos sin pagar` : 'Nadie te debe nada ✓' };
}

/* ---------------- prestar ---------------- */
/** la categoría de los movimientos (catPrestamo): null si no hay y hay que crearla */
export function catPrestamo(d: Datos, t: 'gasto' | 'ingreso') {
  const l = catsAct(d).filter((c) => c.tipo === t);
  const c = t === 'gasto' ? l.find((x) => /^pr[eé]stamos?$/i.test(x.nombre.trim())) || l.find((x) => /pr[eé]st/i.test(x.nombre) && !/pagan/i.test(x.nombre))
    : l.find((x) => /pr[eé]stamos? que me pagan/i.test(x.nombre)) || l.find((x) => /pr[eé]st/i.test(x.nombre));
  return c ? c.nombre : null;
}
/** las personas para escoger: primero las que deben, luego las demás (abrirPrestamo) */
export const personasSugeridas = (d: Datos) => [...new Set([...deudoresD(d).map((x) => x.nombre), ...persAct(d).map((x) => x.nombre)])];
export type FormPrestamo = { persona: string; monto: string; fecha: string; nota: string; de: string | null };
export function vistaPrestamo(d: Datos, f: FormPrestamo) {
  const tc = !!f.de && esTC(d, f.de);
  return {
    titulo: f.de === 'nada' ? 'Anotar una deuda' : 'Prestar plata', boton: f.de === 'nada' ? 'Anotar deuda' : 'Prestar', tc,
    hint: !f.de ? 'Escoge la cuenta de la que salió.'
      : f.de === 'nada' ? 'Solo queda anotado que te debe: un trabajo, una venta, o un gasto que ya habías anotado. Tu plata no cambia.'
      : tc ? 'Se anota como una compra con la tarjeta.' : esCaja(d, f.de) ? 'Te pregunto con qué billetes.' : '',
    centavos: !!f.de && f.de !== 'nada' && !esCaja(d, f.de),
  };
}
export function validarPrestamo(f: FormPrestamo) {
  const persona = f.persona.trim(), monto = r2(Number(f.monto));
  if (!persona) return { ok: false as const, err: '¿A quién le prestaste?' };
  if (!(monto > 0)) return { ok: false as const, err: 'Escribe cuánto le prestaste' };
  if (!f.fecha) return { ok: false as const, err: 'Escoge la fecha' };
  if (!f.de) return { ok: false as const, err: '¿De dónde salió la plata?' };
  return { ok: true as const, persona, monto, fecha: f.fecha, nota: f.nota.trim(), cuenta: f.de === 'nada' ? null : f.de };
}

/* ---------------- te pagó / abono ---------------- */
/** "el préstamo: para un carro", "la deuda del 3 de dic" (con a: "al préstamo…", "a la deuda…") */
export const deudaDe = (p: Prestamo, a?: boolean) =>
  `${p.cuenta ? (a ? 'al préstamo' : 'el préstamo') : a ? 'a la deuda' : 'la deuda'}${p.nota && p.nota.trim() ? ': ' + p.nota.trim() : ' del ' + fCorta(p.fecha)}`;
/** cuánto es pagar n cuotas (la última es lo que falte) */
export function montoCuotas(d: Datos, p: Prestamo, n: number) {
  const faltan = Number(p.cuotas) - pCuotasPagadas(d, p), sd = pSaldoD(d, p);
  return n >= faltan ? sd : Math.min(r2(pCuotaValor(p) * n), sd);
}
export type FormPago = { modo: 'pago' | 'abono'; cuotas: number; monto: string; fecha: string; a: string | null; falta: 'debe' | 'regalo' };
export function abrirPago(d: Datos, p: Prestamo, modo: 'pago' | 'abono', hoy: string): FormPago {
  const ab = modo === 'abono', cuotas = ab ? 0 : 1;
  const monto = ab ? '' : String(pCuotas(p) && cuotas > 0 ? montoCuotas(d, p, cuotas) : pSaldoD(d, p));
  return { modo, cuotas, monto, fecha: hoy, a: null, falta: 'debe' };
}
export function vistaPago(d: Datos, p: Prestamo, f: FormPago) {
  const sd = pSaldoD(d, p), cu = pCuotas(p), ab = f.modo === 'abono', m = Number(f.monto) || 0;
  const faltan = cu ? Math.max(Number(p.cuotas) - pCuotasPagadas(d, p), 1) : 0;
  const cuOk = cu && f.cuotas > 0, falta = r2(sd - m);
  const regala = falta > 0.004 && f.falta === 'regalo' && !cuOk && !ab;
  return {
    titulo: ab ? `Abono de ${p.persona.trim()}` : `¿${p.persona.trim()} te pagó todo?`,
    labMonto: ab ? '¿Cuánto abonó?' : '¿Cuánto te pagó?',
    sub: `Te debe ${money(sd)}${cu ? ` · van ${pCuotasPagadas(d, p)} de ${p.cuotas} cuotas` : ''} · ${deudaDe(p)}`,
    cuotasOps: cu ? Array.from({ length: faltan }, (_, i) => i + 1).map((n) => [n, n === faltan && n > 1 ? `Las ${n} (todo)` : String(n)] as [number, string]).concat([[0, 'Otro valor']]) : [],
    centavos: (!!f.a && f.a !== 'nada' && !esCaja(d, f.a)) || !f.a,
    conFalta: m > 0 && falta > 0.004 && !cuOk && !ab,
    labFalta: `Faltan ${money(falta)}. ¿Qué pasa con eso?`,
    resultado: !(m > 0) ? '' : falta > 0.004 && !regala ? `🪙 Es un abono: queda debiendo ${money(falta)}. Entra en la categoría Abonos.`
      : `✓ Con esto queda pagado${regala ? ` (le regalas ${money(falta)})` : ''}.`,
  };
}
/** el botón Listo (pp-ok): lo que se guarda, o lo que falta; `masDe` = pide confirmar si es más de lo que debe */
export function validarPago(d: Datos, p: Prestamo, f: FormPago) {
  const monto = r2(Number(f.monto)), sd = pSaldoD(d, p);
  if (!(monto > 0)) return { ok: false as const, err: 'Escribe cuánto te pagó' };
  if (!f.fecha) return { ok: false as const, err: 'Escoge la fecha' };
  if (!f.a) return { ok: false as const, err: '¿A dónde entró la plata? Escoge la cuenta (o "Sin mover plata").' };
  const cuotas = pCuotas(p) ? (f.cuotas > 0 ? f.cuotas : null) : null;
  const perdon = monto < sd - 0.004 && f.falta === 'regalo' && !cuotas && f.modo !== 'abono' ? r2(sd - monto) : 0;
  return { ok: true as const, monto, fecha: f.fecha, cuenta: f.a === 'nada' ? null : f.a, cuotas, perdon,
    masDe: monto > sd + 0.004 ? `Es más de lo que te debe (${money(sd)}). ¿Lo anoto igual?` : null,
    titulo: `${p.persona.trim()} te ${monto < sd - perdon - 0.004 ? 'abonó' : 'pagó'} ${money(monto)}` };
}
/** el movimiento de lo que entró: un abono va a "Abonos"; el que la termina, a "Préstamos que me pagan" */
export function movPago(d: Datos, p: Prestamo, v: { monto: number; perdon: number; cuotas: number | null }) {
  const n = Number(p.cuotas), queda = r2(pSaldoD(d, p) - v.monto - v.perdon), abono = queda > 0.004;
  const cu = v.cuotas ? ` · ${v.cuotas > 1 ? v.cuotas + ' cuotas' : 'cuota'} ${Math.min(pCuotasPagadas(d, p) + v.cuotas, n)} de ${n}` : '';
  const nota = abono ? `Abono de ${p.persona.trim()} ${deudaDe(p, true)}${cu} · quedan ${money(queda)}` : `${p.persona.trim()} pagó ${deudaDe(p)}${cu}`;
  return { abono, nota: nota.slice(0, 200) };
}

/* ---------------- un préstamo: sus pagos ---------------- */
export function detallePrestamo(d: Datos, p: Prestamo) {
  const sd = pSaldoD(d, p), L = pPagos(d, p);
  let qd = pTotal(p);
  const pagos = L.map((x: PrestamoPago) => {
    qd = r2(qd - Number(x.monto));
    return { id: x.id!, monto: Number(x.monto), texto: `${fCorta(x.fecha!)} · ${x.cuenta ? ctaNom(d, x.cuenta) : 'sin mover plata'}${x.cuotas ? ` · ${x.cuotas} cuota${x.cuotas > 1 ? 's' : ''}` : ''} · ${qd > 0.004 ? `abono · quedaban ${money(qd)}` : 'pagó todo'}` };
  });
  return {
    titulo: `${p.persona.trim()} · ${money(pTotal(p))}`,
    sub: `${p.cuenta ? `Le prestaste el ${fCorta(p.fecha)} de ${ctaNom(d, p.cuenta)}` : `Te debe desde el ${fCorta(p.fecha)}`}${p.nota ? ' · ' + p.nota : ''}`,
    saldo: sd,
    cuotas: pCuotas(p) ? `${p.cuotas} de ${money(pCuotaValor(p))}${Number(p.tasa_mensual) > 0 ? ` · ${pct(Number(p.tasa_mensual))}% mensual` : ' · sin intereses'} · van ${Math.min(pCuotasPagadas(d, p), Number(p.cuotas))}` : null,
    regalo: Number(p.perdonado) > 0 ? money(Number(p.perdonado)) : null,
    pagos,
  };
}
