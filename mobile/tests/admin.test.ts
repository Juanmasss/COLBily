/// <reference types="jest" />
/// <reference types="node" />
import fs from 'fs';
import path from 'path';
import * as A from '../src/core/admin';
import type { Datos } from '../src/data/tipos';

const html = fs.readFileSync(path.join(__dirname, '..', '..', 'index.html'), 'utf8');
const entre = (a: string, b: string) => { const i = html.indexOf(a), j = html.indexOf(b, i); return html.slice(i, j); };
const web = new Function(`${entre('function tasaDia(k){', '/* ---------- monedas')} return { tasaDia };`)();

const k = (id: string, tipo: string, extra: object = {}) => ({ id, nombre: id, tipo, color: '#34D399', borrada: false, saldo: 0, saldo_inicial: 0, guarda_monedas: false, dia_corte: 15, dia_pago: null, ...extra });
const D = {
  cuentas: [k('efe', 'efectivo', { saldo: 72000, saldo_inicial: 50000, guarda_monedas: true }), k('banco', 'virtual', { saldo: 1000000.5, saldo_inicial: 200000, color: '#3B9EFF', interes_tasa: 9.5, interes_periodo: 'anio', interes_liquida: 'mensual', interes_desde: '2026-01-01' }),
    k('tc', 'tarjeta', { dia_corte: 14, dia_pago: 31 }), k('vieja', 'virtual', { borrada: true, color: '#E5257A' })],
  billeteras: { efe: { 50000: 1, 20000: 1 } }, monederos: { efe: { 1000: 2 } }, contarMonedas: true,
  bolsillos: [{ id: 'b1', cuenta: 'banco', nombre: 'Viaje', icono: '✈️', borrada: false, saldo: 300000 }, { id: 'b2', cuenta: 'banco', nombre: 'Casa', icono: '🏠', borrada: false, saldo: 200000 },
    { id: 'b3', cuenta: 'banco', nombre: 'Vieja', icono: '📦', borrada: true, saldo: 0, usos: 3 }],
  version: 5,
} as unknown as Datos;

test('la tasa de un día: igual que la web', () => {
  for (const per of ['dia', 'mes', 'anio', null]) for (const t of [0, 0.005, 1.5, 9.5, 100])
    expect(A.tasaDia(t, per)).toBe(web.tasaDia({ interes_tasa: t, interes_periodo: per }));
});

test('abrir una cuenta: como está ahora (abrirCta)', () => {
  expect(A.abrirCuenta(D, null, 'virtual')).toMatchObject({ id: null, tipo: 'virtual', color: '#E5257A', mon: { on: true, cnt: {} }, int: { on: false, per: 'anio', liq: 'diaria' } });
  expect(A.abrirCuenta(D, 'banco')).toMatchObject({ nombre: 'banco', int: { on: true, tasa: '9.5', per: 'anio', liq: 'mensual', desde: '2026-01-01' } });
  expect(A.abrirCuenta(D, 'tc')).toMatchObject({ tipo: 'tarjeta', corte: '14', pago: 31 });
  expect(A.abrirCuenta(D, 'efe')).toMatchObject({ mon: { on: true, cnt: { 1000: 2 } } });
});

