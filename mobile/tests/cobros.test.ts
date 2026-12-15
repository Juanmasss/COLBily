/// <reference types="jest" />
/// <reference types="node" />
/**
 * Cobros y préstamos: las funciones de la app contra las de la web (sacadas de index.html tal cual).
 */
import fs from 'fs';
import path from 'path';
import * as K from '../src/core/cobros';
import * as P from '../src/core/prestamos';
import { fechaD, iso, MESES_N } from '../src/core/fechas';
import { money } from '../src/core/pesos';
import type { Datos } from '../src/data/tipos';

const html = fs.readFileSync(path.join(__dirname, '..', '..', 'index.html'), 'utf8');
const entre = (a: string, b: string) => { const i = html.indexOf(a), j = html.indexOf(b, i); if (i < 0 || j < 0) throw new Error(a); return html.slice(i, j); };

const C: K.DatosCobros = {
  ok: true, v5: true,
  listas: [{ id: 'L1', nombre: 'Suscripciones', tipo: 'ingreso', categoria: 'Cobro suscripciones', icono: '📺', orden: 1 },
    { id: 'L2', nombre: 'Deudas', tipo: 'gasto', categoria: null, icono: '🧾', orden: 2 }, { id: 'L3', nombre: 'Vieja', tipo: 'ingreso', categoria: null, icono: '💰', orden: 3, borrada_en: '2026-01-01' }],
  grupos: [{ id: 'G1', lista_id: 'L1', nombre: 'Día 5', dia: 5, orden: 1 }, { id: 'G2', lista_id: 'L1', nombre: 'Sin día', dia: null, orden: 2 }],
  personas: [
    { id: 'a', nombre: 'Monki', lista_id: 'L1', grupo_id: 'G1', dia_cobro: 5, orden: 1, desde_mes: '2026-01-01' },
    { id: 'b', nombre: 'Hermano', lista_id: 'L1', grupo_id: 'G2', dia_cobro: 31, orden: 2, desde_mes: '2026-03-01', baja_mes: '2027-01-01' },
    { id: 'c', nombre: 'Isaac', lista_id: 'L1', grupo_id: null, dia_cobro: 10, orden: 3, desde_mes: '2026-12-01', auto_cuenta: 'banco', auto_hora: '09:30:00', auto_desde: '2026-12-01' },
    { id: 'd', nombre: 'Moto', lista_id: 'L2', grupo_id: null, dia_cobro: 15, orden: 1, desde_mes: '2026-06-01' },
  ],
  servicios: [{ persona_id: 'a', servicio: 'Spotify', monto: 8500, desde_mes: '2026-01-01' }, { persona_id: 'a', servicio: 'Netflix', monto: 9000, desde_mes: '2026-11-01' },
    { persona_id: 'b', servicio: 'Spotify', monto: 8500, desde_mes: '2026-03-01', hasta_mes: '2026-12-01' }, { persona_id: 'c', servicio: 'YouTube', monto: 6000, desde_mes: '2026-12-01' },
    { persona_id: 'd', servicio: 'Cuota', monto: 450000, desde_mes: '2026-06-01' }],
  pagos: [{ id: 'p1', persona_id: 'a', mes: '2026-12-01', monto: 17500, movimiento_id: 'm1' }, { id: 'p2', persona_id: 'a', mes: '2027-01-01', monto: 17500, movimiento_id: 'm1' },
    { id: 'p3', persona_id: 'b', mes: '2026-12-01', monto: 8500, movimiento_id: null }, { id: 'p4', persona_id: 'd', mes: '2026-11-01', monto: 450000, movimiento_id: 'm2' }],
};
const D = { cuentas: [{ id: 'banco', nombre: 'Bancolombia', tipo: 'virtual', borrada: false }, { id: 'efe', nombre: 'Efectivo', tipo: 'efectivo', borrada: false }, { id: 'tc', nombre: 'TC', tipo: 'tarjeta', borrada: false }],
  categorias: [], bolsillos: [] } as unknown as Datos;

