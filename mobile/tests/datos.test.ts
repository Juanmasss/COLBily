/// <reference types="jest" />
/// <reference types="node" />
/** Datos: las cuentas de la app contra las de la web (sacadas de index.html tal cual). */
import fs from 'fs';
import path from 'path';
import * as X from '../src/core/datos';
import { SERIES } from '../src/core/tema';
import type { Datos } from '../src/data/tipos';

const html = fs.readFileSync(path.join(__dirname, '..', '..', 'index.html'), 'utf8');
const entre = (a: string, b: string) => { const i = html.indexOf(a), j = html.indexOf(b, i); if (i < 0 || j < 0) throw new Error(a); return html.slice(i, j); };
const PAL = SERIES.oscuro, GRIS = '#7C7F93';
const CATS = [
  { nombre: 'Comida', tipo: 'gasto', icono: '🍔' }, { nombre: 'Mercado', tipo: 'gasto', icono: '🛒' }, { nombre: 'Salario', tipo: 'ingreso', icono: '💰' },
  { nombre: 'Gasolina', tipo: 'gasto', icono: '⛽' }, { nombre: 'Moto', tipo: 'gasto', icono: '🏍️' }, { nombre: 'Ropa', tipo: 'gasto', icono: '👕' },
  { nombre: 'Salud', tipo: 'gasto', icono: '💊' }, { nombre: 'Casa', tipo: 'gasto', icono: '🏠' }, { nombre: 'Otro', tipo: 'gasto', icono: '•' },
];
const CTAS = [{ id: 'efectivo', nombre: 'Efectivo', tipo: 'efectivo', color: '#34D399', orden: 1 }, { id: 'banco', nombre: 'Bancolombia', tipo: 'virtual', color: '#3987e5', orden: 2 },
  { id: 'tc', nombre: 'TC', tipo: 'tarjeta', orden: 3 }, { id: 'nequi', nombre: 'Nequi', tipo: 'virtual', color: '#3987e5', orden: 4 }];
const d = { categorias: CATS, cuentas: CTAS } as unknown as Datos;
const MESES_N = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const web = new Function('CATS', 'PAL', 'GRIS', 'CTAS', 'MESES_N', `
  const cta=id=>CTAS.find(k=>k.id===id);
  const mesNombre=d=>d.toLocaleDateString('es-CO',{month:'long',year:'numeric'});
  const MES3=MESES_N.map(n=>n.slice(0,3));
  ${entre('function coloresCuentas(', 'const DAT={')}
  ${entre('function colorPref(', '/* ---------- periodo')}
  ${entre('function topMasOtras(', 'function leyenda(')}
  let DAT={};
  ${entre('function serieEvo(', 'function pintarEvo(')}
  return { coloresCuentas, colorPref, coloresPara, topMasOtras, serieEvo:(E,m)=>{ DAT={evo:E,evoModo:m}; return serieEvo(); } };`)(CATS, PAL, GRIS, CTAS, MESES_N);

test('colores por categoría y por cuenta, y "Otras", igual que la web', () => {
  const noms = ['Mercado', 'Comida', 'Moto', 'Desconocida', 'Gasolina', 'Ropa', 'Salud', 'Casa', 'Otro', 'Salario'];
  for (const n of noms) expect(X.colorPref(d, n, PAL.length)).toBe(web.colorPref(n));
  expect(X.coloresPara(d, noms, PAL, GRIS)).toEqual(web.coloresPara(noms));
  expect(X.coloresCuentas(d, ['tc', 'banco', 'nequi', 'efectivo'], PAL, GRIS)).toEqual(web.coloresCuentas(['tc', 'banco', 'nequi', 'efectivo']));
  const L = noms.map((c, i) => ({ categoria: c, total: String(1000 * (10 - i)), veces: String(i + 1) }));
  for (const n of [3, 5, 12]) expect(X.topMasOtras(L, n)).toEqual(web.topMasOtras(L, n));
});

