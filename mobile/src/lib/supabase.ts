import 'react-native-url-polyfill/auto';
import { AppState } from 'react-native';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { AlmacenCifrado } from './almacen';
import type { Conexion } from './conexion';

/**
 * Cliente de Supabase para la app: el mismo proyecto que la web, con la sesión cifrada.
 * La seguridad la sigue poniendo la base: RLS + AAL2 (contraseña + código de 2 pasos).
 */
let actual: { url: string; cliente: SupabaseClient } | null = null;

export function cliente(c: Conexion): SupabaseClient {
  if (actual && actual.url === c.url) return actual.cliente;
  const sb = createClient(c.url, c.key, {
    auth: {
      storage: AlmacenCifrado,
      storageKey: 'colbily.sesion',
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
    },
  });
  actual = { url: c.url, cliente: sb };
  return sb;
}

// Renovar la sesión solo con la app abierta (recomendación de Supabase para React Native)
AppState.addEventListener('change', (estado) => {
  if (!actual) return;
  if (estado === 'active') actual.cliente.auth.startAutoRefresh();
  else actual.cliente.auth.stopAutoRefresh();
});