const web = new Function('SERVICIOS', 'PAGOS', 'LISTAS', 'GRUPOS', 'PERSONAS', 'fechaD', 'iso', 'MESES_N', 'cta', 'ctaNom', `
  ${entre('const LISTA_SUBS=', 'function pintarTabsCobros')}
  ${entre('const diasMes=', 'function opcionesDia')}
  const horaTxt=${entre('const horaTxt=', 'const SEMANA=').replace(/^const horaTxt=/, '')}
  ${entre('const autoDe=', 'function pintarAutoPersona')}
  return { svcEn, precioEn, pagoDe, activaEn, personasEn, listasAct, gruposDe, grupoDe, catDe, pagosDelMov, mesSig, listaMeses, textosLista, autoDe, autoTxt, horaTxt, diaEn };`)(
  C.servicios, C.pagos, C.listas, C.grupos, C.personas, fechaD, iso, MESES_N, (id: string) => (D.cuentas as { id: string }[]).find((k) => k.id === id),
  (id: string) => (D.cuentas as { id: string; nombre: string }[]).find((k) => k.id === id)?.nombre ?? id);

const MESES = ['2026-02-01', '2026-03-01', '2026-10-01', '2026-11-01', '2026-12-01', '2027-01-01', '2027-02-01'];
test('cobros: precios, pagos, quién está cada mes, grupos y categorías, igual que la web', () => {
  for (const mk of MESES) {
    for (const p of C.personas) {
      expect(K.svcEn(C, p.id, mk)).toEqual(web.svcEn(p.id, mk));
      expect(K.precioEn(C, p.id, mk)).toBe(web.precioEn(p.id, mk));
      expect(K.pagoDe(C, p.id, mk)).toEqual(web.pagoDe(p.id, mk));
      expect(K.activaEn(p, mk)).toBe(web.activaEn(p, mk));
    }
    for (const l of [null, 'L1', 'L2']) expect(K.personasEn(C, mk, l).map((p) => p.id)).toEqual(web.personasEn(mk, l).map((p: { id: string }) => p.id));
    expect(K.mesSig(mk, 3)).toBe(web.mesSig(mk, 3));
  }
  expect(K.listasAct(C).map((l) => l.id)).toEqual(web.listasAct().map((l: { id: string }) => l.id));
  for (const p of C.personas) {
    expect(K.grupoDe(C, p)).toEqual(web.grupoDe(p));
    expect(K.catDe(C, p)).toBe(web.catDe(p));
    expect(K.autoDe(D, p)).toBe(web.autoDe(p));
    if (K.autoDe(D, p)) expect(K.autoTxt(D, C, p, '2027-02-01')).toBe(web.autoTxt(p, '2027-02-01'));
  }
  expect(K.gruposDe(C, 'L1').map((g) => g.id)).toEqual(web.gruposDe('L1').map((g: { id: string }) => g.id));
  expect(K.pagosDelMov(C, 'm1')).toEqual(web.pagosDelMov('m1'));
  for (const l of C.listas) expect(K.textosLista(l)).toEqual(web.textosLista(l));
  for (const h of ['00:00', '08:05', '12:00', '13:30', '23:59']) expect(K.horaTxt(h)).toBe(web.horaTxt(h));
  for (const [y, m, dd] of [[2026, 1, 31], [2028, 1, 30], [2026, 3, 31], [2026, 11, 0]]) expect(K.diaEn(y, m, dd).getTime()).toBe(web.diaEn(y, m, dd).getTime());
});

