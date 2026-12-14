/// <reference types="jest" />
/// <reference types="node" />
/**
 * La lógica de pesos de la app móvil debe dar EXACTAMENTE lo mismo que la web.
 * Esta prueba saca las funciones originales de ../index.html y compara con src/core/pesos.ts.
 */
import fs from 'fs';
import path from 'path';
import * as movil from '../src/core/pesos';

const html = fs.readFileSync(path.join(__dirname, '..', '..', 'index.html'), 'utf8');

function entre(desde: string, hasta: string): string {
  const i = html.indexOf(desde);
  const j = html.indexOf(hasta, i);
  if (i < 0 || j < 0) throw new Error(`No encontré ${desde} en index.html`);
  return html.slice(i, j);
}

// Las funciones de la web, tal cual están en index.html
const codigo = [
  entre('const money=', '/* $1,2M'),
  entre('const pesoMiles=', '/* un número'),
  entre('function pesoTexto(', 'function pesoCampo('),
  entre('const moneyK=', 'const mesNombre='),
].join('\n');
const web = new Function(`${codigo}; return { money, pesoMiles, pesoTexto, pesoLimpio, moneyK };`)();

const numeros = [
  0, 1, 5, 12, 999, 0.125, 1.005, 10.075, 123456.785, 0.015, 1000, 3000, 12345, 1019916.64, 56503.51, -2400, -0.001, 0.004, 0.005,
  299900, 1325000, 1e6, 1234567.891, 9999999.995, 12500000, -1500000, 850, 849.5, 2.5,
];
const textos = ['', '3000', '3.000', '1.019.916,64', '1019916,6', '-2.400', '00012', ',5', '12,345', 'abc', '1.2.3,4,5'];

describe('pesos: mismo resultado en la app y en la web', () => {
  test.each(numeros)('money(%p)', (n) => expect(movil.money(n)).toBe(web.money(n)));
  test.each(numeros)('moneyK(%p)', (n) => expect(movil.moneyK(n)).toBe(web.moneyK(n)));
  test.each(numeros)('pesoTexto(%p)', (n) => {
    expect(movil.pesoTexto(n, true)).toBe(web.pesoTexto(n, true));
    expect(movil.pesoTexto(n, false)).toBe(web.pesoTexto(n, false));
  });
  test.each(textos)('pesoLimpio(%p)', (t) => {
    expect(movil.pesoLimpio(t, true)).toEqual(web.pesoLimpio(t, true));
    expect(movil.pesoLimpio(t, false)).toEqual(web.pesoLimpio(t, false));
  });
  test('ejemplos de Juanma', () => {
    expect(movil.money(1019916.64)).toBe('$1.019.916,64');
    expect(movil.money(56503.51)).toBe('$56.503,51');
    expect(movil.money(3000)).toBe('$3.000');
  });
});

/* el botón ",00": con los centavos ocultos la app muestra lo mismo que la web (que lo lee de localStorage) */
const webSin = new Function('localStorage', `${codigo}; return { money };`)({ getItem: () => '1' });
describe('pesos: con ",00" apagado (centavos ocultos)', () => {
  beforeAll(() => movil.ponerSinCentavos(true));
  afterAll(() => movil.ponerSinCentavos(false));
  test.each(numeros)('money(%p)', (n) => expect(movil.money(n)).toBe(webSin.money(n)));
  test('solo se ocultan: no se redondea hacia arriba', () => {
    expect(movil.money(1019916.64)).toBe('$1.019.916');
    expect(movil.money(56503.51)).toBe('$56.503');
    expect(movil.money(849.5)).toBe('$849');
    expect(movil.money(-2400.75)).toBe('-$2.400');
    expect(movil.money(3000)).toBe('$3.000');
  });
});
