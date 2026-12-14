/// <reference types="jest" />
/// <reference types="node" />
/**
 * Las paletas y los colores que salen de ellas deben ser EXACTAMENTE los de la web (estilo Original).
 */
import fs from 'fs';
import path from 'path';
import { PALETAS } from '../src/core/paletas';
import { varsDe } from '../src/core/tema';

const html = fs.readFileSync(path.join(__dirname, '..', '..', 'index.html'), 'utf8');
const i = html.indexOf('const PALETAS=[');
const j = html.indexOf('var TV={}', i);
if (i < 0 || j < 0) throw new Error('No encontré PALETAS/temaDe en index.html');
const web = new Function('window', `${html.slice(i, j)}; return { PALETAS, temaDe, ESTILOS };`)({});

test('las 21 paletas son las mismas de la web', () => {
  expect(PALETAS).toEqual(web.PALETAS);
});

test.each(PALETAS.map((p) => [p.id, p] as const))('colores de la paleta %s = web (estilo Original)', (_id, p) => {
  const w = web.temaDe(p, web.ESTILOS[0]).vars;
  const m = varsDe(p);
  for (const k of Object.keys(m)) expect([k, m[k]]).toEqual([k, w[k]]);
});
