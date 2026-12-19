import type { SupabaseClient } from '@supabase/supabase-js';
import type { Aviso, Envio } from '@/core/avisos';
import { textoError } from '@/core/movs';

/**
 * Avisos en la base (los mismos de la web): la lista, prender y apagar, crear, editar y borrar
 * recordatorios, y marcar listo. Borrar un recordatorio lo manda a la papelera (borrado_en): no toca ningún movimiento.
 */
export async function cargarAvisos(sb: SupabaseClient) {
  const [a, e] = await Promise.all([
    sb.from('avisos').select('*').is('borrado_en', null).order('orden').order('creado_en'),
    sb.from('aviso_envios').select('id,aviso_id,clave,titulo,cuerpo,primero,ultimo,veces,listo_en').order('ultimo', { ascending: false }).limit(100),
  ]);
  if (a.error) throw new Error(textoError(a.error));
  return { avisos: (a.data ?? []) as Aviso[], envios: e.error ? [] : (e.data ?? []) as Envio[] };
}
export async function prender(sb: SupabaseClient, id: string, on: boolean) {
  const { error } = await sb.from('avisos').update({ activo: on }).eq('id', id);
  if (error) throw new Error(textoError(error));
}
export async function guardarAviso(sb: SupabaseClient, id: string | null, f: Partial<Aviso>, orden: number) {
  const r = id ? await sb.from('avisos').update(f).eq('id', id) : await sb.from('avisos').insert({ ...f, tipo: 'recordatorio', activo: true, orden });
  if (r.error) throw new Error(textoError(r.error));
}
export async function borrarAviso(sb: SupabaseClient, id: string) {
  const { error } = await sb.from('avisos').update({ borrado_en: new Date().toISOString(), activo: false }).eq('id', id);
  if (error) throw new Error(textoError(error));
}
export async function traerEnvio(sb: SupabaseClient, id: string) {
  const { data } = await sb.from('aviso_envios').select('*').eq('id', id).maybeSingle();
  return (data as Envio | null) ?? null;
}
/** Listo: el de la base (si la web ya lo mandó) o uno nuevo con la misma clave, así la web tampoco lo vuelve a mandar */
export async function marcarListo(sb: SupabaseClient, e: { id?: string; aviso_id: string; clave: string; titulo: string; cuerpo: string | null }) {
  const ts = new Date().toISOString();
  const r = e.id
    ? await sb.from('aviso_envios').update({ listo_en: ts }).eq('id', e.id)
    : await sb.from('aviso_envios').upsert({ aviso_id: e.aviso_id, clave: e.clave, titulo: e.titulo.slice(0, 120), cuerpo: (e.cuerpo ?? '').slice(0, 400), listo_en: ts, pendiente: false },
      { onConflict: 'aviso_id,clave' });
  if (r.error) throw new Error(textoError(r.error));
  return ts;
}
/** las que ya están listas (para no volver a programarlas en el teléfono) */
export async function listos(sb: SupabaseClient) {
  const desde = new Date(Date.now() - 45 * 864e5).toISOString();
  const { data, error } = await sb.from('aviso_envios').select('aviso_id,clave').not('listo_en', 'is', null).gte('ultimo', desde).limit(500);
  return new Set(error ? [] : (data ?? []).map((x: { aviso_id: string; clave: string }) => `${x.aviso_id}|${x.clave}`));
}
/** ¿anotaste algo hoy? (sin contar intereses ni rendimientos, como la base) */
export async function anotadoHoy(sb: SupabaseClient) {
  const h = new Date(); h.setHours(0, 0, 0, 0);
  const { data } = await sb.from('movimientos').select('id,categoria').gte('created_at', h.toISOString()).limit(20);
  return (data ?? []).some((m: { categoria: string | null }) => !['Intereses', 'Rendimientos'].includes(m.categoria || ''));
}
