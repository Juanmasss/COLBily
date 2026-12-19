/**
 * Fechas como en la web (iso, hoyISO, iniMes, finMes, fechaD…), con la hora del teléfono.
 * Los nombres se escriben a mano (no con toLocaleDateString) para que salgan igual en iPhone y Android.
 */
export const MESES_N = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export const DIAS_N = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

const dos = (n: number) => String(n).padStart(2, '0');
/** Date → "2026-12-14" (día local) */
export const iso = (d: Date) => `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
export const hoyISO = () => iso(new Date());
export const iniMes = (y: number, m: number) => iso(new Date(y, m, 1));
export const finMes = (y: number, m: number) => iso(new Date(y, m + 1, 0));
/** "2026-12-14" → Date a la medianoche local */
export const fechaD = (f: string) => new Date(f + 'T00:00:00');
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export const sumarDias = (f: string, n: number) => {
  const d = fechaD(f);
  d.setDate(d.getDate() + n);
  return iso(d);
};
/** "14 dic" (como fcorte de la web) */
export const fcorte = (f: string) => {
  const d = fechaD(f);
  return `${d.getDate()} ${MESES_N[d.getMonth()].slice(0, 3)}`;
};
/** "lunes, 14 de diciembre" (como la fecha de Cartera en la web) */
export const fechaLarga = (d = new Date()) => `${DIAS_N[d.getDay()]}, ${d.getDate()} de ${MESES_N[d.getMonth()]}`;
/** Buenos días / Buenas tardes / Buenas noches (igual que la web) */
export const saludo = (d = new Date()) => {
  const h = d.getHours();
  return h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches';
};
/** "Hoy", "Ayer", "Antier" o "lun 8 dic" para escoger la fecha en Anotar */
export function fechaCorta(f: string, hoy = hoyISO()) {
  if (f === hoy) return 'Hoy';
  if (f === sumarDias(hoy, -1)) return 'Ayer';
  if (f === sumarDias(hoy, -2)) return 'Antier';
  const d = fechaD(f);
  const txt = `${DIAS_N[d.getDay()].slice(0, 3)} ${d.getDate()} ${MESES_N[d.getMonth()].slice(0, 3)}`;
  return d.getFullYear() === fechaD(hoy).getFullYear() ? txt : `${txt} ${d.getFullYear()}`;
}
/* los meses cortos y las fechas como las escribe el navegador en es-CO (toLocaleDateString, ICU reciente) */
const MES_C = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sept', 'oct', 'nov', 'dic'];
/** "14 de dic de 2026" */
export const fechaMedia = (f: string | Date) => { const d = typeof f === 'string' ? fechaD(f) : f; return `${d.getDate()} de ${MES_C[d.getMonth()]} de ${d.getFullYear()}`; };
/** "lunes, 14 de diciembre de 2026" */
export const fechaCompleta = (f: string) => { const d = fechaD(f); return `${DIAS_N[d.getDay()]}, ${d.getDate()} de ${MESES_N[d.getMonth()]} de ${d.getFullYear()}`; };
/** "4 de dic" o "04 de dic de 2025" si es de otro año (la fecha de cada fila de movimientos, igual que la web) */
export const fechaFila = (f: string, hoy = new Date()) => {
  const d = fechaD(f);
  return d.getFullYear() !== hoy.getFullYear() ? `${String(d.getDate()).padStart(2, '0')} de ${MES_C[d.getMonth()]} de ${d.getFullYear()}` : `${d.getDate()} de ${MES_C[d.getMonth()]}`;
};
/** "enero, febrero y marzo" (listaMeses de la web) */
export function listaMeses(mks: string[], y = new Date().getFullYear()) {
  const nom = (mk: string) => { const d = fechaD(mk); return MESES_N[d.getMonth()] + (d.getFullYear() !== y ? ' ' + d.getFullYear() : ''); };
  const n = [...mks].sort().map(nom);
  return n.length < 2 ? n[0] || '' : n.slice(0, -1).join(', ') + ' y ' + n[n.length - 1];
}
