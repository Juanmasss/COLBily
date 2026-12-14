/// <reference types="jest" />
import { armar, datosDivision, variasAplica, type Formulario } from '../src/data/anotar';
import type { Datos } from '../src/data/tipos';

/* Las filas que arma la app = las que arma el clic de "Guardar movimiento" de la web (index.html). */
const k = (id: string, tipo: 'efectivo' | 'virtual' | 'tarjeta') => ({
  id, nombre: id[0].toUpperCase() + id.slice(1), tipo, color: '#000', orden: 1, borrada: false, dia_corte: tipo === 'tarjeta' ? 15 : null,
  saldo: 0, saldo_inicial: 0, corte_anterior: 0, corte_actual: 0, total_pagar: 0, cuotas_futuras: 0,
  corte_desde: null, corte_hasta: null, guarda_monedas: false, interes_tasa: null, dia_pago: null,
});
const D = {
  cuentas: [k('efectivo', 'efectivo'), k('bancolombia', 'virtual'), k('nequi', 'virtual'), k('tc', 'tarjeta')],
  categorias: [], bolsillos: [], billeteras: {}, monederos: {}, contarMonedas: false, prestamos: [], prestamoPagos: [],
  apariencia: { tema: 'principal', app_nombre: 'COLBily', usuario_nombre: '', logo: null, logo_v: null, edicion: 'personal' },
  recordatorios: [], mes: null, version: 5, cargadoEn: 0,
} as unknown as Datos;
const base: Formulario = {
  tipo: 'gasto', kind: 'cta', selCta: 'bancolombia', selTc: 'tc', destino: 'nequi', selBol: '', selBolDest: '',
  categoria: 'Comida', monto: '30000', fecha: '2026-12-14', nota: 'almuerzo', cuotas: { n: 1, fuente: null, tasa: '', valor: '' },
};
const id = () => 'g-1';
const una = (f: Formulario) => { const p = armar(D, f, id); if (!p.ok) throw new Error(p.err); return p; };

test('gasto con cuenta = la fila de la web', () => {
  expect(una(base)).toEqual({ ok: true, partes: null, pedidos: [null],
    filas: [{ cuenta: 'bancolombia', tipo: 'gasto', monto: 30000, fecha: '2026-12-14', categoria: 'Comida', nota: 'almuerzo' }] });
});
test('gasto con tarjeta a 1 cuota', () => {
  expect(una({ ...base, kind: 'tc' }).filas).toEqual([{
    cuenta: 'tc', tipo: 'gasto', monto: 30000, fecha: '2026-12-14', categoria: 'Comida', nota: 'almuerzo', cuotas: 1, cuota_valor: null, tasa_mensual: null }]);
});
test('ingreso con centavos y bolsillo', () => {
  expect(una({ ...base, tipo: 'ingreso', monto: '1019916.64', selBol: 'b1', nota: '' }).filas).toEqual([{
    cuenta: 'bancolombia', tipo: 'ingreso', monto: 1019916.64, fecha: '2026-12-14', categoria: 'Comida', nota: null, bolsillo: 'b1' }]);
});
test('pago de tarjeta y traslado', () => {
  expect(una({ ...base, tipo: 'pago_tc', selBol: 'b1' }).filas).toEqual([{
    cuenta: 'tc', tipo: 'pago_tc', monto: 30000, fecha: '2026-12-14', cuenta_origen: 'bancolombia', nota: 'almuerzo', bolsillo_origen: 'b1' }]);
  expect(una({ ...base, tipo: 'traslado', selBolDest: 'b2' }).filas).toEqual([{
    cuenta: 'nequi', tipo: 'traslado', monto: 30000, fecha: '2026-12-14', cuenta_origen: 'bancolombia', nota: 'almuerzo', bolsillo: 'b2' }]);
});

test('efectivo: pide contar billetes con lo mismo que abrirBilletes de la web', () => {
  expect(una({ ...base, selCta: 'efectivo' }).pedidos).toEqual([{ modo: 'gasto', dir: -1, monto: 30000, caja: 'efectivo', exacto: false, destino: null,
    titulo: 'Gasto de $30.000', sub: 'almuerzo' }]);
  expect(una({ ...base, tipo: 'ingreso', selCta: 'efectivo', nota: '' }).pedidos[0]).toMatchObject({ modo: 'ingreso', dir: 1, titulo: 'Ingreso de $30.000', sub: 'Comida' });
  expect(una({ ...base, tipo: 'pago_tc', selCta: 'efectivo', nota: '' }).pedidos[0]).toMatchObject({ modo: 'sale', dir: -1, caja: 'efectivo',
    titulo: 'Pago de $30.000 a Tc', sub: 'Efectivo' });
  expect(una({ ...base, tipo: 'traslado', destino: 'efectivo', nota: '' }).pedidos[0]).toMatchObject({ modo: 'entra', dir: 1, caja: 'efectivo',
    exacto: false, titulo: 'Traslado de $30.000', sub: 'Bancolombia → Efectivo' });
  expect(una({ ...base, tipo: 'traslado', selCta: 'efectivo', destino: 'nequi' }).pedidos[0]).toMatchObject({ modo: 'sale', dir: -1, caja: 'efectivo', exacto: false });
  expect(una({ ...base, kind: 'tc', selCta: 'efectivo' }).pedidos).toEqual([null]);   // con tarjeta no hay billetes
});
test('de un efectivo a otro: exacto', () => {
  const D2 = { ...D, cuentas: [...D.cuentas, k('alcancia', 'efectivo')] } as unknown as Datos;
  const p = armar(D2, { ...base, tipo: 'traslado', selCta: 'efectivo', destino: 'alcancia' }, id);
  expect(p.ok && p.pedidos[0]).toMatchObject({ modo: 'sale', dir: -1, caja: 'efectivo', exacto: true, destino: 'alcancia' });
});

