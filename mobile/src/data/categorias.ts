import type { SupabaseClient } from '@supabase/supabase-js';
import type { CatUso } from '@/core/categorias';
import { textoError } from '@/core/movs';

/** Categorías en la base (las mismas funciones de la web). Ninguna toca los movimientos, salvo renombrar (cambia el nombre en ellos). */
export async function cargarCatsUso(sb: SupabaseClient, borradas: Set<string>): Promise<CatUso[]> {
  const { data, error } = await sb.rpc('categorias_uso');
  if (error) throw new Error(textoError(error));
  return (data as (CatUso & { borrada?: boolean | null })[]).map((c) => ({ ...c, usos: Number(c.usos) || 0, borrada: c.borrada ?? borradas.has(c.id) }));
}
const ok = (r: { error: { message: string } | null }) => { if (r.error) throw new Error(textoError(r.error)); };
export const guardarCat = async (sb: SupabaseClient, id: string | null, nombre: string, tipo: string, icono: string) =>
  ok(await sb.rpc('guardar_categoria', { p_id: id, p_nombre: nombre, p_tipo: tipo, p_icono: icono }));
export const borrarCat = async (sb: SupabaseClient, id: string) => ok(await sb.rpc('borrar_categoria', { p_id: id, p_mover_a: null }));
export const restaurarCat = async (sb: SupabaseClient, id: string) => ok(await sb.rpc('restaurar_categoria', { p_id: id }));
export const ordenarCats = async (sb: SupabaseClient, ids: string[]) => ok(await sb.rpc('ordenar_categorias', { p_ids: ids }));
