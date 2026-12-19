import type { SupabaseClient } from '@supabase/supabase-js';
import type { Onboarding } from '@/core/tutorial';
import { textoError } from '@/core/movs';

/** Lo de config (una sola fila, id 1): nombres, logo, edición y el primer uso. Se ve igual en la web. */
const upd = async (sb: SupabaseClient, fila: Record<string, unknown>) => {
  const { error } = await sb.from('config').update(fila).eq('id', 1);
  if (error) throw new Error(textoError(error));
};
export const guardarConfig = upd;
export async function leerOnboarding(sb: SupabaseClient): Promise<Onboarding | null> {
  const { data, error } = await sb.from('config').select('onboarding').eq('id', 1).maybeSingle();
  if (error || !data) return null;           // una base sin la columna: no se muestra el primer uso
  return (data as { onboarding: Onboarding | null }).onboarding ?? {};
}
export async function guardarOnboarding(sb: SupabaseClient, ob: Onboarding) {
  await upd(sb, { onboarding: ob });
}
