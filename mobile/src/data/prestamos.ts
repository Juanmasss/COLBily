import type { SupabaseClient } from '@supabase/supabase-js';
import { catsAct, esTC } from '@/core/cuentas';
import { textoError } from '@/core/movs';
import { catPrestamo, clavePer, movPago, persAct, pSaldoD } from '@/core/prestamos';
import type { Datos, Prestamo, PrestamoPersona } from './tipos';

/** Préstamos en la base: lo mismo que la web (guardarPrestamo, guardarPPago, quitar pago, borrar, personas). */
type Fila = Record<string, unknown>;
const falla = (e: { message?: string } | null, pre: string) => { if (e) throw new Error(pre + textoError(e)); };

/** una categoría por nombre (ej. "Abonos"): la crea o la revive si estaba borrada (asegurarCatNombre) */
export async function asegurarCatNombre(sb: SupabaseClient, d: Datos, nombre: string, t: 'gasto' | 'ingreso', icono: string) {
  const ya = catsAct(d).find((c) => c.tipo === t && c.nombre.trim().toLowerCase() === nombre.toLowerCase()); if (ya) return ya.nombre;
  const vieja = d.categorias.find((c) => c.borrada_en && c.tipo === t && c.nombre.trim().toLowerCase() === nombre.toLowerCase());
  const r = vieja ? await sb.rpc('restaurar_categoria', { p_id: vieja.id }) : await sb.rpc('guardar_categoria', { p_id: null, p_nombre: nombre, p_tipo: t, p_icono: icono });
  if (r.error) throw r.error;
  return vieja ? vieja.nombre : nombre;
}
export async function asegurarCat(sb: SupabaseClient, d: Datos, t: 'gasto' | 'ingreso') {
  const ya = catPrestamo(d, t); if (ya) return ya;
  const nombre = t === 'gasto' ? 'Préstamos' : 'Préstamos que me pagan';
  const vieja = d.categorias.find((c) => c.borrada_en && c.tipo === t && c.nombre === nombre);
  const r = vieja ? await sb.rpc('restaurar_categoria', { p_id: vieja.id }) : await sb.rpc('guardar_categoria', { p_id: null, p_nombre: nombre, p_tipo: t, p_icono: '🤝' });
  if (r.error) throw r.error;
  return nombre;
}
/** la persona: la crea, o la revive si estaba borrada */
export async function asegurarPersona(sb: SupabaseClient, d: Datos, nombre: string): Promise<PrestamoPersona> {
  const k = clavePer(nombre);
  const x = persAct(d).find((p) => clavePer(p.nombre) === k); if (x) return x;
  const vieja = (d.prestamoPersonas || []).find((p) => p.borrada_en && clavePer(p.nombre) === k);
  const r = vieja ? await sb.from('prestamo_personas').update({ borrada_en: null }).eq('id', vieja.id).select().single()
    : await sb.from('prestamo_personas').insert({ nombre: nombre.trim(), orden: (d.prestamoPersonas || []).length }).select().single();
  if (r.error) throw r.error;
  return r.data as PrestamoPersona;
}
export async function borrarPersona(sb: SupabaseClient, id: string) {
  const { error } = await sb.from('prestamo_personas').update({ borrada_en: new Date().toISOString() }).eq('id', id);
  falla(error, 'No se pudo: ');
}

export type Cq = { cuotas: number | null; cuota_valor: number | null; tasa_mensual: number | null };
export type Dinero = { billetes: Record<number, number> | null; monedas: number; monedas_det: Record<number, number> | null };
const SIN: Dinero = { billetes: null, monedas: 0, monedas_det: null };

