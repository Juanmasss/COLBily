/**
 * Compras a cuotas con la tarjeta: lo mismo que la web (cuotaDe, tasaDe, tasaEA, numTasa).
 * tests/cuotas.test.ts compara con index.html.
 */
export function cuotaDe(P: number, n: number, tasa: number) {
  const i = tasa / 100;
  return i === 0 ? P / n : (P * i) / (1 - Math.pow(1 + i, -n));
}
/** la tasa mensual (%) que da esa cuota; null si la cuota no alcanza a pagar el monto */
export function tasaDe(P: number, n: number, C: number): number | null {
  if (C * n < P - n / 2) return null;
  if (C * n <= P + n / 2) return 0;
  let lo = 0, hi = 1;
  while (cuotaDe(P, n, hi * 100) < C && hi < 1e3) hi *= 2;
  for (let k = 0; k < 200; k++) {
    const m = (lo + hi) / 2;
    if (cuotaDe(P, n, m * 100) < C) lo = m;
    else hi = m;
  }
  return ((lo + hi) / 2) * 100;
}
export const tasaEA = (t: number) => (Math.pow(1 + t / 100, 12) - 1) * 100;
export const numTasa = (v: unknown): number | null => {
  const s = String(v ?? '').trim().replace(/\s/g, '').replace(',', '.');
  if (!s) return null;
  const n = Number(s);
  return isFinite(n) ? n : null;
};
/** "1,9" (con coma, como en Colombia) */
export const pct = (n: number, d = 2) => {
  const r = Math.round(n * 10 ** d) / 10 ** d;
  const [e, f] = String(r).split('.');
  return e.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (f ? ',' + f : '');
};

export type Cuotas = { n: number; fuente: 'tasa' | 'valor' | null; tasa: string; valor: string };
export type ResultadoCuotas =
  | { ok: true; n: number; tasa: number | null; cuota: number | null; fila: { cuotas: number; cuota_valor: number | null; tasa_mensual: number | null } }
  | { ok: false; n: number; tasa: number | null; cuota: number | null; err: string };

/** Lo mismo que calc()/datos() de crearCuotas en la web: qué se guarda en el movimiento */
export function calcularCuotas(P: number, c: Cuotas): ResultadoCuotas {
  const n = c.n;
  if (n <= 1) return { ok: true, n, tasa: null, cuota: null, fila: { cuotas: 1, cuota_valor: null, tasa_mensual: null } };
  let t: number | null = null, cu: number | null = null;
  if (c.fuente === 'tasa') {
    t = numTasa(c.tasa);
    if (t != null && t >= 0 && P > 0) cu = Math.round(cuotaDe(P, n, t) * 100) / 100;
  }
  if (c.fuente === 'valor') {
    const v = Number(c.valor);
    cu = c.valor !== '' && isFinite(v) ? v : null;
    if (cu != null && cu > 0 && P > 0) t = tasaDe(P, n, cu);
  }
  if (!P) return { ok: false, n, tasa: t, cuota: cu, err: 'Escribe primero el monto de la compra.' };
  if (c.fuente === 'valor' && cu != null && t == null)
    return { ok: false, n, tasa: t, cuota: cu, err: `Con ${n} cuotas no alcanza a pagar el monto.` };
  if (cu != null && t != null)
    return { ok: true, n, tasa: t, cuota: cu, fila: { cuotas: n, cuota_valor: cu, tasa_mensual: Math.round(t * 10000) / 10000 } };
  return { ok: false, n, tasa: t, cuota: cu, err: 'Escribe la tasa mensual o el valor de la cuota.' };
}
