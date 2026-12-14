import type { Datos } from '@/data/tipos';
import { ctaNom, icoCat } from './cuentas';
import { fechaD, MESES_N } from './fechas';
import { money } from './pesos';

/** Un movimiento como lo devuelve buscar_movimientos (la misma función que usa la web). */
export type Mov = {
  id: string; fecha: string; tipo: 'gasto' | 'ingreso' | 'pago_tc' | 'traslado'; monto: number; cuenta: string;
  cuenta_origen: string | null; categoria: string | null; nota: string | null; bolsillo: string | null; bolsillo_origen: string | null;
  historico?: boolean; pago_grupo?: string | null; pago_n?: number | null; partes?: { orden?: number }[] | null;
  _grupo?: Mov[];
};

export const entraPlata = (x: Mov) => x.tipo === 'ingreso' || x.tipo === 'traslado';
const nPartes = (x: Mov) => (x.partes ?? []).length;

/** el nombre de la fila (igual que nombreMov de la web) */
export function nombreMov(d: Datos, x: Mov) {
  const np = nPartes(x);
  return x.tipo === 'pago_tc' ? 'Pago a la tarjeta'
    : x.tipo === 'traslado' ? `Traslado ${ctaNom(d, x.cuenta_origen)} → ${ctaNom(d, x.cuenta)}`
    : np > 1 ? `${x.categoria || 'Varias'} y ${np - 1} más`
    : x.categoria || 'Sin categoría';
}

/** las partes de un pago con varias carteras van juntas (igual que agrupar de la web) */
export function agrupar(filas: Mov[]): Mov[] {
  const out: Mov[] = [], i: Record<string, number> = {};
  for (const x of filas ?? []) {
    const g = x.pago_grupo;
    if (!g) { out.push(x); continue; }
    if (i[g] == null) { i[g] = out.length; out.push({ ...x, _grupo: [x] }); continue; }
    const y = out[i[g]];
    y._grupo!.push(x);
    y.monto = Number(y.monto) + Number(x.monto);
  }
  for (const y of out) if (y._grupo) y._grupo.sort((a, b) => Number(b.monto) - Number(a.monto));
  return out;
}

/** lo que muestra cada fila: ícono, título, detalle y monto con signo */
export function filaMov(d: Datos, x: Mov, hoy = new Date()) {
  const nombre = nombreMov(d, x);
  const f = fechaD(x.fecha);
  const fecha = `${String(f.getDate()).padStart(2, '0')} ${MESES_N[f.getMonth()].slice(0, 3)}${f.getFullYear() !== hoy.getFullYear() ? ' ' + f.getFullYear() : ''}`;
  const bn = (id: string | null) => {
    const b = id ? d.bolsillos.find((z) => z.id === id) : null;
    return b ? ' · ' + b.nombre : '';
  };
  const ctasG = x._grupo ? x._grupo.map((r) => ctaNom(d, r.cuenta)) : null;
  const faltan = x.pago_n && ctasG && x.pago_n > ctasG.length ? ` (${ctasG.length} de ${x.pago_n} carteras)`
    : x.pago_n && x.pago_n > 1 && !ctasG ? ` · 1 de ${x.pago_n} carteras` : '';
  const donde = x.tipo === 'pago_tc' ? `${ctaNom(d, x.cuenta)} · desde ${ctaNom(d, x.cuenta_origen)}${bn(x.bolsillo_origen)}`
    : x.tipo === 'traslado' ? ''
    : ctasG && ctasG.length > 1 ? ctasG.join(' + ') + faltan
    : ctaNom(d, x.cuenta) + bn(x.bolsillo) + faltan;
  const np = nPartes(x);
  const cat = np > 1 ? `➗ ${np} categorías` : nombre;
  const sub = [fecha, x.nota ? cat : np > 1 ? `➗ ${np} categorías` : '', donde].filter(Boolean).join(' · ') + (x.historico ? ' · 📄 extracto' : '');
  const ico = x.tipo === 'pago_tc' ? '💳' : x.tipo === 'traslado' ? '🔁' : icoCat(d, x.categoria);
  const entra = entraPlata(x);
  return { ico, titulo: x.nota || nombre, sub, monto: (entra ? '+' : '−') + money(Number(x.monto)).replace('-', ''), entra };
}
