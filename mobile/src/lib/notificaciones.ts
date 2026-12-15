import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import type { SupabaseClient } from '@supabase/supabase-js';
import { planear, type Plan } from '@/core/avisos';
import { anotadoHoy, cargarAvisos, listos } from '@/data/avisos';
import { cargarCobros } from '@/data/cobros';
import type { Datos } from '@/data/tipos';

/**
 * Las notificaciones de COLBily en el teléfono: LOCALES (las programa el teléfono, sin servidor ni push de Apple,
 * que la cuenta gratis no permite). Se prenden o apagan por teléfono, como en la web ("en este aparato").
 * Cada vez que cambian tus datos se vuelven a programar las de los próximos días.
 */
const CLAVE = 'colbily.notif';
const CANAL = 'avisos';
export type Permiso = 'granted' | 'denied' | 'undetermined';

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

async function canal() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(CANAL, {
    name: 'Avisos de COLBily',
    // eslint-disable-next-line import/namespace -- el enum sí existe (export * en expo-notifications)
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 200, 100, 200],
  });
}
export async function permiso(): Promise<Permiso> {
  try { return (await Notifications.getPermissionsAsync()).status as Permiso; } catch { return 'undetermined'; }
}
export async function encendidas() {
  return (await AsyncStorage.getItem(CLAVE)) === '1' && (await permiso()) === 'granted';
}
/** prender en este teléfono: pide el permiso (la primera vez sale la pregunta del sistema) */
export async function activar(): Promise<{ ok: boolean; msg: string }> {
  await canal();
  let p = await Notifications.getPermissionsAsync();
  if (p.status !== 'granted' && p.canAskAgain !== false) p = await Notifications.requestPermissionsAsync();
  if (p.status !== 'granted') {
    return { ok: false, msg: p.status === 'denied'
      ? 'Bloqueaste las notificaciones. Actívalas en los ajustes del teléfono (Notificaciones › COLBily) y vuelve a tocar Activar.'
      : 'No se dio el permiso. Toca Activar otra vez y escoge “Permitir”.' };
  }
  await AsyncStorage.setItem(CLAVE, '1');
  return { ok: true, msg: 'Listo: este teléfono recibe los avisos ✓ Toca “Probar” para ver una.' };
}
export async function apagar() {
  await AsyncStorage.setItem(CLAVE, '0');
  await quitarProgramadas();
}
export async function probar() {
  await canal();
  await Notifications.scheduleNotificationAsync({
    content: { title: '🔔 COLBily', body: '¡Las notificaciones funcionan en este teléfono!', data: { colbily: 'prueba' } },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 3, channelId: CANAL },
  });
}
async function quitarProgramadas() {
  const L = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(L.filter((n) => (n.content.data as { colbily?: string })?.colbily === 'aviso').map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)));
}
/** quita las que quedaban de un aviso que ya marcaste listo */
export async function quitarDe(aviso_id: string, clave: string) {
  const L = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(L.filter((n) => { const x = n.content.data as { aviso_id?: string; clave?: string }; return x?.aviso_id === aviso_id && x?.clave === clave; })
    .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)));
  await Notifications.dismissAllNotificationsAsync().catch(() => {});
}

let corriendo: Promise<Plan[]> | null = null;
/** vuelve a programar las de los próximos días (si están prendidas en este teléfono) */
export async function reprogramar(sb: SupabaseClient, d: Datos, _forzar = false): Promise<Plan[]> {
  if (corriendo) return corriendo;
  corriendo = (async () => {
    try {
      if (!(await encendidas())) return [];
      const { avisos } = await cargarAvisos(sb);
      const quiereCobros = avisos.some((a) => a.tipo === 'cobros' && a.activo);
      const [L, C, hoy] = await Promise.all([listos(sb), quiereCobros ? cargarCobros(sb).catch(() => null) : Promise.resolve(null), anotadoHoy(sb)]);
      const P = planear(d, avisos, { C, anotadoHoy: hoy, listos: L });
      await canal();
      await quitarProgramadas();
      for (const x of P) {
        await Notifications.scheduleNotificationAsync({
          content: { title: x.titulo, body: x.cuerpo, data: { colbily: 'aviso', aviso_id: x.aviso_id, clave: x.clave, tipo: x.tipo, titulo: x.titulo, cuerpo: x.cuerpo } },
          trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: x.cuando, channelId: CANAL },
        });
      }
      return P;
    } catch (e) {
      console.warn('avisos:', e);
      return [];
    } finally { corriendo = null; }
  })();
  return corriendo;
}
/** las que están programadas ahora (para mostrar "las próximas") */
export async function programadas() {
  const L = await Notifications.getAllScheduledNotificationsAsync();
  return L.filter((n) => (n.content.data as { colbily?: string })?.colbily === 'aviso')
    .map((n) => ({ titulo: n.content.title ?? '', cuando: fechaDe(n.trigger) }))
    .filter((x): x is { titulo: string; cuando: Date } => !!x.cuando)
    .sort((a, b) => a.cuando.getTime() - b.cuando.getTime());
}
function fechaDe(t: unknown): Date | null {
  const x = t as { value?: number; date?: number | string; type?: string } | null;
  if (!x) return null;
  const v = x.value ?? x.date;
  return v != null ? new Date(v) : null;
}