test('cobros: la página del mes (filas, progreso, grupos vacíos)', () => {
  const v = K.vistaCobros(D, C, C.listas[0], '2026-12-01');
  expect(v.secciones.map((s) => [s.titulo, s.filas.map((f) => [f.p.nombre, f.pagado, f.solo, f.monto, f.sub])])).toEqual([
    ['Día 5', [['Monki', true, false, 17500, 'Spotify + Netflix · 2 meses juntos']]],
    ['Sin día', [['Hermano', true, true, 8500, 'sin servicios · se va en enero']]],
    ['Sin grupo', [['Isaac', false, false, 6000, 'YouTube']]],
  ]);
  expect(v.secciones[2].filas[0].auto).toBe('⚡ se marca solo el 10 a las 9:30 a. m. en Bancolombia');
  expect([v.prog, v.progMonto]).toEqual(['2/3', '$26.000 de $32.000']);
  expect(K.resumenCobros(C, new Date(2026, 11, 14))).toBe('📺 2/3 · 🧾 0/1 este mes');
  expect(K.mesesMulti(C, 'a', '2026-12-01', 3)).toEqual(['2027-02-01']);
  expect(K.avisoQuitar(C, C.personas[0], '2026-12-01').aviso).toBe('Este pago cubrió 2 meses (diciembre y enero 2027) en un solo movimiento. ¿Quitar el pago de todos esos meses? También se borra el movimiento de ingreso.');
  expect(K.bajaDe(C, C.personas[0], new Date(2026, 11, 14)).baja).toBe('2027-02-01');
});

test('marcar pagado: el movimiento y los meses (guardarCobro)', () => {
  const p = C.personas[3];
  const f = K.abrirCobro(D, C, p, ['2026-12-01'], new Date(2026, 10, 3));
  expect(f).toMatchObject({ fecha: '2026-12-15', cuenta: 'banco', tc: 'tc', kind: 'cta' });   // un mes que no es este: el día de cobro
  const plan = K.planCobro(D, C, p, ['2026-12-01', '2027-01-01'], { ...f, kind: 'tc' });
  expect(plan).toMatchObject({ ok: true, cuenta: 'tc', total: 900000,
    fila: { cuenta: 'tc', tipo: 'gasto', monto: 900000, categoria: 'Otro', nota: 'Moto · diciembre y enero 2027', fecha: '2026-12-15' },
    pagos: [{ persona_id: 'd', mes: '2026-12-01', monto: 450000 }, { persona_id: 'd', mes: '2027-01-01', monto: 450000 }] });
});

/* ---------------- préstamos ---------------- */
const PR = [
  { id: 'x1', persona: 'Hannah', monto: 30000, fecha: '2026-11-03', cuotas: null, cuota_valor: null, tasa_mensual: null, perdonado: 0, cuenta: 'banco', nota: null },
  { id: 'x2', persona: ' hannah ', monto: 1000000, fecha: '2026-10-01', cuotas: 12, cuota_valor: 95000, tasa_mensual: 1.9, perdonado: 0, cuenta: 'tc', nota: 'celular' },
  { id: 'x3', persona: 'Mamá', monto: 299999, fecha: '2026-09-10', cuotas: 3, cuota_valor: 100000, tasa_mensual: 0, perdonado: 5000, cuenta: null, nota: null },
  { id: 'x4', persona: 'Depor', monto: 50000, fecha: '2026-08-01', cuotas: null, cuota_valor: null, tasa_mensual: null, perdonado: 0, cuenta: 'efe', nota: '' },
];
const PP = [{ id: 'q1', prestamo_id: 'x2', monto: 190000, cuotas: 2, fecha: '2026-11-20', cuenta: 'banco' }, { id: 'q2', prestamo_id: 'x3', monto: 100000, cuotas: 1, fecha: '2026-10-10', cuenta: null },
  { id: 'q3', prestamo_id: 'x4', monto: 50000, cuotas: null, fecha: '2026-09-01', cuenta: 'efe' }, { id: 'q4', prestamo_id: 'x1', monto: 10000.5, cuotas: null, fecha: '2026-11-10', cuenta: 'banco' }];
const DP = { ...D, prestamos: PR, prestamoPagos: PP, prestamoPersonas: [] } as unknown as Datos;
const webP = new Function('PRESTAMOS', 'PPAGOS', 'PPERS', 'fechaD', 'money', 'ctaNom', `
  ${entre('const pTotal=', 'const persAct=')}
  const clavePer=n=>String(n||'').trim().toLocaleLowerCase('es');
  ${entre('function deudores(){', '/* las categorías de los movimientos')}
  const fCorta=f=>fechaD(f).toLocaleDateString('es-CO',{day:'numeric',month:'short'});
  ${entre('const deudaDe=', 'function abrirPPago')}
  ${entre('function montoCuotas(', 'function ponerMontoPP')}
  return { pTotal, pSaldo, pPagado, pCuotas, pCuotasPagadas, pCuotaValor, deudores, deudaDe, montoCuotas, fCorta };`)(
  PR, PP, [], fechaD, money, (id: string) => id);

