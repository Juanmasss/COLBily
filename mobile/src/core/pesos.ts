/**
 * Pesos colombianos: la misma lógica de la web (index.html: money, moneyK, pesoTexto, pesoLimpio).
 * No usa toLocaleString para que dé lo mismo en cualquier teléfono (Hermes, iOS o Android).
 * tests/pesos.test.ts compara estas funciones contra las de index.html para que nunca se separen.
 */

/** "1019916" → "1.019.916" (quita ceros a la izquierda) */
export const pesoMiles = (t: string): string =>
  t.replace(/^0+(?=\d)/, '').replace(/\B(?=(\d{3})+(?!\d))/g, '.');

/**
 * Redondeo a 2 decimales "como lo escribe la gente" (igual que Intl en la web):
 * 9999999.995 → 10000000.00. Math.round(a*100) fallaría por cómo se guardan los decimales.
 */
function redondear2(a: number): number {
  const t = String(a);
  if (/e/i.test(t)) return Math.round(a * 100) / 100;
  return Number(Math.round(Number(t + 'e2')) + 'e-2');
}

/* el botón ",00": oculta los centavos al MOSTRAR los montos (no cambia ni redondea nada guardado) */
let sinCentavos = false;
export const ponerSinCentavos = (v: boolean) => { sinCentavos = v; };
export const centavosOcultos = () => sinCentavos;

/** $1.019.916,64 (los centavos solo si los hay; con ",00" apagado: $1.019.916) */
export function money(n: unknown): string {
  const x = Number(n) || 0;
  const a = Math.abs(x);
  const conCentavos = Math.abs(a - Math.round(a)) >= 0.005;
  const signo = x < 0 && a >= 0.005 ? '-$' : '$';
  if (conCentavos && sinCentavos) return signo + pesoMiles(String(Math.floor(a)));
  if (conCentavos) {
    const [e, f] = redondear2(a).toFixed(2).split('.');
    return signo + pesoMiles(e) + ',' + f;
  }
  return signo + pesoMiles(String(Math.round(a)));
}

/** $1,2M / $850k para ejes y lugares apretados */
export function moneyK(n: number): string {
  const a = Math.abs(n);
  const s = n < 0 ? '-$' : '$';
  if (a >= 1e6) {
    const m = a / 1e6;
    const r = a >= 1e7 ? String(Math.round(m)) : String(Math.round(m * 10) / 10).replace('.', ',');
    return s + pesoMiles(r.split(',')[0]) + (r.includes(',') ? ',' + r.split(',')[1] : '') + 'M';
  }
  if (a >= 1e3) return s + Math.round(a / 1e3) + 'k';
  return s + Math.round(a);
}

/** lo escrito (puntos de miles, coma decimal) → { t: texto con formato, n: "1019916.64" } */
export function pesoLimpio(entrada: unknown, dec: boolean): { t: string; n: string } {
  const s = String(entrada || '');
  const neg = /^\s*-/.test(s);
  const partes = s.replace(/[^\d,]/g, '').split(',');
  let e = partes[0] || '';
  const f = dec && s.includes(',') ? partes.slice(1).join('').slice(0, 2) : null;
  if (f !== null && !e) e = '0';
  const t = (neg ? '-' : '') + pesoMiles(e) + (f !== null ? ',' + f : '');
  const n = e === '' && f === null ? '' : (neg ? '-' : '') + (e.replace(/^0+(?=\d)/, '') || '0') + (f ? '.' + f : '');
  return { t, n };
}

/** un número (o "1019916.64") → "1.019.916,64" */
export function pesoTexto(v: unknown, dec: boolean): string {
  if (v === '' || v == null) return '';
  const s = String(v).trim();
  if (typeof v !== 'number' && !/^-?\d+(\.\d+)?$/.test(s)) return pesoLimpio(s, dec).t;
  let n = Number(s);
  if (!isFinite(n)) return '';
  n = dec ? Math.round(n * 100) / 100 : Math.round(n);
  const [e, f] = Math.abs(n).toFixed(dec ? 2 : 0).split('.');
  return (n < 0 ? '-' : '') + pesoMiles(e) + (f && f !== '00' ? ',' + f : '');
}