test('dividido: la categoría es la parte más grande (la primera si empatan) y el monto la suma', () => {
  const partes = [{ categoria: 'Comida', monto: '20000', nota: ' ' }, { categoria: 'Hogar', monto: '35000.5', nota: 'Claro' }, { categoria: 'Ocio', monto: '35000.5', nota: '' }];
  expect(una({ ...base, monto: '999', dividir: partes })).toEqual({ ok: true, pedidos: [null],
    filas: [{ cuenta: 'bancolombia', tipo: 'gasto', monto: 90001, fecha: '2026-12-14', categoria: 'Hogar', nota: 'almuerzo' }],
    partes: [{ categoria: 'Comida', monto: 20000, nota: null }, { categoria: 'Hogar', monto: 35000.5, nota: 'Claro' }, { categoria: 'Ocio', monto: 35000.5, nota: null }] });
  expect(datosDivision([{ categoria: 'A', monto: '1', nota: '' }])).toEqual({ ok: false, err: 'Para dividir hacen falta al menos 2 partes' });
  expect(datosDivision([{ categoria: 'A', monto: '1', nota: '' }, { categoria: '', monto: '1', nota: '' }])).toEqual({ ok: false, err: 'Escoge la categoría de la parte 2' });
  expect(datosDivision([{ categoria: 'A', monto: '', nota: '' }, { categoria: 'B', monto: '1', nota: '' }])).toEqual({ ok: false, err: 'Escribe el monto de la parte 1' });
  // en pago de tarjeta o traslado no se divide
  expect(una({ ...base, tipo: 'traslado', dividir: partes }).partes).toBeNull();
});
test('dividido con tarjeta a cuotas: las cuotas salen de la suma', () => {
  const p = una({ ...base, kind: 'tc', monto: '', cuotas: { n: 2, fuente: 'tasa', tasa: '0', valor: '' },
    dividir: [{ categoria: 'A', monto: '10000', nota: '' }, { categoria: 'B', monto: '30000', nota: '' }] });
  expect(p.filas[0]).toMatchObject({ cuenta: 'tc', monto: 40000, categoria: 'B', cuotas: 2, cuota_valor: 20000, tasa_mensual: 0 });
});

test('varias carteras: una fila por cartera con el mismo pago_grupo; la de arriba pone el resto', () => {
  const p = una({ ...base, selCta: 'efectivo', monto: '50000', varias: [{ cuenta: 'nequi', monto: '12000.5' }, { cuenta: 'bancolombia', monto: '8000' }] });
  expect(p.filas).toEqual([
    { cuenta: 'efectivo', tipo: 'gasto', monto: 29999.5, fecha: '2026-12-14', categoria: 'Comida', nota: 'almuerzo', pago_grupo: 'g-1' },
    { tipo: 'gasto', fecha: '2026-12-14', categoria: 'Comida', nota: 'almuerzo', cuenta: 'nequi', monto: 12000.5, pago_grupo: 'g-1' },
    { tipo: 'gasto', fecha: '2026-12-14', categoria: 'Comida', nota: 'almuerzo', cuenta: 'bancolombia', monto: 8000, pago_grupo: 'g-1' },
  ]);
  // solo la parte en efectivo pide billetes (billetesEnCadena)
  expect(p.pedidos).toEqual([{ modo: 'gasto', dir: -1, monto: 29999.5, caja: 'efectivo', exacto: false, destino: null,
    titulo: 'Pagas $29.999,50 con Efectivo', sub: 'almuerzo · parte 1 de 3 (en total $50.000)' }, null, null]);
  const r = una({ ...base, tipo: 'ingreso', nota: '', varias: [{ cuenta: 'efectivo', monto: '10000' }] });
  expect(r.pedidos[1]).toMatchObject({ modo: 'ingreso', dir: 1, titulo: 'Recibes $10.000 en Efectivo', sub: 'Comida · parte 2 de 2 (en total $30.000)' });
});
test('varias carteras: errores como la web y cuándo aplica', () => {
  expect(armar(D, { ...base, varias: [{ cuenta: 'nequi', monto: '' }] }, id)).toEqual({ ok: false, err: 'Escribe cuánto fue con Nequi' });
  expect(armar(D, { ...base, varias: [{ cuenta: 'nequi', monto: '30000' }] }, id))
    .toEqual({ ok: false, err: 'Con las otras carteras ya suma $30.000: a Bancolombia no le queda nada. Revisa el monto total.' });
  expect(variasAplica(D, { tipo: 'gasto', kind: 'cta', selCta: 'nequi', dividir: null })).toBe(true);
  expect(variasAplica(D, { tipo: 'gasto', kind: 'tc', selCta: 'nequi', dividir: null })).toBe(false);
  expect(variasAplica(D, { tipo: 'traslado', kind: 'cta', selCta: 'nequi', dividir: null })).toBe(false);
  expect(variasAplica(D, { tipo: 'ingreso', kind: 'cta', selCta: 'nequi', dividir: [] })).toBe(false);
});
test('errores como la web', () => {
  expect(armar(D, { ...base, monto: '' }, id)).toEqual({ ok: false, err: 'Escribe un monto' });
  expect(armar(D, { ...base, fecha: '' }, id)).toEqual({ ok: false, err: 'Escribe una fecha' });
  expect(armar(D, { ...base, selCta: null }, id)).toMatchObject({ ok: false });
});