test('préstamos: total, saldo, cuotas, quién te debe y cómo se dice la deuda, igual que la web', () => {
  for (const p of PR) {
    expect(P.pTotal(p)).toBe(webP.pTotal(p));
    expect(P.pSaldoD(DP, p)).toBe(webP.pSaldo(p));
    expect(P.pPagado(DP, p)).toBe(webP.pPagado(p));
    expect(P.pCuotas(p)).toBe(webP.pCuotas(p));
    expect(P.pCuotasPagadas(DP, p)).toBe(webP.pCuotasPagadas(p));
    expect(P.pCuotaValor(p)).toBe(webP.pCuotaValor(p));
    expect(P.deudaDe(p)).toBe(webP.deudaDe(p));
    expect(P.deudaDe(p, true)).toBe(webP.deudaDe(p, true));
    expect(P.fCorta(p.fecha)).toBe(webP.fCorta(p.fecha));
    if (P.pCuotas(p)) for (const n of [1, 2, 5, 10, 12]) expect(P.montoCuotas(DP, p, n)).toBe(webP.montoCuotas(p, n));
  }
  expect(P.deudoresD(DP)).toEqual(webP.deudores());
});

test('préstamos: la página y el pago (abono, pago completo con regalo, cuotas)', () => {
  expect(P.porPersona(DP, null).map((g) => [g.nombre, g.saldo, g.deben.length, g.pagados.length])).toEqual([['Hannah', 19999.5 + 950000, 2, 0], ['Mamá', 194999, 1, 0], ['Depor', 0, 0, 1]]);
  const x1 = PR[0];
  let f = P.abrirPago(DP, x1, 'pago', '2026-12-14');
  expect(f.monto).toBe('19999.5');
  f = { ...f, monto: '15000', a: 'banco', falta: 'regalo' };
  expect(P.vistaPago(DP, x1, f).resultado).toBe('✓ Con esto queda pagado (le regalas $4.999,50).');
  expect(P.validarPago(DP, x1, f)).toMatchObject({ ok: true, monto: 15000, perdon: 4999.5, cuenta: 'banco', cuotas: null, masDe: null, titulo: 'Hannah te pagó $15.000' });
  expect(P.movPago(DP, x1, { monto: 15000, perdon: 4999.5, cuotas: null })).toEqual({ abono: false, nota: 'Hannah pagó el préstamo del 3 de nov' });
  const ab = P.validarPago(DP, x1, { ...f, modo: 'abono' });
  expect(ab).toMatchObject({ ok: true, perdon: 0, titulo: 'Hannah te abonó $15.000' });
  expect(P.movPago(DP, x1, { monto: 15000, perdon: 0, cuotas: null })).toEqual({ abono: true, nota: 'Abono de Hannah al préstamo del 3 de nov · quedan $4.999,50' });
  const x2 = PR[1];
  expect(P.vistaPago(DP, x2, P.abrirPago(DP, x2, 'pago', '2026-12-14')).cuotasOps.slice(-2)).toEqual([[10, 'Las 10 (todo)'], [0, 'Otro valor']]);
  expect(P.movPago(DP, x2, { monto: 95000, perdon: 0, cuotas: 1 })).toEqual({ abono: true, nota: 'Abono de hannah al préstamo: celular · cuota 3 de 12 · quedan $855.000' });
  expect(P.validarPago(DP, x1, { ...f, monto: '30000' })).toMatchObject({ masDe: 'Es más de lo que te debe ($19.999,50). ¿Lo anoto igual?' });
  expect(P.detallePrestamo(DP, PR[2]).pagos.map((q) => q.texto)).toEqual(['10 de oct · sin mover plata · 1 cuota · abono · quedaban $199.999']);
});
