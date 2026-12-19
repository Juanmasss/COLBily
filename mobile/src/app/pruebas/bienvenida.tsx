import { useEffect, useState } from 'react';
import { Image, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import * as LocalAuthentication from 'expo-local-authentication';
import * as Application from 'expo-application';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { C } from '@/theme/colores';
import { Tarjeta, hayLiquidGlass } from '@/components/Tarjeta';

/**
 * Pantalla de prueba de COLBily Mobile (fase 1).
 * Sirve para comprobar que la app abre, que lo nativo funciona (vibración, Face ID / huella,
 * Liquid Glass) y que los cambios de JavaScript llegan al teléfono con Fast Refresh.
 */
export default function Bienvenida() {
  const ins = useSafeAreaInsets();
  const [toques, setToques] = useState(0);
  const [bio, setBio] = useState<string>('Revisando…');
  const [resultado, setResultado] = useState<string | null>(null);
  const [aperturas, setAperturas] = useState<number | null>(null);

  const ios = Platform.OS === 'ios';
  const nombreBio = ios ? 'Face ID' : 'huella o rostro';

  // Prueba de "actualizar sin perder datos": cuenta cuántas veces se abre la app y lo guarda
  // cifrado (Keychain en iPhone, Keystore en Android). Si al instalar una versión nueva el número
  // sigue subiendo, la actualización conservó los datos.
  useEffect(() => {
    (async () => {
      const antes = Number((await SecureStore.getItemAsync('colbily.aperturas')) ?? '0') || 0;
      await SecureStore.setItemAsync('colbily.aperturas', String(antes + 1));
      setAperturas(antes + 1);
    })().catch(() => setAperturas(-1));
  }, []);

  useEffect(() => {
    (async () => {
      const hw = await LocalAuthentication.hasHardwareAsync();
      const enr = await LocalAuthentication.isEnrolledAsync();
      const tipos = await LocalAuthentication.supportedAuthenticationTypesAsync();
      const cara = tipos.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION);
      const dedo = tipos.includes(LocalAuthentication.AuthenticationType.FINGERPRINT);
      if (!hw) setBio('Este teléfono no tiene biometría');
      else if (!enr) setBio('Hay biometría, pero no está configurada en el teléfono');
      else setBio([cara && 'rostro', dedo && 'huella'].filter(Boolean).join(' y ') + ' disponible');
    })().catch(() => setBio('No se pudo revisar'));
  }, []);

  const vibrar = async () => {
    setToques((n) => n + 1);
    if (ios) await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    else await Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Confirm);
  };

  const probarBio = async () => {
    setResultado(null);
    await Haptics.selectionAsync();
    const r = await LocalAuthentication.authenticateAsync({
      promptMessage: 'Entra a COLBily',
      cancelLabel: 'Cancelar',
      disableDeviceFallback: false,
    });
    if (r.success) {
      setResultado('✓ Listo, eres tú');
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } else {
      setResultado('No se pudo: ' + ('error' in r ? r.error : 'cancelado'));
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    }
  };

  const variante = (Constants.expoConfig?.extra as { variante?: string } | undefined)?.variante ?? '—';

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: C.fondo }}
      contentContainerStyle={[s.cont, { paddingTop: ins.top + 32, paddingBottom: ins.bottom + 32 }]}
    >
      <View style={s.halo} />
      <Image source={require('@/assets/images/logo.png')} style={s.logo} accessibilityLabel="Logo de COLBily" />
      <Text style={s.titulo}>COLBily</Text>
      <Text style={s.lema}>Tus finanzas, ahora en tu {ios ? 'iPhone' : 'Android'}.</Text>

      <Pressable onPress={vibrar} style={({ pressed }) => [s.boton, pressed && s.presionado]}>
        <Text style={s.botonTx}>Probar vibración</Text>
      </Pressable>
      {toques > 0 && <Text style={s.nota}>Vibró {toques} {toques === 1 ? 'vez' : 'veces'}</Text>}

      <Pressable onPress={probarBio} style={({ pressed }) => [s.boton2, pressed && s.presionado]}>
        <Text style={s.boton2Tx}>Probar {nombreBio}</Text>
      </Pressable>
      {resultado && <Text style={s.nota}>{resultado}</Text>}

      <Text style={s.seccion}>Pruebas antes de pasar COLBily completa</Text>
      {[
        ['/pruebas/supabase', '🔐 Entrar a mi Supabase (2 pasos)'],
        ['/pruebas/notificacion', '🔔 Notificación local'],
        ['/pruebas/excel', '📊 Exportar Excel'],
        ['/pruebas/grafica', '📈 Gráfica'],
      ].map(([ruta, texto]) => (
        <Pressable key={ruta} onPress={() => { Haptics.selectionAsync(); router.push(ruta as never); }} style={({ pressed }) => [s.prueba, pressed && s.presionado]}>
          <Text style={s.pruebaTx}>{texto}</Text>
          <Text style={s.flecha}>›</Text>
        </Pressable>
      ))}

      <Tarjeta style={s.info}>
        <Fila k="Plataforma" v={`${ios ? 'iOS' : 'Android'} ${Platform.Version}`} />
        <Fila k="Variante" v={variante === 'development' ? 'Dev (Metro)' : 'Release'} />
        <Fila k="Versión" v={`${Application.nativeApplicationVersion ?? '—'} (${Application.nativeBuildVersion ?? '—'})`} />
        <Fila k="Identificador" v={Application.applicationId ?? '—'} />
        <Fila k="Biometría" v={bio} />
        <Fila k="Veces abierta" v={aperturas == null ? '…' : aperturas < 0 ? 'No se pudo guardar' : String(aperturas)} />
        {ios && <Fila k="Liquid Glass" v={hayLiquidGlass ? 'Sí' : 'No disponible'} />}
      </Tarjeta>

      <Text style={s.pie}>Fase 1.5 · pruebas de riesgo (v0.2.0)</Text>
    </ScrollView>
  );
}

