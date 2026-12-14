import * as SecureStore from 'expo-secure-store';

/**
 * La conexión a TU Supabase (dirección + llave pública), igual que en la web (colbily.conexion).
 * Cada persona usa su propio proyecto: nada de esto va en el código ni en el repo.
 * Nunca se acepta una llave secreta (service_role / sb_secret_): la app la rechaza.
 */
export type Conexion = { url: string; key: string };
const CLAVE = 'colbily.conexion';

function base64Url(s: string): string {
  s = s.replace(/-/g, '+').replace(/_/g, '/');
  while (s.length % 4) s += '=';
  return globalThis.atob ? globalThis.atob(s) : '';
}

/** Igual que llaveSecreta() en index.html: devuelve el tipo si la llave NO es pública. */
export function llaveSecreta(k: string): string | null {
  k = String(k || '').trim();
  if (/^sb_secret_/i.test(k)) return 'secret';
  try {
    const p = JSON.parse(base64Url(k.split('.')[1] || ''));
    if (p.role && p.role !== 'anon') return String(p.role);
  } catch {}
  return null;
}

export function validarConexion(url: string, key: string): string | null {
  url = url.trim().replace(/\/+$/, '');
  key = key.trim();
  if (!/^https:\/\/[^\s/]+$/.test(url)) return 'La dirección debe ser como https://xxxx.supabase.co';
  if (!key) return 'Falta la llave pública';
  const sec = llaveSecreta(key);
  if (sec) return `Esa es una llave SECRETA (${sec}). Usa la llave pública (anon / publishable).`;
  return null;
}

export async function leerConexion(): Promise<Conexion | null> {
  try {
    const c = JSON.parse((await SecureStore.getItemAsync(CLAVE)) || 'null');
    if (!c?.url || !c?.key || validarConexion(c.url, c.key)) return null;
    return c;
  } catch {
    return null;
  }
}

export async function guardarConexion(url: string, key: string): Promise<void> {
  await SecureStore.setItemAsync(CLAVE, JSON.stringify({ url: url.trim().replace(/\/+$/, ''), key: key.trim() }));
}

export async function borrarConexion(): Promise<void> {
  await SecureStore.deleteItemAsync(CLAVE);
}