const E: X.Evo = {
  meses: [
    { mes: '2025-11-01', entradas: '100', salidas: '50', neto: '50', gastado_con_tc: '0', pagado_a_la_tc: '0', plata_max: '900', plata_min: '100', plata_fin: '500', dia_del_max: '2025-11-20', efectivo_fin: '1', bancolombia_fin: '2', nequi_fin: '3', deuda_tc_fin: '0', plata_promedio: '300' },
    { mes: '2025-12-01', entradas: '300', salidas: '400', neto: '-100', gastado_con_tc: '20', pagado_a_la_tc: '10', plata_max: '1200', plata_min: '50', plata_fin: '400', dia_del_max: '2025-12-03', efectivo_fin: '4', bancolombia_fin: '5', nequi_fin: '6', deuda_tc_fin: '7', plata_promedio: '300' },
    { mes: '2026-01-01', entradas: '1000', salidas: '200', neto: '800', gastado_con_tc: '0', pagado_a_la_tc: '0', plata_max: '1300', plata_min: '400', plata_fin: '1200', dia_del_max: '2026-01-30', efectivo_fin: '8', bancolombia_fin: '9', nequi_fin: '1', deuda_tc_fin: '0', plata_promedio: '300' },
  ],
  cats: [{ mes: '2025-11-01', categoria: 'Comida', total: '30' }, { mes: '2025-12-01', categoria: 'Moto', total: '300' }, { mes: '2026-01-01', categoria: 'Comida', total: '70' }],
  ctas: [{ mes: '2025-11-01', cuenta: 'banco', saldo_fin: '300' }, { mes: '2026-01-01', cuenta: 'tc', saldo_fin: '-50' }, { mes: '2026-01-01', cuenta: 'banco', saldo_fin: '900' }],
};
test('en el tiempo: mes a mes y por año, igual que la web', () => {
  for (const m of ['mes', 'anio'] as const) {
    const a = X.serieEvo(E, m), w = web.serieEvo(E, m);
    expect(a.map((x) => ({ ...x, largo: x.largo }))).toEqual(w);
  }
  const S = X.serieEvo(E, 'anio');
  expect(S.map((x) => [x.lab, x.entradas, x.plata_max, x.dia_del_max, x.plata_min, x.plata_fin, x.meses])).toEqual([['2025', 400, 1200, '2025-12-03', 50, 400, 2], ['2026', 1000, 1300, '2026-01-30', 400, 1200, 1]]);
  expect(X.notaEvo(S, true)).toBe('La línea es con cuánto cerraste cada año; la franja va del mínimo al máximo que tuviste. Frente a 2025: **+$800**.');
  const M = X.serieEvo(E, 'mes');
  expect(X.cuentasEvo(d, E, M, false, PAL, GRIS).map((s) => [s.nombre, s.datos, s.punteada])).toEqual([['Bancolombia', [300, null, 900], false], ['Deuda TC', [null, null, -50], true]]);
  expect(X.catsEvo(d, E, M, false, PAL, GRIS).map((s) => [s.nombre, s.datos])).toEqual([['Moto', [0, 300, 0]], ['Comida', [30, 0, 70]]]);
  expect(X.tablaEvo(M)!.filas[1].sub).toBe('Máximo **$1.200** el 3 de dic · mínimo **$50** · cerró en **$400** · TC: gasté **$20**, pagué **$10**');
});

test('cifras del periodo, día a día y día de la semana', () => {
  const r = {
    resumen: { gastos: '310000', salidas: '250000', entradas: '1000000', movimientos: '9', n_gastos: '6', n_ingresos: '2', gastado_con_tc: '60000', pagado_a_la_tc: '0' },
    gasto_categorias: [], ingreso_categorias: [], gasto_cuentas: [{ cuenta: 'tc', total: '60000', veces: '1' }],
    por_dia: [{ fecha: '2026-12-03', gastos: '10000' }, { fecha: '2026-12-10', gastos: '300000' }], por_mes: [],
    saldo_diario: [{ fecha: '2026-12-01', plata: '500' }, { fecha: '2026-12-02', plata: '100' }, { fecha: '2026-12-20', plata: '9' }],
    dia_semana: [{ dow: 3, total: '300000', veces: 1 }, { dow: 5, total: '10000', veces: 1 }],
    top_gastos: [{ monto: '300000', nota: null, categoria: 'Moto', fecha: '2026-12-10' }],
  } as unknown as X.DP;
  const P: X.Periodo = { modo: 'mes', y: 2026, m: 11 };
  expect(X.diasPeriodo(P, '2026-12-14')).toBe(14);
  const K = X.kpis(d, r, P, '2026-12-14');
  expect(K.map((k) => [k.k, k.v, k.det])).toEqual([
    ['Entró', '$1.000.000', 'a tus cuentas'], ['Salió', '$250.000', 'gastos + pagos a tarjetas'], ['Neto', '$750.000', 'entró − salió'],
    ['Gastaste', '$310.000', '$22k al día · con TC'], ['Con la tarjeta', '$60.000', 'le pagaste $0'], ['Movimientos', '9', '6 gastos · 2 ingresos'],
    ['El gasto más grande', '$300.000', 'Moto · 10 de dic'],
  ]);
  const f = X.flujoMes(r, P, '2026-12-14');
  expect([f.data.length, f.mx, f.nota]).toEqual([31, 300000, 'Promedio **$22.142,86** al día · el día que más: el **10** con **$300.000**']);
  const s = X.saldo(r, '2026-12-14');
  expect(s.nota).toBe('Plata total en tus cuentas (sin tarjetas) según el historial · máximo **$500** el 1 de dic · mínimo **$100** el 2 de dic · cerró en **$100**');
  expect(X.dow(r).data).toEqual([0, 0, 300000, 0, 10000, 0, 0]);
  expect(X.navP(P, 2025, new Date(2026, 11, 14))).toEqual({ prev: true, next: false });
  expect(X.cambiarModo({ modo: 'anio', y: 2025, m: 3 }, 'mes', new Date(2026, 11, 14))).toEqual({ modo: 'mes', y: 2025, m: 11 });
});
