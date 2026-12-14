/// <reference types="jest" />
/// <reference types="node" />
/**
 * Editar y buscar: las funciones de la app contra las de la web (sacadas de index.html tal cual).
 */
import fs from 'fs';
import path from 'path';
import * as E from '../src/core/editar';
import * as Bq from '../src/core/buscar';
import { iniMes, finMes, fechaD, MESES_N } from '../src/core/fechas';
import type { Mov } from '../src/core/movs';
import type { Datos } from '../src/data/tipos';

const html = fs.readFileSync(path.join(__dirname, '..', '..', 'index.html'), 'utf8');
const entre = (a: string, b: string) => { const i = html.indexOf(a), j = html.indexOf(b, i); if (i < 0 || j < 0) throw new Error(a); return html.slice(i, j); };

const k = (id: string, tipo: 'efectivo' | 'virtual' | 'tarjeta', extra: object = {}) => ({ id, nombre: id[0].toUpperCase() + id.slice(1), tipo, borrada: false, guarda_monedas: false, dia_corte: 15, ...extra });
const D = {
  cuentas: [k('billetera', 'efectivo', { guarda_monedas: true }), k('alcancia', 'efectivo'), k('banco', 'virtual'), k('nequi', 'virtual'), k('tc', 'tarjeta'), k('vieja', 'virtual', { borrada: true })],
  billeteras: { billetera: { 50000: 2, 20000: 1, 2000: 3 }, alcancia: { 10000: 4 } },
  monederos: { billetera: { 500: 4, 1000: 2 } }, contarMonedas: true,
  bolsillos: [{ id: 'b1', cuenta: 'banco', nombre: 'Viaje', icono: '✈️', borrada: false }, { id: 'b2', cuenta: 'banco', nombre: 'Viejo', icono: '📦', borrada: true }],
  categorias: [{ nombre: 'Comida', tipo: 'gasto', icono: '🍽️' }, { nombre: 'Salud', tipo: 'gasto', icono: '💊' }, { nombre: 'Sueldo', tipo: 'ingreso', icono: '💼' },
    { nombre: 'Ajuste de cuadre', tipo: 'gasto', icono: '⚖️' }, { nombre: 'Vieja', tipo: 'gasto', icono: '🗑', borrada_en: '2026-01-01' }],
  anclas: { alcancia: new Date('2026-12-10T00:00:00Z').getTime() },
} as unknown as Datos;
const CTAS = D.cuentas;
const web = new Function('cta', 'billDe', 'monDe', 'guardaMon', 'ANCLAS', `
  const esCaja=id=>(cta(id)||{}).tipo==='efectivo';
  ${entre('const cajaDe=', 'const ED={')}
  return { cajaDe, efectos, mismosEfectos, cuentaEn, baseSin, monBaseSin };`)(
  (id: string) => CTAS.find((c) => c.id === id), (c: string) => D.billeteras[c] || {}, (c: string) => D.monederos[c] || {},
  (c: string) => D.contarMonedas && !!CTAS.find((x) => x.id === c)?.guarda_monedas, { alcancia: new Date(D.anclas.alcancia) });

const mov = (x: Partial<Mov>): Mov => ({ id: 'm', fecha: '2026-12-12', tipo: 'gasto', monto: 30000, cuenta: 'billetera', cuenta_origen: null, categoria: 'Comida', nota: null,
  bolsillo: null, bolsillo_origen: null, created_at: '2026-12-12T15:00:00Z', ...x });
const casos: Mov[] = [
  mov({ billetes: { 50000: -1, 20000: 1 } }),
  mov({ tipo: 'ingreso', billetes: { 20000: 2 }, monedas_det: { 500: 2 } }),
  mov({ tipo: 'traslado', cuenta: 'alcancia', cuenta_origen: 'billetera', billetes: { 50000: -1 } }),
  mov({ tipo: 'traslado', cuenta: 'alcancia', cuenta_origen: 'billetera', billetes: { 10000: -1 }, created_at: '2026-12-01T00:00:00Z' }),
  mov({ tipo: 'traslado', cuenta: 'billetera', cuenta_origen: 'banco', billetes: { 20000: 1 } }),
  mov({ tipo: 'pago_tc', cuenta: 'tc', cuenta_origen: 'billetera', billetes: { 2000: -3 }, monedas_det: { 1000: -2 } }),
  mov({ cuenta: 'banco' }), mov({ cuenta: 'tc' }), mov({ historico: true, billetes: { 50000: -1 } }),
  mov({ tipo: 'traslado', cuenta: 'billetera', cuenta_origen: 'alcancia', billetes: { 10000: -2 } }),
];

