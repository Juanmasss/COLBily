/// <reference types="jest" />
/// <reference types="node" />
/** Paso 7: Ayuda igual a la web, categorías, emojis y el recorrido. */
import fs from 'fs';
import path from 'path';
import { AYUDA_WEB } from '../src/core/ayuda-datos';
import { AYUDA, arbol, buscarAyuda, marcar } from '../src/core/ayuda';
import * as C from '../src/core/categorias';
import { PASOS, txtDe, type Ctx } from '../src/core/tutorial';
import type { Datos } from '../src/data/tipos';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { ayudaDeLaWeb } = require('../scripts/ayuda-desde-web.js');

const html = fs.readFileSync(path.join(__dirname, '..', '..', 'index.html'), 'utf8');

test('la Ayuda de la app es la misma de la web (si la web cambia, correr scripts/ayuda-desde-web.js)', () => {
  expect(AYUDA_WEB).toEqual(ayudaDeLaWeb(html));
  expect(AYUDA.length).toBe(AYUDA_WEB.length - 2);
  expect(AYUDA.some((a) => a.h.includes('Ajustes › Notificaciones'))).toBe(false);
  const r = buscarAyuda('PAPELERA categoria', 'Todos');
  expect(r.L[0].t).toBe('Papelera de categorías');
  expect(buscarAyuda('billetes', 'Billetes').L.every((a) => a.tema === 'Billetes')).toBe(true);
  expect(buscarAyuda('zzzz', 'Todos')).toMatchObject({ L: [], cuenta: '' });
  expect(marcar('Los Bolsillos y más', ['bolsillos'])).toEqual([['Los ', false], ['Bolsillos', true], [' y más', false]]);
  expect(arbol('<p>Hola <b>tú</b> <span class="ui-c on">Cartera</span></p><ol><li>uno</li></ol>')).toEqual([
    { tag: 'p', cls: '', kids: ['Hola ', { tag: 'b', cls: '', kids: ['tú'] }, ' ', { tag: 'span', cls: 'ui-c on', kids: ['Cartera'] }] },
    { tag: 'ol', cls: '', kids: [{ tag: 'li', cls: '', kids: ['uno'] }] }]);
});

