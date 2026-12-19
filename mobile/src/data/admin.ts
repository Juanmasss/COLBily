import type { SupabaseClient } from '@supabase/supabase-js';
import type { planBolsillo, planCuadrar, planCuenta, planPasar } from '@/core/admin';
import { textoError } from '@/core/movs';

/** Cuentas, bolsillos y cuadrar en la base: las mismas funciones (RPC) y tablas que usa la web. */
type Ok<T extends (...a: never[]) => unknown> = Extract<ReturnType<T>, { ok: true }>;

export async function guardarCuenta(sb: SupabaseClient, p: Ok<typeof planCuenta>, id0: string | null): Promise<string> {
  const { data, error } = await sb.rpc('guardar_cuenta', p.cuentaP);
  if (error) throw new Error(error.message);
  const id = id0 ?? (data as string);
  if (p.intereses) {
    const r = await sb.from('cuentas').update(p.intereses).eq('id', id);
    if (r.error) throw new Error('La cuenta se guardó, pero los intereses no: ' + textoError(r.error));
  }
  if (p.pago) {
    const r = await sb.from('cuentas').update(p.pago).eq('id', id);
    if (r.error) throw new Error('La tarjeta se guardó, pero el día de pago no: ' + textoError(r.error));
  }
  if (p.monedas) {
    const r = await sb.rpc('guardar_monedas', { p_cuenta: id, ...p.monedas });
    if (r.error) throw new Error('La cuenta se guardó, pero las monedas no: ' + textoError(r.error));
  }
  return id;
}
const rpc = async (sb: SupabaseClient, f: string, args: Record<string, unknown>, pre = '') => {
  const { error } = await sb.rpc(f, args);
  if (error) throw new Error(pre + error.message);
};
export const borrarCuenta = (sb: SupabaseClient, id: string) => rpc(sb, 'borrar_cuenta', { p_id: id });
export const restaurarCuenta = (sb: SupabaseClient, id: string) => rpc(sb, 'restaurar_cuenta', { p_id: id }, 'No se pudo recuperar: ');
export const ordenarCuentas = (sb: SupabaseClient, ids: string[]) => rpc(sb, 'ordenar_cuentas', { p_ids: ids }, 'No se pudo guardar el orden: ');
export const guardarBolsillo = (sb: SupabaseClient, p: Ok<typeof planBolsillo>) => rpc(sb, 'guardar_bolsillo', p.params);
export const borrarBolsillo = (sb: SupabaseClient, id: string) => rpc(sb, 'borrar_bolsillo', { p_id: id });
export const restaurarBolsillo = (sb: SupabaseClient, id: string) => rpc(sb, 'restaurar_bolsillo', { p_id: id }, 'No se pudo recuperar: ');
export const pasarPlata = (sb: SupabaseClient, p: Ok<typeof planPasar>) => rpc(sb, 'mover_bolsillo', p.params);
export const contarMonedas = (sb: SupabaseClient, on: boolean) => rpc(sb, 'contar_monedas', { p_on: on }, 'No se guardó: ');

/** cuadrar: todo junto, como la web (Promise.all de upserts) */
export async function cuadrar(sb: SupabaseClient, p: ReturnType<typeof planCuadrar>) {
  const ops = [];
  if (p.billetes.length) ops.push(sb.from('billetera_inicial').upsert(p.billetes, { onConflict: 'cuenta,denominacion' }));
  if (p.monedas.length) ops.push(sb.from('monedero_inicial').upsert(p.monedas, { onConflict: 'cuenta,denominacion' }));
  for (const s of p.iniciales) ops.push(sb.from('saldos_iniciales').upsert(s));
  const r = await Promise.all(ops);
  if (r.some((x) => x.error)) throw new Error('No se guardó');
}
