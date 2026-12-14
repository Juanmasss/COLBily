import { useCallback, useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import type { SupabaseClient } from '@supabase/supabase-js';
import { Boton, Caja, Campo, Nota, Pantalla, Titulo } from '@/components/ui';
import { borrarConexion, guardarConexion, leerConexion, validarConexion, type Conexion } from '@/lib/conexion';
import { cliente } from '@/lib/supabase';
import { money } from '@/core/pesos';
import { C } from '@/theme/colores';

/**
 * Prueba 1: entrar a TU Supabase desde la app, con los mismos pasos de la web
 * (correo + contraseña + código de 2 pasos = AAL2) y LEER datos. No escribe nada.
 */
type Lectura = { version: string; cuentas: { nombre: string; tipo: string }[]; movimientos: number | null };

export default function PruebaSupabase() {
  const [conx, setConx] = useState<Conexion | null>(null);
  const [url, setUrl] = useState('');
  const [key, setKey] = useState('');
  const [correo, setCorreo] = useState('');
  const [clave, setClave] = useState('');
  const [codigo, setCodigo] = useState('');
  const [paso, setPaso] = useState<'conexion' | 'entrar' | 'codigo' | 'adentro'>('conexion');
  const [msg, setMsg] = useState<{ t: string; tono: 'normal' | 'bien' | 'mal' } | null>(null);
  const [antes, setAntes] = useState<string | null>(null);
  const [datos, setDatos] = useState<Lectura | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [recuperada, setRecuperada] = useState(false);

  const sb = conx ? cliente(conx) : null;

  const leer = useCallback(async (s: SupabaseClient) => {
    const info = await s.rpc('colbily_info');
    const ctas = await s.from('cuentas').select('nombre,tipo').is('borrada_en', null).order('orden');
    const movs = await s.from('movimientos').select('id', { count: 'exact', head: true });
    if (info.error || ctas.error) throw new Error((info.error || ctas.error)!.message);
    setDatos({
      version: String((info.data as { version?: number })?.version ?? '?'),
      cuentas: ctas.data ?? [],
      movimientos: movs.count ?? null,
    });
  }, []);

  // Al abrir: ¿ya hay conexión y sesión guardadas (cifradas)?
  useEffect(() => {
    (async () => {
      const c = await leerConexion();
      if (!c) return;
      setConx(c);
      const s = cliente(c);
      const { data } = await s.auth.getSession();
      if (!data.session) { setPaso('entrar'); return; }
      const aal = await s.auth.mfa.getAuthenticatorAssuranceLevel();
      if (aal.data?.currentLevel === 'aal2') {
        setRecuperada(true);
        setPaso('adentro');
        await leer(s);
      } else setPaso('codigo');
    })().catch((e) => setMsg({ t: String(e?.message ?? e), tono: 'mal' }));
  }, [leer]);

  const guardar = async () => {
    const err = validarConexion(url, key);
    if (err) return setMsg({ t: err, tono: 'mal' });
    await guardarConexion(url, key);
    setConx(await leerConexion());
    setMsg(null);
    setPaso('entrar');
  };

  const entrar = async () => {
    if (!sb) return;
    setOcupado(true); setMsg(null);
    try {
      const r = await sb.auth.signInWithPassword({ email: correo.trim(), password: clave });
      if (r.error) throw r.error;
      setClave('');
      // Prueba de seguridad: con solo la contraseña (AAL1) la base NO debe mostrar nada
      const a = await sb.from('cuentas').select('id', { count: 'exact', head: true });
      setAntes(a.error ? `bloqueado (${a.error.message})` : `${a.count ?? 0} cuentas visibles`);
      const aal = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
      if (aal.data?.nextLevel === 'aal2' && aal.data.currentLevel !== 'aal2') setPaso('codigo');
      else { setPaso('adentro'); await leer(sb); }
    } catch (e) {
      setMsg({ t: 'No se pudo entrar: ' + String((e as Error).message ?? e), tono: 'mal' });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally { setOcupado(false); }
  };

  const verificar = async () => {
    if (!sb) return;
    setOcupado(true); setMsg(null);
    try {
      const lf = await sb.auth.mfa.listFactors();
      const f = (lf.data?.totp ?? []).find((x) => x.status === 'verified');
      if (!f) throw new Error('Tu cuenta no tiene configurados los 2 pasos (configúralos en la web).');
      const r = await sb.auth.mfa.challengeAndVerify({ factorId: f.id, code: codigo.trim() });
      if (r.error) throw r.error;
      setCodigo('');
      setPaso('adentro');
      await leer(sb);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (e) {
      setMsg({ t: 'Código no válido: ' + String((e as Error).message ?? e), tono: 'mal' });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally { setOcupado(false); }
  };

  const salir = async () => {
    if (sb) await sb.auth.signOut();
    setDatos(null); setAntes(null); setRecuperada(false); setPaso('entrar');
  };

  const olvidar = async () => {
    await salir();
    await borrarConexion();
    setConx(null); setUrl(''); setKey(''); setPaso('conexion');
  };

  return (
    <Pantalla titulo="Prueba: Supabase">
      <Nota>Entra con tu cuenta de COLBily, igual que en la web. Esta prueba solo LEE: no cambia nada de tu base.</Nota>

      {paso === 'conexion' && (
        <Caja>
          <Titulo>1. Tu Supabase</Titulo>
          <Nota>Los mismos datos que pusiste en la web (Supabase › Project Settings › API). Solo la llave PÚBLICA.</Nota>
          <Campo etiqueta="Dirección (Project URL)" value={url} onChangeText={setUrl} placeholder="https://xxxx.supabase.co" keyboardType="url" />
          <Boton tipo="borde" texto="Pegar dirección" onPress={async () => setUrl(await Clipboard.getStringAsync())} />
          <Campo etiqueta="Llave pública (anon / publishable)" value={key} onChangeText={setKey} placeholder="sb_publishable_… o eyJ…" />
          <Boton tipo="borde" texto="Pegar llave" onPress={async () => setKey(await Clipboard.getStringAsync())} />
          <Boton texto="Guardar conexión" onPress={guardar} />
        </Caja>
      )}

      {paso === 'entrar' && (
        <Caja>
          <Titulo>2. Entrar</Titulo>
          <Nota>Conectado a {conx?.url.replace('https://', '')}</Nota>
          <Campo etiqueta="Correo" value={correo} onChangeText={setCorreo} keyboardType="email-address" textContentType="username" autoComplete="email" />
          <Campo etiqueta="Contraseña" value={clave} onChangeText={setClave} secureTextEntry textContentType="password" autoComplete="password" />
          <Boton texto="Entrar" onPress={entrar} ocupado={ocupado} desactivado={!correo || !clave} />
          <Boton tipo="peligro" texto="Cambiar de Supabase" onPress={olvidar} />
        </Caja>
      )}

      {paso === 'codigo' && (
        <Caja>
          <Titulo>3. Código de 2 pasos</Titulo>
          {antes && <Nota tono={antes.startsWith('0 ') || antes.startsWith('bloqueado') ? 'bien' : 'mal'}>Con solo la contraseña la base muestra: {antes}. {antes.startsWith('0 ') || antes.startsWith('bloqueado') ? '✓ Correcto: sin el código no se ve nada.' : '⚠ Debería ser 0.'}</Nota>}
          <Campo etiqueta="Código de tu app de autenticación" value={codigo} onChangeText={setCodigo} keyboardType="number-pad" maxLength={6} textContentType="oneTimeCode" autoComplete="one-time-code" />
          <Boton texto="Verificar" onPress={verificar} ocupado={ocupado} desactivado={codigo.trim().length !== 6} />
        </Caja>
      )}

      {paso === 'adentro' && (
        <Caja>
          <Titulo>✓ Adentro (AAL2)</Titulo>
          {recuperada && <Nota tono="bien">✓ Sesión recuperada al abrir la app: estaba guardada cifrada en el teléfono.</Nota>}
          {antes && <Nota tono="bien">Antes del código: {antes}.</Nota>}
          {!datos ? <Nota>Leyendo…</Nota> : (
            <>
              <Nota>Base COLBily versión {datos.version} · {datos.movimientos ?? '?'} movimientos</Nota>
              {datos.cuentas.map((c) => (
                <View key={c.nombre} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text style={{ color: C.texto, fontSize: 15 }}>{c.nombre}</Text>
                  <Text style={{ color: C.suave, fontSize: 14 }}>{c.tipo}</Text>
                </View>
              ))}
              <Nota>Ejemplo de formato: {money(1019916.64)}</Nota>
            </>
          )}
          <Nota>Cierra la app del todo y vuelve a entrar aquí: si sale «Sesión recuperada», la sesión cifrada funciona.</Nota>
          <Boton tipo="borde" texto="Leer otra vez" onPress={() => sb && leer(sb).catch((e) => setMsg({ t: String(e.message), tono: 'mal' }))} />
          <Boton tipo="peligro" texto="Cerrar sesión" onPress={salir} />
        </Caja>
      )}

      {msg && <Nota tono={msg.tono}>{msg.t}</Nota>}
    </Pantalla>
  );
}