describe('billetes al editar: igual que la web', () => {
  test.each(casos.map((c, i) => [i, c]))('caso %i', (_i, x) => {
    expect(E.cajaDe(D, x)).toEqual(web.cajaDe(x));
    expect(E.efectos(D, x)).toEqual(web.efectos(x));
    for (const c of ['billetera', 'alcancia', 'banco']) {
      expect(E.cuentaEn(x, c, D.anclas)).toBe(web.cuentaEn(x, c));
      expect(E.baseSin(D, x, c, D.anclas)).toEqual(web.baseSin(x, c));
      expect(E.monBaseSin(D, x, c, D.anclas)).toEqual(web.monBaseSin(x, c));
    }
    for (const y of casos) expect(E.mismosEfectos(E.efectos(D, x), E.efectos(D, y))).toBe(web.mismosEfectos(web.efectos(x), web.efectos(y)));
  });
});

describe('el formulario de editar', () => {
  test('abre como estaba el movimiento (estadoOriginal y cuotas)', () => {
    const e = E.abrirEdicion(D, mov({ tipo: 'gasto', cuenta: 'tc', cuotas: 12, tasa_mensual: 1.9, cuota_valor: 112600.5 }));
    expect(e).toMatchObject({ tipo: 'gasto', kind: 'tc', tc: 'tc', cta: 'billetera', monto: '30000', cuotas: { n: 12, fuente: 'tasa', tasa: '1,9', valor: '112601' } });
    expect(E.abrirEdicion(D, mov({ tipo: 'traslado', cuenta: 'nequi', cuenta_origen: null, bolsillo: null }))).toMatchObject({ cta: 'otra', destino: 'nequi', kind: 'cta' });
    expect(E.abrirEdicion(D, mov({ tipo: 'pago_tc', cuenta: 'tc', cuenta_origen: 'banco', bolsillo_origen: 'b1' }))).toMatchObject({ cta: 'banco', tc: 'tc', bol: 'b1', kind: 'cta' });
  });
  test('una cuenta o un bolsillo en la papelera se ofrece igual (para no cambiarlo sin querer)', () => {
    const v = E.vistaEdicion(D, E.abrirEdicion(D, mov({ cuenta: 'vieja' })));
    expect(v.ops.map((o) => o[1])).toContain('Vieja 🗑');
    const v2 = E.vistaEdicion(D, E.abrirEdicion(D, mov({ cuenta: 'banco', bolsillo: 'b2', categoria: 'Vieja' })));
    expect(v2.bols).toEqual([['', 'Sin dividir'], ['b1', '✈️ Viaje'], ['b2', '📦 Viejo 🗑']]);
    expect(v2.cats[0]).toEqual({ nombre: 'Vieja', icono: '🗑' });
    expect(v2.e.bol).toBe('b2');
  });
  test('traslado: "Otra cuenta" de origen y el destino no puede ser el mismo', () => {
    const v = E.vistaEdicion(D, E.abrirEdicion(D, mov({ tipo: 'traslado', cuenta: 'nequi', cuenta_origen: 'banco' })));
    expect(v.ops.map((o) => o[0])).toEqual(['billetera', 'alcancia', 'banco', 'nequi', 'otra']);
    expect(v.destinos.map((o) => o[0])).not.toContain('banco');
  });
  test('cambiar el tipo: el traslado pasa la cuenta de destino a ser la cuenta (y volver deja todo como estaba)', () => {
    const x = mov({ tipo: 'traslado', cuenta: 'nequi', cuenta_origen: 'banco', bolsillo: null });
    let e = E.abrirEdicion(D, x);
    e = E.cambiarTipo(D, E.vistaEdicion(D, e).e, 'ingreso');
    expect(e).toMatchObject({ tipo: 'ingreso', cta: 'nequi' });
    expect(E.filaEditada(D, E.vistaEdicion(D, e).e)).toMatchObject({ tipo: 'ingreso', cuenta: 'nequi', cuenta_origen: null, categoria: 'Sueldo', bolsillo_origen: null });
    e = E.cambiarTipo(D, E.vistaEdicion(D, e).e, 'traslado');
    expect(e).toMatchObject({ tipo: 'traslado', cta: 'banco', destino: 'nequi' });
  });
  test('la fila editada (filaEditada) y lo que la valida', () => {
    const x = mov({ cuenta: 'banco', bolsillo: 'b1' });
    let e = E.vistaEdicion(D, { ...E.abrirEdicion(D, x), monto: '45000.5', nota: '  mercado ', kind: 'tc' }).e;
    const n = E.filaEditada(D, e);
    expect(n).toEqual({ fecha: '2026-12-12', tipo: 'gasto', monto: 45000.5, nota: 'mercado', cuenta: 'tc', cuenta_origen: null, categoria: 'Comida',
      bolsillo: null, bolsillo_origen: null, cuotas: 1, cuota_valor: null, tasa_mensual: null });
    e = E.vistaEdicion(D, { ...E.abrirEdicion(D, x), monto: '' }).e;
    expect(E.validarEdicion(D, e, E.filaEditada(D, e))).toBe('Escribe un monto');
    e = E.vistaEdicion(D, { ...E.abrirEdicion(D, x), dividir: [{ k: 1, categoria: 'Comida', monto: '10', nota: '' }, { k: 2, categoria: '', monto: '5', nota: '' }] }).e;
    expect(E.validarEdicion(D, e, E.filaEditada(D, e))).toBe('Escoge la categoría de la parte 2');
    e = E.vistaEdicion(D, { ...E.abrirEdicion(D, x), dividir: [{ k: 1, categoria: 'Comida', monto: '10', nota: '' }, { k: 2, categoria: 'Salud', monto: '25.5', nota: 'x' }] }).e;
    expect(E.filaEditada(D, e)).toMatchObject({ monto: 35.5, categoria: 'Salud' });
  });
  test('si cambia la plata en efectivo pregunta los billetes con la billetera sin este movimiento', () => {
    const x = mov({ billetes: { 50000: -1, 20000: 1 } });
    const e = E.vistaEdicion(D, { ...E.abrirEdicion(D, x), monto: '40000' }).e;
    const { pedido } = E.billetesEdicion(D, x, E.filaEditada(D, e), D.anclas);
    expect(pedido).toMatchObject({ modo: 'gasto', dir: -1, monto: 40000, caja: 'billetera', exacto: false,
      base: { 50000: 3, 20000: 0, 2000: 3 }, titulo: 'Gasto de $40.000', sub: 'Comida · editado' });
    expect(E.avisosEdicion(D, e, D.anclas, null)[0]).toBe('Esto cambia la plata en efectivo (Billetera): al guardar te pregunto con qué billetes fue.');
    /* pasarlo al banco: ya no hay efectivo y los billetes se borran */
    const e2 = E.vistaEdicion(D, { ...E.abrirEdicion(D, x), cta: 'banco' }).e;
    expect(E.billetesEdicion(D, x, E.filaEditada(D, e2), D.anclas)).toMatchObject({ pedido: null, n: { billetes: null, monedas: 0, monedas_det: null } });
    /* lo mismo y nada de efectivo cambió: no pregunta */
    const e3 = E.vistaEdicion(D, { ...E.abrirEdicion(D, x), nota: 'otro' }).e;
    expect(E.billetesEdicion(D, x, E.filaEditada(D, e3), D.anclas).pedido).toBeNull();
  });
});

