/// <reference types="jest" />
/// <reference types="node" />
/** Excel: cómo va cada movimiento en el archivo y el nombre del archivo, contra la web. */
import fs from 'fs';
import path from 'path';
import * as X from '../src/core/descarga';
import { filtroVacio, paramsDe, type Filtro } from '../src/core/buscar';
import { iniMes, finMes, MESES_N } from '../src/core/fechas';
import type { Datos } from '../src/data/tipos';
import type { Mov } from '../src/core/movs';

const html = fs.readFileSync(path.join(__dirname, '..', '..', 'index.html'), 'utf8');
const entre = (a: string, b: string) => { const i = html.indexOf(a), j = html.indexOf(b, i); if (i < 0 || j < 0) throw new Error(a); return html.slice(i, j); };
const CTAS = [{ id: 'efe', nombre: 'Efectivo' }, { id: 'ban', nombre: 'Bancolombia' }, { id: 'tc', nombre: 'TC' }];
const BOLS = [{ id: 'b1', nombre: 'Moto' }, { id: 'b2', nombre: 'Ahorro' }];
const d = { cuentas: CTAS, bolsillos: BOLS, info: { movimientos: 31, primer: '2026-11-20' } } as unknown as Datos;
const toSet = (F: Filtro) => ({ ...F, tipos: new Set(F.tipos), cuentas: new Set(F.cuentas), origen: new Set(F.origen) });
const web = (det: boolean) => new Function('CTAS', 'BOLS', 'MESES_N', 'det', 'iniMes', 'finMes', `
  const ctaNom=id=>(CTAS.find(k=>k.id===id)||{}).nombre||id, bol=id=>BOLS.find(b=>b.id===id);
  const partesDe=x=>((x&&(x.partes||x.movimiento_partes))||[]).slice().sort((a,b)=>(a.orden??0)-(b.orden??0));
  const XL={det}; let XF={};
  ${entre('function paramsDe(S){', 'function paramsBusqueda')}
  ${entre('function planoExcel(x){', 'function nombreExcel(')}
  ${entre('function nombreExcel(todos){', 'const pesoTxt=')}
  return { planoExcel:(x,G)=>{ XL.grupos=G; return planoExcel(x); }, nombreExcel:(F,t)=>{ XF=F; return nombreExcel(t); } };`)(CTAS, BOLS, MESES_N, det, iniMes, finMes);

const M: Mov[] = [
  { id: 'a', fecha: '2026-12-01', tipo: 'gasto', monto: '50000', cuenta: 'efe', categoria: 'Comida', nota: 'almuerzo', historico: false, created_at: 'x',
    partes: [{ categoria: 'Comida', monto: 30000, nota: 'yo', orden: 1 }, { categoria: 'Salidas', monto: 15000, nota: null, orden: 2 }] },
  { id: 'b', fecha: '2026-12-02', tipo: 'traslado', monto: '20000', cuenta: 'ban', cuenta_origen: 'efe', bolsillo: 'b2', bolsillo_origen: 'b1', categoria: null, nota: null, created_at: 'y' },
  { id: 'c', fecha: '2026-12-03', tipo: 'pago_tc', monto: '10000', cuenta: 'tc', cuenta_origen: null, categoria: null, nota: null, created_at: 'z' },
  { id: 'd1', fecha: '2026-12-04', tipo: 'gasto', monto: '7000', cuenta: 'efe', categoria: 'Ajuste de cuadre', nota: 'x', pago_grupo: 'g', created_at: 'w' },
  { id: 'd2', fecha: '2026-12-04', tipo: 'gasto', monto: '3000', cuenta: 'ban', categoria: 'Ajuste de cuadre', nota: 'x', pago_grupo: 'g', created_at: 'w', cuotas: 3 },
] as unknown as Mov[];

test('cada movimiento como va en el Excel (con y sin detalles), igual que la web', () => {
  for (const det of [true, false]) {
    const w = web(det), G = X.gruposDe(d, M);
    for (const x of M) expect(X.planoExcel(d, x, det, G)).toEqual(w.planoExcel(x, G));
  }
});
test('el nombre del archivo, igual que la web', () => {
  const casos: Partial<Filtro>[] = [{ fmodo: 'mes', mes: 11, anio: 2026 }, { fmodo: 'anio', anio: 2025 }, { fmodo: 'dia', dia: '2026-12-03' }, { fmodo: '' },
    { fmodo: 'rango', desde: '2026-12-10', hasta: '2026-11-01' }, { fmodo: 'rango', desde: '', hasta: '2026-11-01' }];
  for (const det of [true, false]) for (const c of casos) for (const todos of [false, true]) {
    const F = { ...filtroVacio(), ...c } as Filtro;
    expect(X.nombreExcel(F, todos, det)).toBe(web(det).nombreExcel(toSet(F), todos));
  }
  expect(paramsDe({ ...filtroVacio(), fmodo: 'mes', mes: 1, anio: 2026 }).p_hasta).toBe('2026-02-28');
});
test('se desbloquea con 30 movimientos y 14 días', () => {
  expect(X.progresoExcel(d, new Date(2026, 11, 3).getTime())).toEqual({ n: 31, dias: 13, ok: false, pct: 96 });
  expect(X.progresoExcel(d, new Date(2026, 11, 4).getTime()).ok).toBe(true);
  expect(X.pesoX(100, true)).toBe('38 KB');
});