const L: C.CatUso[] = [
  { id: 'a', nombre: 'Mercado', tipo: 'gasto', icono: '🛒', orden: 1, usos: 5, borrada: false },
  { id: 'b', nombre: 'Comida', tipo: 'gasto', icono: '🍽️', orden: 2, usos: 0, borrada: false },
  { id: 'c', nombre: 'Ajuste de cuadre', tipo: 'gasto', icono: '⚖️', orden: 3, usos: 2, borrada: false },
  { id: 'd', nombre: 'Salario', tipo: 'ingreso', icono: '💰', orden: 1, usos: 1, borrada: false },
  { id: 'e', nombre: 'Viejo', tipo: 'gasto', icono: '🗑', orden: 9, usos: 3, borrada: true },
  { id: 'f', nombre: 'Cobro suscripciones', tipo: 'ingreso', icono: '📺', orden: 2, usos: 0, borrada: false },
];
test('categorías: lista, subir y bajar, formulario, renombrar y papelera (como la web)', () => {
  expect(C.listaTipo(L, 'gasto').map((c) => c.id)).toEqual(['a', 'b']);
  expect(C.mover(L, 'gasto', 'b', -1)).toEqual(['b', 'a']);
  expect(C.mover(L, 'gasto', 'a', -1)).toBeNull();
  expect(C.usosTxt(1)).toBe('1 movimiento');
  const nueva = C.abrirCat(L, null, 'gasto');
  expect(C.vistaCat(L, nueva)).toMatchObject({ titulo: 'Nueva categoría', fijo: false, papelera: [L[4]], puedeBorrar: false });
  const m = C.abrirCat(L, 'a', 'gasto');
  expect(C.vistaCat(L, m)).toMatchObject({ sub: 'Tiene 5 movimientos', fijo: true, hint: 'El tipo no se puede cambiar porque ya tiene movimientos.', puedeBorrar: true });
  expect(C.validarCat({ ...m, nombre: ' Súper ' })).toEqual({ ok: true, nombre: 'Súper', icono: '🛒', confirmar: 'Los 5 movimientos de "Mercado" pasan a llamarse "Súper". ¿Sigo?' });
  expect(C.validarCat({ ...m, nombre: ' ' })).toEqual({ ok: false, err: 'Ponle un nombre' });
  const p = C.abrirCat(L, 'f', 'ingreso');
  expect(C.vistaCat(L, p)).toMatchObject({ prot: true, puedeBorrar: false, hint: 'La usa la app por dentro: solo se le puede cambiar el ícono.' });
  expect(C.vistaCat(L, { ...m, icono: '🦄' }).sug[0]).toBe('🦄');
  expect(C.avisoBorrarCat(m)).toBe('Deja de salir para anotar, pero sus 5 movimientos siguen con esa categoría. La recuperas cuando quieras.');
  expect(C.resumenCats([{ tipo: 'gasto', nombre: 'A' }, { tipo: 'gasto', nombre: 'Ajuste de cuadre' }, { tipo: 'ingreso', nombre: 'B' }, { tipo: 'gasto', nombre: 'C', borrada_en: 'x' }]))
    .toBe('1 de gasto · 1 de ingreso · 1 en la papelera');
  expect(C.primerEmoji('🐶perro')).toBe('🐶');
});
test('emojis: los de finanzas, por grupo y buscando en español sin tildes', () => {
  const E = C.leerEmojis(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'assets', 'datos', 'emojis.json'), 'utf8')));
  expect(E.length).toBeGreaterThan(1800);
  expect(C.filtrarEmojis(E, '', -1)).toBe(C.EMO_FAV);
  expect(C.filtrarEmojis(E, 'PERRO', -1)).toContain('🐶');
  expect(C.filtrarEmojis(E, 'cafe', -1).length).toBeGreaterThan(0);
  expect(C.filtrarEmojis(E, '', 8).length).toBeGreaterThan(200);     // banderas
});
test('el recorrido: los mismos 15 pasos de la web y avanzan con lo que haces', () => {
  const web = html.slice(html.indexOf('const PASOS=['), html.indexOf('const T={pasos:PASOS'));
  expect(PASOS.map((p) => p.id)).toEqual([...web.matchAll(/\{id:'([a-z]+)',tit:/g)].map((m) => m[1]));
  expect(PASOS.map((p) => p.tit)).toEqual([...web.matchAll(/\{id:'[a-z]+',tit:'([^']+)'/g)].map((m) => m[1]));
  const d = { cuentas: [{ id: 'x', tipo: 'virtual', borrada: false }], bolsillos: [], categorias: [], apariencia: { usuario_nombre: 'Juanma' }, info: { movimientos: 0, primer: null } } as unknown as Datos;
  const c = (ruta: string, x: Partial<Ctx> = {}): Ctx => ({ d, ruta, ult: null, eventos: new Set(), ...x });
  expect(PASOS[0].sub[0].listo!(c('/cuentas'))).toBe(true);
  expect(PASOS[0].hecho!(c('/'), 0)).toBe(true);
  expect(PASOS[3].hecho!(c('/anotar', { ult: 'almuerzo', eventos: new Set(['movimiento']) }), 0)).toBe(true);
  expect(PASOS[3].hecho!(c('/anotar'), 0)).toBe(false);
  expect(txtDe(PASOS[5].sub[0], c('/movimientos', { ult: 'almuerzo' }))).toContain('**almuerzo**');
  expect(PASOS[5].sub[0].listo!(c('/movimientos', { eventos: new Set(['buscar']) }))).toBe(true);
  expect(txtDe(PASOS[14].sub[0], c('/'))).toMatch(/^Tus cuentas están al día, Juanma\./);
});
