import { useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { DatosCobros } from '@/core/cobros';
import { autoSiToca, cargarCobros } from '@/data/cobros';

/**
 * Lo de Cobros, compartido entre la página y sus hojas (persona, grupo, lista, marcar pagado):
 * los datos, la lista que se está viendo (se recuerda, como "finanzas.cobl" en la web) y el mes.
 */
type Estado = { C: DatosCobros | null; error: string | null; cobl: string | null; mes: Date; cargando: boolean };
const hoy = new Date();
let E: Estado = { C: null, error: null, cobl: null, mes: new Date(hoy.getFullYear(), hoy.getMonth(), 1), cargando: false };
const subs = new Set<() => void>();
const poner = (x: Partial<Estado>) => { E = { ...E, ...x }; subs.forEach((f) => f()); };
AsyncStorage.getItem('colbily.cobl').then((v) => { if (v) poner({ cobl: v }); }).catch(() => {});

export function useCobros() {
  return useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => E);
}
export async function recargarCobros(sb: SupabaseClient) {
  poner({ cargando: true });
  try {
    const C = await cargarCobros(sb);
    poner({ C, error: null, cargando: false });
    if (await autoSiToca(sb, C)) poner({ C: await cargarCobros(sb) });
  } catch (e) { poner({ error: (e as Error).message, cargando: false }); }
}
export function verLista(id: string | null) {
  poner({ cobl: id });
  AsyncStorage.setItem('colbily.cobl', id ?? '').catch(() => {});
}
export const moverMes = (n: number) => poner({ mes: new Date(E.mes.getFullYear(), E.mes.getMonth() + n, 1) });
/** lo último escogido al marcar pagado (la web lo recuerda mientras está abierta) */
export const ultimoCobro: { cuenta?: string | null; tc?: string | null } = {};
