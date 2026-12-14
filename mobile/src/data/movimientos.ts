import type { SupabaseClient } from '@supabase/supabase-js';
import { textoError, type Mov, type Parte } from '@/core/movs';
import type { FilaE } from '@/core/editar';

/**
 * Movimientos en la base, igual que la web: buscar_movimientos (la lista y el buscador), traerMov,
 * partesPago, el cobro al que está ligado, borrar y guardarEdicion (con vuelta atrás si fallan las partes).
 */
export type Resultado = { filas: Mov[]; total: number; sumas: Record<string, number> };
export type Params = {
  p_texto?: string | null; p_tipos?: string[] | null; p_cuentas?: string[] | null; p_categoria?: string | null;
  p_origen?: string | null; p_desde?: string | null; p_hasta?: string | null;
};

export async function buscarMovs(sb: SupabaseClient, params: Params, limite: number | null, offset: number): Promise<Resultado> {
  const { data, error } = await sb.rpc('buscar_movimientos', { ...params, p_limite: limite, p_offset: offset });
  if (error) throw new Error('No se pudieron cargar los movimientos');
  return data as Resultado;
}

/** un movimiento completo, con sus partes */
export async function traerMov(sb: SupabaseClient, id: string): Promise<Mov | null> {
  let { data, error } = await sb.from('movimientos').select('*,movimiento_partes(id,categoria,monto,nota,orden)').eq('id', id).single();
  if (error) ({ data } = await sb.from('movimientos').select('*').eq('id', id).single());   // una base sin partes todavía
  if (!data) return null;
  const ps = ((data.movimiento_partes || []) as Parte[]).slice().sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0));
  delete data.movimiento_partes;
  return { ...data, partes: ps.length ? ps : null } as Mov;
}
/** las partes de un pago con varias carteras (la más grande primero) */
export async function partesPago(sb: SupabaseClient, g: string): Promise<Mov[] | null> {
  const { data, error } = await sb.from('movimientos').select('*').eq('pago_grupo', g);
  if (error || !data) return null;
  return (data as Mov[]).sort((a, b) => Number(b.monto) - Number(a.monto) || String(a.id).localeCompare(String(b.id)));
}

export type Cobro = { n: number; meses: string[]; persona: string | null; lista: { nombre: string; icono: string; tipo: string } | null };
/** si el movimiento es el pago de un cobro (pagos_suscripcion), de quién y de qué lista */
export async function cobroDe(sb: SupabaseClient, movId: string): Promise<Cobro | null> {
  const { data } = await sb.from('pagos_suscripcion').select('persona_id,mes').eq('movimiento_id', movId);
  if (!data || !data.length) return null;
  const { data: per } = await sb.from('personas').select('nombre,lista_id').eq('id', data[0].persona_id).maybeSingle();
  let lista: Cobro['lista'] = null;
  if (per) {
    const { data: l, error } = per.lista_id ? await sb.from('cobro_listas').select('nombre,icono,tipo').eq('id', per.lista_id).maybeSingle() : { data: null, error: null };
    lista = l ?? (error ? { nombre: 'Suscripciones', icono: '📺', tipo: 'ingreso' } : { nombre: 'Cobros', icono: '💰', tipo: 'ingreso' });
  }
  return { n: data.length, meses: data.map((x) => x.mes), persona: per?.nombre ?? null, lista };
}

/** borrar (md-borrar de la web): un movimiento, o todo el pago si es con varias carteras */
export async function borrarMov(sb: SupabaseClient, x: Mov, grupo: boolean, conCobro: boolean) {
  if (conCobro) await sb.from('pagos_suscripcion').delete().eq('movimiento_id', x.id);
  const { error } = grupo ? await sb.from('movimientos').delete().eq('pago_grupo', x.pago_grupo!)
    : await sb.from('movimientos').delete().eq('id', x.id);
  if (error) throw new Error('No se pudo borrar: ' + error.message);
}

type ParteG = { categoria: string; monto: number; nota: string | null };
/** guarda la edición (guardarEdicion de la web): si las partes fallan, el movimiento vuelve a como estaba */
export async function guardarEdicion(sb: SupabaseClient, x: Mov, n: FilaE, nuevas: ParteG[], viejas: ParteG[], cambiaronPartes: boolean) {
  const { error } = await sb.from('movimientos').update(n).eq('id', x.id).select().single();
  if (error) throw new Error('No se guardó: ' + textoError(error));
  if (cambiaronPartes) {
    const r = await sb.rpc('guardar_partes', { p_movimiento: x.id, p_partes: nuevas });
    if (r.error) {
      const antes: Record<string, unknown> = {};
      Object.keys(n).forEach((k) => { const v = (x as Record<string, unknown>)[k]; antes[k] = v === undefined ? null : v; });
      await sb.from('movimientos').update(antes).eq('id', x.id);
      if (viejas.length) await sb.rpc('guardar_partes', { p_movimiento: x.id, p_partes: viejas.map((p) => ({ categoria: p.categoria, monto: Number(p.monto), nota: p.nota || null })) });
      throw new Error('No se guardó: ' + textoError(r.error));
    }
  }
}
