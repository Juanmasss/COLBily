import type { Datos } from '@/data/tipos';
import { ctaNom, icoCat } from './cuentas';
import { fechaCompleta, fechaMedia, finMes, iniMes, MESES_N } from './fechas';
import type { TipoMov } from './movs';

/**
 * El buscador de movimientos: lo mismo que el de la web (F, paramsDe, describirDe, cuantosFiltros).
 * Nada es obligatorio: lo que se deja vacío no filtra.
 */
export type FModo = '' | 'dia' | 'mes' | 'anio' | 'rango';
export type Filtro = {
  texto: string; fmodo: FModo; dia: string; mes: number; anio: number; desde: string; hasta: string;
  tipos: TipoMov[]; cuentas: string[]; categoria: string; origen: ('mios' | 'extractos')[];
};
export const filtroVacio = (h = new Date()): Filtro => ({
  texto: '', fmodo: '', dia: '', mes: h.getMonth(), anio: h.getFullYear(), desde: '', hasta: '',
  tipos: [], cuentas: [], categoria: '', origen: [],
});
export const cuantosFiltros = (S: Filtro) =>
  (S.texto.trim() ? 1 : 0) + (S.fmodo ? 1 : 0) + (S.tipos.length ? 1 : 0) + (S.cuentas.length ? 1 : 0) + (S.categoria ? 1 : 0) + (S.origen.length ? 1 : 0);

/** lo que se le pide a buscar_movimientos() */
export function paramsDe(S: Filtro) {
  const p = {
    p_texto: S.texto.trim() || null,
    p_tipos: S.tipos.length ? [...S.tipos] : null,
    p_cuentas: S.cuentas.length ? [...S.cuentas] : null,
    p_categoria: S.categoria || null,
    p_origen: S.origen.length === 1 ? S.origen[0] : null,
    p_desde: null as string | null, p_hasta: null as string | null,
  };
  if (S.fmodo === 'dia' && S.dia) { p.p_desde = S.dia; p.p_hasta = S.dia; }
  else if (S.fmodo === 'mes') { p.p_desde = iniMes(S.anio, S.mes); p.p_hasta = finMes(S.anio, S.mes); }
  else if (S.fmodo === 'anio') { p.p_desde = `${S.anio}-01-01`; p.p_hasta = `${S.anio}-12-31`; }
  else if (S.fmodo === 'rango') {
    p.p_desde = S.desde || null; p.p_hasta = S.hasta || null;
    if (p.p_desde && p.p_hasta && p.p_desde > p.p_hasta) { const t = p.p_desde; p.p_desde = p.p_hasta; p.p_hasta = t; }
  }
  return p;
}
/** en palabras, qué se está buscando */
export function describir(d: Datos, S: Filtro, vacio?: string) {
  const partes: string[] = [];
  if (S.fmodo === 'dia' && S.dia) partes.push(fechaCompleta(S.dia));
  if (S.fmodo === 'mes') partes.push(`${MESES_N[S.mes]} ${S.anio}`);
  if (S.fmodo === 'anio') partes.push(`todo ${S.anio}`);
  if (S.fmodo === 'rango' && (S.desde || S.hasta)) {
    const [a, b] = S.desde && S.hasta && S.desde > S.hasta ? [S.hasta, S.desde] : [S.desde, S.hasta];
    partes.push(`${a ? fechaMedia(a) : 'el principio'} → ${b ? fechaMedia(b) : 'hoy'}`);
  }
  const NT: Record<TipoMov, string> = { gasto: 'gastos', ingreso: 'ingresos', pago_tc: 'pagos TC', traslado: 'traslados' };
  if (S.tipos.length) partes.push(S.tipos.map((t) => NT[t]).join(' o '));
  if (S.cuentas.length) partes.push('en ' + S.cuentas.map((c) => ctaNom(d, c)).join(' o '));
  if (S.categoria) partes.push(`${icoCat(d, S.categoria)} ${S.categoria}`);
  if (S.texto.trim()) partes.push(`“${S.texto.trim()}”`);
  if (S.origen.length === 1) partes.push(S.origen[0] === 'mios' ? 'solo anotados por mí' : 'solo de extractos');
  return partes.length ? partes.join(' · ') : vacio || 'Todos los movimientos, del más nuevo al más viejo';
}
/** quitar o poner algo de una lista (los chips de tipo, cuenta y origen) */
export const alternar = <T,>(l: T[], v: T) => (l.includes(v) ? l.filter((z) => z !== v) : [...l, v]);
