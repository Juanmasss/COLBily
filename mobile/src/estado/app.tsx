import { createContext, startTransition, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { SupabaseClient } from '@supabase/supabase-js';
import { borrarConexion, guardarConexion, leerConexion, validarConexion, type Conexion } from '@/lib/conexion';
import { cliente } from '@/lib/supabase';
import { cargarDatos, ErrorCarga } from '@/data/cargar';
import type { Datos } from '@/data/tipos';
import { temaDe, type Tema } from '@/core/tema';
import { ponerSinCentavos } from '@/core/pesos';

/**
 * El estado de toda la app: la conexión a TU Supabase, la sesión (con los 2 pasos) y los datos.
 * Igual que la web: sin el código de 2 pasos (AAL2) la base no muestra nada (RLS).
 */
export type Fase = 'iniciando' | 'conexion' | 'entrar' | 'codigo' | 'adentro';

type Ctx = {
  fase: Fase;
  conexion: Conexion | null;
  sb: SupabaseClient | null;
  datos: Datos | null;
  error: string | null;
  cargando: boolean;
  tema: Tema;
  recargar: () => Promise<void>;
  ponerConexion: (url: string, key: string) => Promise<string | null>;
  olvidarConexion: () => Promise<void>;
  entrar: (correo: string, clave: string) => Promise<string | null>;
  verificar: (codigo: string) => Promise<string | null>;
  salir: () => Promise<void>;
  cambiarTema: (id: string) => Promise<string | null>;
  /** el botón ",00": true = los centavos se ocultan (solo al mostrar) */
  sinCentavos: boolean;
  cambiarCentavos: () => void;
};

const AppCtx = createContext<Ctx | null>(null);
const CLAVE_TEMA = 'colbily.tema';
const CLAVE_CENT = 'colbily.sincentavos';

export function AppProvider({ children }: { children: ReactNode }) {
  const [fase, setFase] = useState<Fase>('iniciando');
  const [conexion, setConexion] = useState<Conexion | null>(null);
  const [datos, setDatos] = useState<Datos | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);
  const [temaId, setTemaId] = useState<string>('principal');
  const [sinCentavos, setSinCentavos] = useState(false);
  const datosRef = useRef<Datos | null>(null);
  const sb = useMemo(() => (conexion ? cliente(conexion) : null), [conexion]);

  // la paleta guardada en el teléfono, para que la app abra ya con sus colores
  useEffect(() => {
    AsyncStorage.getItem(CLAVE_TEMA).then((t) => t && setTemaId(t)).catch(() => {});
    AsyncStorage.getItem(CLAVE_CENT).then((v) => { if (v === '1') { ponerSinCentavos(true); setSinCentavos(true); } }).catch(() => {});
  }, []);

  const recargar = useCallback(async () => {
    if (!sb) return;
    setCargando(true);
    try {
      const prev = datosRef.current;
      const d = await cargarDatos(sb, prev ? { v: prev.apariencia.logo_v, logo: prev.apariencia.logo } : undefined);
      datosRef.current = d;
      setDatos(d);
      setError(null);
      setTemaId(d.apariencia.tema);
      AsyncStorage.setItem(CLAVE_TEMA, d.apariencia.tema).catch(() => {});
    } catch (e) {
      setError(e instanceof ErrorCarga && e.sinInstalar
        ? 'Tu base no tiene la instalación de COLBily (sql/instalar.sql).'
        : 'No pudimos conectar con tu base. Revisa tu internet.');
    } finally {
      setCargando(false);
    }
  }, [sb]);

  // ¿en qué paso está la sesión?
  const revisarSesion = useCallback(async (s: SupabaseClient) => {
    const { data } = await s.auth.getSession();
    if (!data.session) return setFase('entrar');
    const aal = await s.auth.mfa.getAuthenticatorAssuranceLevel();
    if (aal.data?.currentLevel === 'aal2') setFase('adentro');
    else setFase('codigo');
  }, []);

  // al abrir: conexión guardada → sesión guardada (cifrada)
  useEffect(() => {
    (async () => {
      const c = await leerConexion();
      if (!c) return setFase('conexion');
      setConexion(c);
    })().catch(() => setFase('conexion'));
  }, []);

  useEffect(() => {
    if (!sb) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sincroniza con la sesión guardada en Supabase (externo)
    revisarSesion(sb).catch(() => setFase('entrar'));
    const { data } = sb.auth.onAuthStateChange((ev) => {
      if (ev === 'SIGNED_OUT') { datosRef.current = null; setDatos(null); setFase('entrar'); }
    });
    return () => data.subscription.unsubscribe();
  }, [sb, revisarSesion]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- al entrar se piden los datos a la base (externo)
    if (fase === 'adentro') recargar();
  }, [fase, recargar]);

  // al volver a la app (si pasó un rato), se actualiza sola: lo anotado en la web aparece aquí
  useEffect(() => {
    const s = AppState.addEventListener('change', (e) => {
      if (e === 'active' && fase === 'adentro' && Date.now() - (datosRef.current?.cargadoEn ?? 0) > 20000) recargar();
    });
    return () => s.remove();
  }, [fase, recargar]);

  const ctx: Ctx = {
    fase, conexion, sb, datos, error, cargando,
    tema: temaDe(temaId),
    recargar,
    async ponerConexion(url, key) {
      const e = validarConexion(url, key);
      if (e) return e;
      await guardarConexion(url, key);
      const c = await leerConexion();
      setConexion(c);
      setFase('entrar');
      return null;
    },
    async olvidarConexion() {
      if (sb) await sb.auth.signOut().catch(() => {});
      await borrarConexion();
      datosRef.current = null;
      setDatos(null);
      setConexion(null);
      setFase('conexion');
    },
    async entrar(correo, clave) {
      if (!sb) return 'Falta la conexión';
      const r = await sb.auth.signInWithPassword({ email: correo.trim(), password: clave });
      if (r.error) return r.error.message === 'Invalid login credentials' ? 'Correo o contraseña incorrectos' : r.error.message;
      await revisarSesion(sb);
      return null;
    },
    async verificar(codigo) {
      if (!sb) return 'Falta la conexión';
      const lf = await sb.auth.mfa.listFactors();
      const f = (lf.data?.totp ?? []).find((x) => x.status === 'verified');
      if (!f) return 'Tu cuenta no tiene configurados los 2 pasos. Configúralos primero en la web.';
      const r = await sb.auth.mfa.challengeAndVerify({ factorId: f.id, code: codigo.trim() });
      if (r.error) return 'Código no válido. Revisa que la hora del teléfono esté bien.';
      setFase('adentro');
      return null;
    },
    async salir() {
      if (sb) await sb.auth.signOut().catch(() => {});
      datosRef.current = null;
      setDatos(null);
      setFase('entrar');
    },
    async cambiarTema(id) {
      const antes = temaId;
      setTemaId(id);
      AsyncStorage.setItem(CLAVE_TEMA, id).catch(() => {});
      if (!sb) return null;
      const { error: e } = await sb.from('config').update({ tema: id }).eq('id', 1);
      if (e) { setTemaId(antes); return 'No se guardó la paleta: ' + e.message; }
      if (datosRef.current) datosRef.current = { ...datosRef.current, apariencia: { ...datosRef.current.apariencia, tema: id } };
      return null;
    },
    sinCentavos,
    cambiarCentavos() {
      const v = !sinCentavos;
      ponerSinCentavos(v);
      startTransition(() => setSinCentavos(v));   // repintar todo sin trabar el toque
      AsyncStorage.setItem(CLAVE_CENT, v ? '1' : '0').catch(() => {});
    },
  };
  return <AppCtx.Provider value={ctx}>{children}</AppCtx.Provider>;
}

export function useApp() {
  const c = useContext(AppCtx);
  if (!c) throw new Error('useApp fuera de AppProvider');
  return c;
}
export const useTema = () => useApp().tema;
