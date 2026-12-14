/// <reference types="jest" />
/// <reference types="node" />
/**
 * El contador de billetes y monedas de la app debe hacer EXACTAMENTE lo mismo que el de la web:
 * se corre el código de index.html (con un "document" de mentira) y el de la app con los mismos
 * toques, y se compara qué deja guardar, cuánto queda en monedas y qué billetes se guardan.
 */
import fs from 'fs';
import path from 'path';
import * as B from '../src/core/billetes';
import { money } from '../src/core/pesos';
import type { Datos } from '../src/data/tipos';

const html = fs.readFileSync(path.join(__dirname, '..', '..', 'index.html'), 'utf8');
const ini = html.indexOf('const DEN=[');
const fin = html.indexOf('/* ---------- billetera de cada cuenta', ini);
const codigo = html.slice(ini, fin);

type Web = {
  abrirBilletes: (o: object) => void; BM: () => Record<string, unknown> | null;
  click: (dataset: Record<string, string>) => void; ok: () => void;
  minBilletes: (m: number) => unknown; pagarCon: (m: number, d: object) => unknown; formasDe: (m: number, t?: number) => unknown;
  repHasta: (m: number) => number; monedasDe: (v: number) => unknown;
};
function web(W: Record<number, number>, MW: Record<number, number>, gm: boolean): Web {
  const L: Record<string, ((e: unknown) => void)[]> = {};
  const el = (id: string) => ({ id, innerHTML: '', textContent: '', disabled: false,
    addEventListener: (_t: string, f: (e: unknown) => void) => { (L[id] ??= []).push(f); } });
  const els: Record<string, ReturnType<typeof el>> = {};
  const document = { getElementById: (id: string) => (els[id] ??= el(id)) };
  const f = new Function('document', 'money', 'esc', 'ctaNom', 'guardaMon', 'billDe', 'monDe', 'abrir', 'cerrar', 'REDUCIDO', 'BIMG', 'MIMG',
    `${codigo}; return { abrirBilletes, BM: () => BM, minBilletes, pagarCon, formasDe, repHasta, monedasDe };`);
  const w = f(document, money, (s: string) => s, (c: string) => c, () => gm, () => W, () => MW, () => {}, () => {}, () => true, {}, {});
  return {
    ...w,
    click: (ds: Record<string, string>) => {
      const key = Object.keys(ds)[0];
      const target = { closest: (sel: string) => {
        const m = sel.match(/^\[data-(\w+)\]$/); if (!m) return null;
        if (m[1] === 'd' && 'd' in ds) return { dataset: ds };
        if (m[1] === key) return { dataset: ds };
        return null;
      } };
      L['mb-cuerpo'][0]({ target });
    },
    ok: () => L['mb-ok'][0]({}),
  };
}

const W0 = { 2000: 3, 5000: 2, 10000: 4, 20000: 2, 50000: 2, 100000: 1 };
const D = (W: object, MW: object, gm: boolean) => ({
  billeteras: { caja: W, dest: { 10000: 1 } }, monederos: { caja: MW }, contarMonedas: gm,
  cuentas: [{ id: 'caja', guarda_monedas: gm }, { id: 'dest', guarda_monedas: false }],
}) as unknown as Datos;

test('las funciones de billetes dan lo mismo que la web', () => {
  const w = web(W0, {}, false);
  for (const m of [0, 1000, 2000, 3000, 7000, 13000, 38000, 99000, 123000, 250000]) {
    expect(B.minBilletes(m)).toEqual(w.minBilletes(m));
    expect(B.repHasta(m + 500)).toBe(w.repHasta(m + 500));
    expect(B.formasDe(m, 5)).toEqual(w.formasDe(m, 5));
    expect(B.pagarCon(m, W0)).toEqual(w.pagarCon(m, W0));
  }
  for (const v of [50, 150, 950, 1750, 1999, 333]) expect(B.monedasDe(v)).toEqual(w.monedasDe(v));
});