test('guardar una cuenta: lo que se manda y lo que falta', () => {
  const f = A.abrirCuenta(D, null, 'tarjeta');
  expect(A.planCuenta(D, f)).toEqual({ ok: false, err: 'Ponle un nombre' });
  expect(A.planCuenta(D, { ...f, nombre: 'Nu', corte: '30' })).toEqual({ ok: false, err: 'El día de corte va del 1 al 28' });
  expect(A.planCuenta(D, { ...f, nombre: ' Nu ', corte: '5', pago: 20 })).toMatchObject({ ok: true,
    cuentaP: { p_id: null, p_nombre: 'Nu', p_tipo: 'tarjeta', p_dia_corte: 5, p_saldo: null, p_billetes: null }, pago: { dia_pago: 20 }, intereses: null, monedas: null });
  const e = A.abrirCuenta(D, null, 'efectivo');
  expect(A.planCuenta(D, { ...e, nombre: 'Caja', bill: { 50000: 2, 2000: 0 } })).toMatchObject({ ok: true,
    cuentaP: { p_tipo: 'efectivo', p_billetes: { 50000: 2 } }, monedas: { p_guarda: true, p_monedas: {} } });
  const b = A.abrirCuenta(D, 'banco');
  expect(A.planCuenta(D, { ...b, int: { ...b.int, tasa: '0' } })).toEqual({ ok: false, err: 'Escribe la tasa de interés (mayor que 0)' });
  expect(A.planCuenta(D, { ...b, int: { ...b.int, on: false } })).toMatchObject({ ok: true, intereses: { interes_tasa: null } });
  expect(A.planCuenta(D, b)).toMatchObject({ ok: true, intereses: null, cuentaP: { p_saldo: null } });
});

test('la billetera: bolsillos, sin dividir y billetes', () => {
  const w = A.billetera(D, 'banco');
  expect(w.bolsillos.map((x) => [x.nombre, x.pct])).toEqual([['Viaje', 30], ['Casa', 20]]);
  expect(w.sinDividir).toBe(500000.5);
  expect(w.papelera.map((x) => x.id)).toEqual(['b3']);
  const e = A.billetera(D, 'efe');
  expect(e).toMatchObject({ caja: true, gm: true, totalB: 72000, aviso: null, labTot: 'Total (billetes $70.000 + monedas $2.000)' });
});

test('bolsillos y pasar plata: lo que falta (bk-guardar y bp-ok)', () => {
  expect(A.planBolsillo(D, { id: null, cuenta: 'banco', nombre: '', icono: '', monto: '' })).toEqual({ ok: false, err: 'Ponle un nombre' });
  expect(A.planBolsillo(D, { id: null, cuenta: 'banco', nombre: 'Moto', icono: '🏍️ x', monto: '600000' })).toEqual({ ok: false, err: 'Sin dividir solo hay $500.000,50' });
  expect(A.planBolsillo(D, { id: null, cuenta: 'banco', nombre: ' Moto ', icono: '', monto: '100000' })).toEqual({ ok: true,
    params: { p_id: null, p_cuenta: 'banco', p_nombre: 'Moto', p_icono: '👛', p_monto: 100000 } });
  expect(A.planPasar(D, { c: 'banco', desde: 'b1', hacia: 'b2', monto: '300001' })).toEqual({ ok: false, err: 'No alcanza: ✈️ Viaje tiene $300.000' });
  expect(A.planPasar(D, { c: 'banco', desde: '', hacia: 'b1', monto: '10' })).toMatchObject({ ok: true, params: { p_desde: null, p_hacia: 'b1', p_monto: 10 } });
});

test('cuadrar: el saldo de arranque que deja ver hoy lo que hay', () => {
  const ini = A.cuadrarInicial(D);
  expect(ini).toEqual({ ajb: { efe: { 50000: 1, 20000: 1 } }, ajm: { efe: { 1000: 2 } }, saldos: { banco: '1000000.5' } });
  const p = A.planCuadrar(D, { efe: { 50000: 2 } }, { efe: { 500: 1 } }, { banco: '900000' }, 'T');
  expect(p.iniciales).toEqual([{ cuenta: 'efe', monto: 100500 - 22000 }, { cuenta: 'banco', monto: 900000 - 800000.5 }]);
  expect(p.billetes).toHaveLength(6);
  expect(p.monedas.find((x) => x.denominacion === 500)).toEqual({ cuenta: 'efe', denominacion: 500, cantidad: 1, actualizado_en: 'T' });
  expect(A.planCuadrar(D, ini.ajb, ini.ajm, { banco: '' }).iniciales.map((x) => x.cuenta)).toEqual(['efe']);   // vacío = no se toca
});
