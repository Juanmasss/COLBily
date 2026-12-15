import type { SupabaseClient } from '@supabase/supabase-js';
import { LISTA_SUBS, type DatosCobros, type Grupo, type Lista, type Pago, type Persona, type Servicio } from '@/core/cobros';
import { textoError } from '@/core/movs';

/** Cobros en la base: las mismas tablas y funciones (RPC) que usa la web. */
export async function cargarCobros(sb: SupabaseClient): Promise<DatosCobros> {
  const [per, svc, pag, cl, cg, av] = await Promise.all([
    sb.from('personas').select('*').order('dia_cobro').order('orden'),
    sb.from('servicios_persona').select('*'),
    sb.from('pagos_suscripcion').select('*'),
    sb.from('cobro_listas').select('*').order('orden'),
    sb.from('cobro_grupos').select('*').order('orden'),
    sb.from('avisos').select('id').limit(1),
  ]);
  const err = [per, svc, pag].find((x) => x.error);
  if (err) throw new Error('No se pudieron cargar los cobros');
  const personas = (per.data ?? []) as Persona[];
  const ok = !cl.error && !cg.error;
  let listas = (ok ? cl.data : []) as Lista[], grupos = (ok ? cg.data : []) as Grupo[];
  if (!ok) {   // una base sin listas: la de siempre con un grupo por día de cobro
    listas = [{ id: LISTA_SUBS, nombre: 'Suscripciones', tipo: 'ingreso', categoria: 'Cobro suscripciones', icono: '📺', orden: 1 }];
    grupos = [...new Set(personas.map((p) => p.dia_cobro))].sort((a, b) => Number(a) - Number(b))
      .map((dd, i) => ({ id: 'dia' + dd, lista_id: LISTA_SUBS, nombre: `Día ${dd} del mes`, dia: Number(dd), orden: i + 1 }));
    personas.forEach((p) => { p.lista_id = LISTA_SUBS; p.grupo_id = 'dia' + p.dia_cobro; });
  }
  return {
    listas, grupos, personas,
    servicios: ((svc.data ?? []) as Servicio[]).map((s) => ({ ...s, monto: Number(s.monto) })),
    pagos: ((pag.data ?? []) as Pago[]).map((p) => ({ ...p, monto: Number(p.monto) })),
    ok, v5: !av.error,
  };
}
const nada = (e: { message?: string } | null, pre: string) => { if (e) throw new Error(pre + (e.message || '')); };

/** marcar pagado: el movimiento y los meses; si los meses fallan, el movimiento se quita */
export async function guardarCobro(sb: SupabaseClient, fila: Record<string, unknown>, pagos: { persona_id: string; mes: string; monto: number }[]) {
  const { data: mv, error } = await sb.from('movimientos').insert(fila).select().single();
  nada(error, 'No se pudo registrar: ');
  const r = await sb.from('pagos_suscripcion').insert(pagos.map((x) => ({ ...x, movimiento_id: mv.id })));
  if (r.error) { await sb.from('movimientos').delete().eq('id', mv.id); throw new Error('No se pudo marcar: ' + r.error.message); }
}
/** desmarcar: con movimiento, se borran sus meses y el movimiento; sin movimiento, solo ese mes */
export async function quitarCobro(sb: SupabaseClient, ex: Pago) {
  if (ex.movimiento_id) {
    await sb.from('pagos_suscripcion').delete().eq('movimiento_id', ex.movimiento_id);
    await sb.from('movimientos').delete().eq('id', ex.movimiento_id);
  } else await sb.from('pagos_suscripcion').delete().eq('id', ex.id);
}
export async function guardarPersona(sb: SupabaseClient, id0: string | null, rpc: { fn: string; args: Record<string, unknown> }, cambios: Record<string, unknown> | null, auto: boolean) {
  const { data, error } = await sb.rpc(rpc.fn, rpc.args);
  nada(error, 'No se pudo guardar: ');
  const id = id0 || (data as string);
  if (cambios && id) {
    const r = await sb.from('personas').update(cambios).eq('id', id);
    if (r.error) throw new Error('Se guardó, pero no el día o el "marcar solo": ' + textoError(r.error));
    if (auto) await sb.rpc('cobros_auto_ejecutar');          // si ya le tocaba hoy, que se marque ya
  }
}
export async function quitarPersona(sb: SupabaseClient, id: string, baja: string) {
  const { error } = await sb.from('personas').update({ activo: false, baja_mes: baja }).eq('id', id);
  nada(error, 'No se pudo quitar: ');
}
export const guardarGrupo = async (sb: SupabaseClient, args: Record<string, unknown>) => { const { error } = await sb.rpc('guardar_grupo', args); nada(error, ''); };
export const borrarGrupo = async (sb: SupabaseClient, id: string) => { const { error } = await sb.rpc('borrar_grupo', { p_id: id }); nada(error, ''); };
export async function guardarLista(sb: SupabaseClient, args: Record<string, unknown>): Promise<string | null> {
  const { data, error } = await sb.rpc('guardar_lista', args); nada(error, ''); return (data as string) ?? null;
}
export const borrarLista = async (sb: SupabaseClient, id: string) => { const { error } = await sb.rpc('borrar_lista', { p_id: id }); nada(error, ''); };
export const restaurarLista = async (sb: SupabaseClient, id: string) => { const { error } = await sb.rpc('restaurar_lista', { p_id: id }); nada(error, 'No se pudo recuperar: '); };
/** si la base no tiene cron, los "marcar solo" se hacen al abrir (cada 10 minutos como mucho) */
let AUTO_T = 0;
export async function autoSiToca(sb: SupabaseClient, C: DatosCobros) {
  if (!C.v5 || !C.personas.some((p) => p.auto_cuenta) || Date.now() - AUTO_T < 6e5) return false;
  AUTO_T = Date.now();
  const { data, error } = await sb.rpc('cobros_auto_ejecutar');
  return !error && Number(data) > 0;
}