function Fila({ k, v }: { k: string; v: string }) {
  return (
    <View style={s.fila}>
      <Text style={s.k}>{k}</Text>
      <Text style={s.v} numberOfLines={2}>{v}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  cont: { alignItems: 'center', paddingHorizontal: 20 },
  halo: {
    position: 'absolute', top: 40, width: 260, height: 260, borderRadius: 130,
    backgroundColor: C.acento, opacity: 0.12,
  },
  logo: { width: 112, height: 112, borderRadius: 28, borderWidth: 1, borderColor: C.linea },
  titulo: { color: C.texto, fontSize: 40, fontWeight: '800', marginTop: 18, letterSpacing: -0.5 },
  lema: { color: C.suave2, fontSize: 16, marginTop: 6, marginBottom: 28, textAlign: 'center' },
  boton: {
    alignSelf: 'stretch', backgroundColor: C.acento, borderRadius: 16, paddingVertical: 16, alignItems: 'center',
  },
  botonTx: { color: C.sobreAcento, fontSize: 17, fontWeight: '700' },
  boton2: {
    alignSelf: 'stretch', borderRadius: 16, paddingVertical: 16, alignItems: 'center', marginTop: 12,
    borderWidth: 1.5, borderColor: C.acento,
  },
  boton2Tx: { color: C.acento, fontSize: 17, fontWeight: '700' },
  presionado: { opacity: 0.75, transform: [{ scale: 0.98 }] },
  nota: { color: C.suave2, marginTop: 8, fontSize: 14 },
  info: { alignSelf: 'stretch', marginTop: 28, gap: 10 },
  seccion: { alignSelf: 'flex-start', color: C.suave2, fontSize: 13, fontWeight: '700', marginTop: 28, marginBottom: 8, textTransform: 'uppercase', letterSpacing: 0.6 },
  prueba: {
    alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: C.tarjeta, borderWidth: 1, borderColor: C.linea, borderRadius: 14, paddingVertical: 14, paddingHorizontal: 16, marginBottom: 8,
  },
  pruebaTx: { color: C.texto, fontSize: 16, fontWeight: '600' },
  flecha: { color: C.suave, fontSize: 22 },
  fila: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  k: { color: C.suave, fontSize: 14 },
  v: { color: C.texto, fontSize: 14, fontWeight: '600', flexShrink: 1, textAlign: 'right' },
  pie: { color: C.suave, fontSize: 12, marginTop: 24 },
});