/* azar con semilla: siempre los mismos casos */
let s = 7;
const azar = (n: number) => { s = (s * 9301 + 49297) % 233280; return Math.floor((s / 233280) * n); };

const CUENTA = { casos: 0, ok: 0, monedas: 0, vuelto: 0 };
afterAll(() => {
  // que el azar sí probó de todo: guardables, con monedas y con vuelto
  expect(CUENTA.ok).toBeGreaterThan(20);
  expect(CUENTA.monedas).toBeGreaterThan(10);
  expect(CUENTA.vuelto).toBeGreaterThan(10);
  console.log('billetes:', JSON.stringify(CUENTA));
});
const MODOS: [B.ModoB, 1 | -1][] = [['gasto', -1], ['ingreso', 1], ['sale', -1], ['entra', 1]];
test.each(Array.from({ length: 120 }, (_, i) => i))('caso %i: mismos toques, mismo resultado', (i) => {
  const [modo, dir] = MODOS[i % 4];
  const exacto = i % 11 === 0 && modo === 'sale';
  const gm = i % 3 === 0;
  const MW: Record<number, number> = gm ? { 50: 2, 100: 3, 200: 1, 500: 2, 1000: 1 } : {};
  const monto = [12500, 30000, 47300, 8000, 150000, 2000, 99950, 61000][azar(8)];
  const w = web(W0, MW, gm);
  w.abrirBilletes({ modo, dir, monto, titulo: 't', caja: 'caja', exacto, destino: exacto ? 'dest' : null, sub: '', cb: (...a: unknown[]) => { (w as unknown as { r: unknown[] }).r = a; } });
  let m = B.crearBM(D(W0, MW, gm), { modo, dir, monto, caja: 'caja', exacto, destino: exacto ? 'dest' : null, titulo: 't', sub: '' });
  const nom = (c: string) => c;
  const igual = () => {
    const bw = w.BM()!, v = B.evaluar(m, nom);
    expect({ ok: v.ok, mon: v.monedas, det: v.det ?? null, entra: m.entra, sale: m.sale, me: m.mentra, ms: m.msale })
      .toEqual({ ok: bw._ok, mon: bw._monedas, det: exacto ? null : bw._det ?? null, entra: bw.entra, sale: bw.sale, me: bw.mentra, ms: bw.msale });
  };
  igual();
  for (let k = 0; k < 8; k++) {
    const r = azar(10);
    if (r === 0 && !exacto) { const v = azar(2) === 1; w.click({ mm: v ? '1' : '0' }); m = B.conMonedas(m, v); }
    else if (r === 1 && !exacto) {
      const v = B.evaluar(m, nom);
      if (v.vuelto && v.vuelto.formas.length > 1) { const f = azar(v.vuelto.formas.length); w.click({ forma: String(f) }); m = B.ponerForma(m, v.vuelto.formas[f]); }
    } else {
      const lados: B.Lado[] = m.conMonedas ? ['entra', 'sale', 'mentra', 'msale'] : ['entra', 'sale'];
      const lado = lados[azar(lados.length)];
      const den = (lado.startsWith('m') ? B.MON : B.DEN)[azar(lado.startsWith('m') ? 5 : 6)];
      const kk = azar(3) === 0 ? -1 : 1;
      w.click({ lado, d: String(den), k: String(kk) });
      m = B.tocar(m, lado, den, kk as 1 | -1);
    }
    igual();
  }
  const v = B.evaluar(m, nom);
  CUENTA.casos++; if (v.ok) CUENTA.ok++; if (m.conMonedas) CUENTA.monedas++; if (Object.keys(m.entra).length && Object.keys(m.sale).length) CUENTA.vuelto++;
  if (v.ok) {
    w.ok();
    const r = (w as unknown as { r: unknown[] }).r;
    const c = B.confirmar(m, v);
    expect([c.billetes, c.monedas, c.monedas_det]).toEqual(r);
  }
});
