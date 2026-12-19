import { useState } from 'react';
import { Alert, Image, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useApp } from '@/estado/app';
import { codigoBizOk, MARCA } from '@/core/edicion';
import { guardarConfig } from '@/data/apariencia';
import { escogerLogo } from '@/lib/logo';
import { Boton, Etiqueta, Mensaje, Tarjeta, Texto } from '@/ui/base';
import { campo } from '@/ui/form';

const LOGO = require('@/assets/images/logo.png');

/**
 * Apariencia de Ajustes (como la web): cómo se ve el saludo, COLBily Business (código, logo y nombre de la app)
 * y tu nombre. Se guarda en tu base: sale igual en la web y en tus otros aparatos.
 */
export function Apariencia() {
  const { sb, datos: d, recargar, tema: t } = useApp();
  const ap = d?.apariencia, biz = ap?.edicion === 'business';
  const [app, setApp] = useState(ap?.app_nombre ?? '');
  const [u, setU] = useState(ap?.usuario_nombre ?? '');
  const [logo, setLogo] = useState<string | null | undefined>(undefined);   // undefined: sin cambiar; null: volver al original
  const [cod, setCod] = useState('');
  const [msg, setMsg] = useState<{ t: string; tono: 'bien' | 'mal' } | null>(null);
  const [ocupado, setOcupado] = useState('');
  if (!d || !ap) return null;
  const verLogo = biz ? (logo === undefined ? ap.logo : logo) : null;
  const hacer = async (cual: string, f: () => Promise<void>) => { setOcupado(cual); setMsg(null); try { await f(); } catch (e) { setMsg({ t: (e as Error).message, tono: 'mal' }); } finally { setOcupado(''); } };

  const activar = () => hacer('biz', async () => {
    if (!(await codigoBizOk(cod))) { setMsg({ t: 'Ese código no es válido. Revísalo e inténtalo de nuevo.', tono: 'mal' }); return; }
    if (!sb) return;
    await guardarConfig(sb, { edicion: 'business' }); await recargar();
    setCod(''); Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setMsg({ t: 'Business activado ✓ · ponle nombre y logo a tu app.', tono: 'bien' });
  });
  const quitar = () => Alert.alert('¿Volver a COLBily personal?', 'La app vuelve a llamarse COLBily con su logo. Tu nombre y tu logo quedan guardados.', [
    { text: 'Cancelar', style: 'cancel' },
    { text: 'Volver', onPress: () => hacer('quitar', async () => { if (!sb) return; await guardarConfig(sb, { edicion: 'personal' }); await recargar(); setMsg({ t: 'Listo: la app es COLBily personal otra vez.', tono: 'bien' }); }) },
  ]);
  const subir = () => hacer('logo', async () => { const x = await escogerLogo(); if (x) { setLogo(x); setMsg({ t: 'Así se ve · toca Guardar para dejarlo', tono: 'bien' }); } });
  const guardar = () => hacer('guardar', async () => {
    if (!sb) return;
    const fila: Record<string, unknown> = biz ? { app_nombre: app.trim() || ap.app_nombre || MARCA, usuario_nombre: u.trim() } : { usuario_nombre: u.trim() };
    if (biz && logo !== undefined) { fila.logo = logo; fila.logo_v = logo ? new Date().toISOString() : null; }
    await guardarConfig(sb, fila); await recargar(); setLogo(undefined);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setMsg({ t: 'Guardado ✓ · sale igual en la web y en tus otros aparatos.', tono: 'bien' });
  });

  return (
    <>
      <Texto tono="suave2" tam={13} peso="700" estilo={{ marginTop: 8 }}>APARIENCIA · SE GUARDA PARA TODOS TUS APARATOS</Texto>
      <Tarjeta estilo={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Image source={verLogo ? { uri: verLogo } : LOGO} style={{ width: 56, height: 56, borderRadius: 15 }} />
        <View style={{ flex: 1 }}>
          <Texto peso="800" tam={17}>{biz ? app.trim() || ap.app_nombre || MARCA : MARCA}</Texto>
          <Texto tono="suave" tam={14}>Hola, <Texto peso="700" tam={14}>{u.trim() || '…'}</Texto></Texto>
        </View>
      </Tarjeta>
      {!biz ? (
        <Tarjeta estilo={{ gap: 8 }}>
          <Texto tam={13} tono="suave"><Texto tam={13} peso="700">COLBily Business</Texto> · Si tu empresa tiene licencia, activa Business con tu código para ponerle a la app tu nombre y tu logo.</Texto>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TextInput value={cod} onChangeText={setCod} placeholder="Código Business" placeholderTextColor={t.tenue} autoCapitalize="characters" autoCorrect={false}
              selectionColor={t.a1} cursorColor={t.a1} style={{ ...campo(t), paddingVertical: 11 }} />
            <Boton tipo="tonal" texto="Activar" ocupado={ocupado === 'biz'} desactivado={!cod.trim()} onPress={activar} />
          </View>
        </Tarjeta>
      ) : (
        <>
          <Tarjeta estilo={{ gap: 8 }}>
            <Texto tam={13} tono="suave"><Texto tam={13} peso="700">Business activo</Texto> · la app lleva tu nombre y tu logo.</Texto>
            <Boton tipo="tonal" texto="Volver a COLBily personal" ocupado={ocupado === 'quitar'} onPress={quitar} />
          </Tarjeta>
          <Tarjeta estilo={{ gap: 8 }}>
            <Etiqueta>Logo</Etiqueta>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Boton tipo="tonal" texto="📷 Subir otra imagen" estilo={{ flex: 1 }} ocupado={ocupado === 'logo'} onPress={subir} />
              <Boton tipo="tonal" texto="Volver al original" estilo={{ flex: 1 }} onPress={() => { setLogo(null); setMsg({ t: 'Así se ve · toca Guardar para dejarlo', tono: 'bien' }); }} />
            </View>
            <Texto tono="suave" tam={12}>Se recorta cuadrada desde el centro y se achica para que cargue rápido.</Texto>
          </Tarjeta>
        </>
      )}
      <Tarjeta estilo={{ gap: 4 }}>
        {biz && <>
          <Etiqueta>Nombre de la app</Etiqueta>
          <TextInput value={app} onChangeText={setApp} maxLength={40} placeholder="Nombre de tu empresa" placeholderTextColor={t.tenue}
            selectionColor={t.a1} cursorColor={t.a1} style={{ ...campo(t), flex: undefined, paddingVertical: 12 }} />
        </>}
        <Etiqueta>Tu nombre (para el saludo)</Etiqueta>
        <TextInput value={u} onChangeText={setU} maxLength={30} placeholder="Tu nombre" placeholderTextColor={t.tenue} autoComplete="given-name"
          selectionColor={t.a1} cursorColor={t.a1} style={{ ...campo(t), flex: undefined, paddingVertical: 12 }} />
      </Tarjeta>
      {msg && <Mensaje tono={msg.tono} texto={msg.t} />}
      <Boton texto={biz ? 'Guardar logo y nombres' : 'Guardar mi nombre'} ocupado={ocupado === 'guardar'} onPress={guardar} />
    </>
  );
}

/** Tu base y el tutorial (lo último de Ajustes en la web) */
export function TuBase() {
  const { conexion, salir } = useApp();
  const verTutorial = () => {
    Haptics.selectionAsync();
    router.push({ pathname: '/bienvenida', params: { repaso: '1' } });
  };
  return (
    <>
      <Texto tono="suave2" tam={13} peso="700" estilo={{ marginTop: 8 }}>TU BASE DE DATOS</Texto>
      <Tarjeta estilo={{ gap: 8 }}>
        <Texto tono="suave" tam={13}>Tus datos están en tu propio proyecto de Supabase{conexion ? ` (${conexion.url.replace('https://', '')})` : ''}.</Texto>
        <Boton tipo="tonal" texto="🧭 Ver el tutorial otra vez" onPress={verTutorial} />
        <Boton tipo="tonal" texto="📖 Cómo funciona la app" onPress={() => router.push('/ayuda')} />
        <Boton tipo="peligro" texto="🔒 Cerrar sesión" onPress={() => Alert.alert('¿Cerrar sesión en este teléfono?', 'Para volver a entrar necesitas tu correo, tu contraseña y el código de 2 pasos.', [
          { text: 'Cancelar', style: 'cancel' }, { text: 'Cerrar sesión', style: 'destructive', onPress: () => { salir(); } }])} />
      </Tarjeta>
    </>
  );
}
