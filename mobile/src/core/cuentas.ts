import type { Bolsillo, Categoria, Cuenta, Datos, Prestamo, PrestamoPago } from '@/data/tipos';

/** Ayudas sobre las cuentas, iguales a las de la web (enUso, plataAct, tarjAct, bolsillos…). */
export const enUso = (d: Datos) => d.cuentas.filter((k) => !k.borrada);
export const plataAct = (d: Datos) => enUso(d).filter((k) => k.tipo !== 'tarjeta');
export const tarjAct = (d: Datos) => enUso(d).filter((k) => k.tipo === 'tarjeta');
export const cuenta = (d: Datos, id: string | null | undefined): Cuenta | undefined => d.cuentas.find((k) => k.id === id);
export const ctaNom = (d: Datos, id: string | null | undefined) => (id ? cuenta(d, id)?.nombre || id : 'otra cuenta');
export const esTC = (d: Datos, id: string | null | undefined) => cuenta(d, id)?.tipo === 'tarjeta';
export const esCaja = (d: Datos, id: string | null | undefined) => cuenta(d, id)?.tipo === 'efectivo';
export const bolsDe = (d: Datos, c: string | null | undefined): Bolsillo[] => d.bolsillos.filter((b) => b.cuenta === c && !b.borrada);
export const sinDividir = (d: Datos, c: string) => (cuenta(d, c)?.saldo || 0) - bolsDe(d, c).reduce((a, b) => a + b.saldo, 0);
export const dispBol = (d: Datos, c: string, id: string) => (id ? d.bolsillos.find((b) => b.id === id)?.saldo || 0 : sinDividir(d, c));
export const catsAct = (d: Datos): Categoria[] => d.categorias.filter((c) => !c.borrada_en);
export const icoCat = (d: Datos, n: string | null | undefined) => d.categorias.find((c) => c.nombre === n)?.icono || '•';
export const sumaB = (o: Record<number, number> | undefined) => Object.entries(o || {}).reduce((a, [den, c]) => a + Number(den) * Number(c), 0);
export const guardaMon = (d: Datos, c: string) => d.contarMonedas && !!cuenta(d, c)?.guarda_monedas;

/* ---- préstamos: quién te debe (igual que deudores() en la web) ---- */
const pTotal = (p: Prestamo) =>
  Number(p.cuotas) > 1 && p.cuota_valor != null && Number(p.tasa_mensual) > 0
    ? Math.round(Number(p.cuota_valor) * Number(p.cuotas) * 100) / 100 : Number(p.monto);
const pPagado = (p: Prestamo, pagos: PrestamoPago[]) =>
  Math.round(pagos.filter((x) => x.prestamo_id === p.id).reduce((a, x) => a + Number(x.monto), 0) * 100) / 100;
export const pSaldo = (p: Prestamo, pagos: PrestamoPago[]) =>
  Math.max(Math.round((pTotal(p) - pPagado(p, pagos) - Number(p.perdonado || 0)) * 100) / 100, 0);
const clavePer = (n: string) => String(n || '').trim().toLocaleLowerCase('es');
export function deudores(d: Datos) {
  const m: Record<string, { nombre: string; saldo: number; n: number }> = {};
  for (const p of d.prestamos ?? []) {
    const sd = pSaldo(p, d.prestamoPagos);
    if (sd <= 0) continue;
    const k = clavePer(p.persona);
    (m[k] ??= { nombre: p.persona.trim(), saldo: 0, n: 0 });
    m[k].saldo += sd;
    m[k].n++;
  }
  return Object.values(m).map((x) => ({ ...x, saldo: Math.round(x.saldo * 100) / 100 })).sort((a, b) => b.saldo - a.saldo);
}