/** prestar: el gasto (si salió plata) y el préstamo; si el préstamo falla, el gasto se quita */
export async function guardarPrestamo(sb: SupabaseClient, d: Datos,
  v: { persona: string; monto: number; fecha: string; nota: string; cuenta: string | null; cq: Cq }, din: Dinero = SIN) {
  let mv: { id: string } | null = null;
  try {
    const per = await asegurarPersona(sb, d, v.persona);
    if (v.cuenta) {
      const cat = await asegurarCat(sb, d, 'gasto');
      const fila: Fila = { tipo: 'gasto', cuenta: v.cuenta, monto: v.monto, fecha: v.fecha, categoria: cat,
        nota: `Préstamo a ${per.nombre}${v.nota ? ' · ' + v.nota : ''}`, billetes: din.billetes || null, monedas: din.monedas || 0, monedas_det: din.monedas_det || null };
      if (esTC(d, v.cuenta)) Object.assign(fila, v.cq);
      const r = await sb.from('movimientos').insert(fila).select().single();
      if (r.error) throw r.error; mv = r.data;
    }
    const tc = !!v.cuenta && esTC(d, v.cuenta) && Number(v.cq.cuotas) > 1;
    const r2 = await sb.from('prestamos').insert({ persona_id: per.id, persona: per.nombre, monto: v.monto, fecha: v.fecha, nota: v.nota || null,
      cuenta: v.cuenta, movimiento_id: mv ? mv.id : null, cuotas: tc ? v.cq.cuotas : null, cuota_valor: tc ? v.cq.cuota_valor : null, tasa_mensual: tc ? v.cq.tasa_mensual : null });
    if (r2.error) { if (mv) await sb.from('movimientos').delete().eq('id', mv.id); throw r2.error; }
  } catch (e) { throw new Error('No se pudo anotar el préstamo: ' + textoError(e as { message?: string })); }
}

/** te pagó o abonó: el ingreso (si entró plata), el pago y lo que le regalas */
export async function guardarPago(sb: SupabaseClient, d: Datos, p: Prestamo,
  v: { monto: number; fecha: string; cuenta: string | null; cuotas: number | null; perdon: number }, din: Dinero = SIN) {
  let mv: { id: string } | null = null;
  try {
    if (v.cuenta) {
      const m = movPago(d, p, v);
      const cat = m.abono ? await asegurarCatNombre(sb, d, 'Abonos', 'ingreso', '🪙') : await asegurarCat(sb, d, 'ingreso');
      const r = await sb.from('movimientos').insert({ tipo: 'ingreso', cuenta: v.cuenta, monto: v.monto, fecha: v.fecha, categoria: cat, nota: m.nota,
        billetes: din.billetes || null, monedas: din.monedas || 0, monedas_det: din.monedas_det || null }).select().single();
      if (r.error) throw r.error; mv = r.data;
    }
    const r2 = await sb.from('prestamo_pagos').insert({ prestamo_id: p.id, monto: v.monto, fecha: v.fecha, cuotas: v.cuotas, cuenta: v.cuenta, movimiento_id: mv ? mv.id : null });
    if (r2.error) { if (mv) await sb.from('movimientos').delete().eq('id', mv.id); throw r2.error; }
    if (v.perdon > 0) {
      const r3 = await sb.from('prestamos').update({ perdonado: Math.round((Number(p.perdonado || 0) + v.perdon) * 100) / 100 }).eq('id', p.id);
      if (r3.error) throw r3.error;
    }
  } catch (e) { throw new Error('No se pudo anotar el pago: ' + textoError(e as { message?: string })); }
}
/** quitar un pago: vuelve a deber eso; el movimiento NO se borra */
export async function quitarPago(sb: SupabaseClient, id: string) {
  const { error } = await sb.from('prestamo_pagos').delete().eq('id', id); falla(error, 'No se pudo: ');
}
/** eliminar un préstamo: sus movimientos se quedan como están */
export async function borrarPrestamo(sb: SupabaseClient, id: string) {
  const { error } = await sb.from('prestamos').delete().eq('id', id); falla(error, 'No se pudo: ');
}
export const saldoDe = pSaldoD;
