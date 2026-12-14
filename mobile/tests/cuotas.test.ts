/// <reference types="jest" />
/// <reference types="node" />
import fs from 'fs';
import path from 'path';
import * as movil from '../src/core/cuotas';

const html = fs.readFileSync(path.join(__dirname, '..', '..', 'index.html'), 'utf8');
const entre = (a: string, b: string) => {
  const i = html.indexOf(a), j = html.indexOf(b, i);
  if (i < 0 || j < 0) throw new Error('No encontré ' + a);
  return html.slice(i, j);
};
const web = new Function(`${entre('function cuotaDe(', '/* el corte en el que cae')}; return { cuotaDe, tasaDe, tasaEA };`)();

const casos: [number, number, number][] = [[1200000, 12, 1.9], [500000, 3, 0], [299900, 6, 2.15], [1000, 2, 0.5], [7000000, 36, 1.75]];
test.each(casos)('cuotaDe(%p, %p, %p) = web', (P, n, t) => expect(movil.cuotaDe(P, n, t)).toBe(web.cuotaDe(P, n, t)));
test.each(casos)('tasaDe con la cuota de (%p, %p, %p) = web', (P, n, t) => {
  const C = Math.round(web.cuotaDe(P, n, t));
  expect(movil.tasaDe(P, n, C)).toBe(web.tasaDe(P, n, C));
});
test('tasaDe sin alcanzar y tasaEA', () => {
  expect(movil.tasaDe(1000000, 10, 50000)).toBe(web.tasaDe(1000000, 10, 50000));
  expect(movil.tasaEA(1.9)).toBe(web.tasaEA(1.9));
});
test('calcularCuotas guarda lo mismo que la web', () => {
  expect(movil.calcularCuotas(1200000, { n: 1, fuente: null, tasa: '', valor: '' })).toMatchObject({ ok: true, fila: { cuotas: 1, cuota_valor: null, tasa_mensual: null } });
  const r = movil.calcularCuotas(1200000, { n: 12, fuente: 'tasa', tasa: '1,9', valor: '' });
  expect(r).toMatchObject({ ok: true, fila: { cuotas: 12, cuota_valor: Math.round(web.cuotaDe(1200000, 12, 1.9) * 100) / 100, tasa_mensual: 1.9 } });
  expect(movil.calcularCuotas(1200000, { n: 12, fuente: null, tasa: '', valor: '' }).ok).toBe(false);
});