describe('el buscador: igual que la web', () => {
  const webB = new Function('iniMes', 'finMes', 'fechaD', 'MESES_N', 'ctaNom', 'icoRaw',
    `${entre('function paramsDe(S){', 'function paramsBusqueda')} ${entre('function describirDe(S,vacio){', 'function describirBusqueda')} return { paramsDe, describirDe };`)(
    iniMes, finMes, fechaD, MESES_N, (c: string) => CTAS.find((x) => x.id === c)?.nombre, (n: string) => D.categorias.find((c) => c.nombre === n)?.icono || '•');
  const filtros: Bq.Filtro[] = [
    Bq.filtroVacio(new Date(2026, 11, 14)),
    { ...Bq.filtroVacio(new Date(2026, 11, 14)), texto: ' gasolina  ', fmodo: 'dia', dia: '2026-12-14', tipos: ['gasto', 'pago_tc'] },
    { ...Bq.filtroVacio(new Date(2026, 11, 14)), fmodo: 'mes', mes: 1, anio: 2025, cuentas: ['banco', 'tc'], categoria: 'Comida' },
    { ...Bq.filtroVacio(new Date(2026, 11, 14)), fmodo: 'anio', anio: 2024, origen: ['mios'] },
    { ...Bq.filtroVacio(new Date(2026, 11, 14)), fmodo: 'rango', desde: '2026-12-10', hasta: '2026-09-01' },
    { ...Bq.filtroVacio(new Date(2026, 11, 14)), fmodo: 'rango', desde: '', hasta: '2026-03-05' },
  ];
  test.each(filtros.map((f, i) => [i, f]))('filtro %i', (_i, F) => {
    const S = { ...F, tipos: new Set(F.tipos), cuentas: new Set(F.cuentas), origen: new Set(F.origen) };
    expect(Bq.paramsDe(F)).toEqual(webB.paramsDe(S));
    expect(Bq.describir(D, F)).toBe(webB.describirDe(S));
  });
});
