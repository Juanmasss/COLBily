import type { SupabaseClient } from '@supabase/supabase-js';
import type { DP, Evo } from '@/core/datos';

/**
 * Lo que pide la página Datos a la base (lo mismo que la web): datos_periodo para el mes o el año,
 * y para "En el tiempo" plata_por_mes, gastos_categoria_por_mes y saldos_por_mes (solo cuando se pide).
 * Se guarda en memoria por periodo; al anotar, editar o borrar algo se vacía (datosCambiaron).
 */
const cache = new Map<string, Promise<DP>>();
let version = '';

export function datosDe(sb: SupabaseClient, clave: string, desde: string, hasta: string, ver: string): Promise<DP> {
  if (ver !== version) { cache.clear(); version = ver; }
  if (!cache.has(clave)) {
    cache.set(clave, (async () => {
      const r = await sb.rpc('datos_periodo', { p_desde: desde, p_hasta: hasta });
      if (r.error) { cache.delete(clave); throw r.error; }
      return r.data as DP;
    })());
  }
  return cache.get(clave)!;
}

export async function cargarEvo(sb: SupabaseClient): Promise<Evo> {
  const [pm, gc, sm] = await Promise.all([sb.rpc('plata_por_mes'), sb.rpc('gastos_categoria_por_mes'), sb.rpc('saldos_por_mes')]);
  if (pm.error) throw pm.error;
  return { meses: pm.data || [], cats: (!gc.error && gc.data) || [], ctas: (!sm.error && sm.data) || [] };
}

/** desde qué año hay movimientos */
export async function primerAnio(sb: SupabaseClient) {
  const { data } = await sb.from('movimientos').select('fecha').order('fecha').limit(1);
  const y = new Date().getFullYear();
  return data && data[0] ? Math.min(Number(String(data[0].fecha).slice(0, 4)), y) : y;
}
