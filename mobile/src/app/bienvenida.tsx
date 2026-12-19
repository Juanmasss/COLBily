import { useState } from 'react';
import { Image, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { useApp } from '@/estado/app';
import { empezarTutorial } from '@/estado/tutorial';
import { codigoBizOk } from '@/core/edicion';
import { PALETAS } from '@/core/paletas';
import { temaDe } from '@/core/tema';
import { SETUP, type PasoSetup } from '@/core/tutorial';
import { guardarConfig, guardarOnboarding, leerOnboarding } from '@/data/apariencia';
import { escogerLogo } from '@/lib/logo';
import { Boton, Icono, IOS, Mensaje, Texto } from '@/ui/base';
import { campo } from '@/ui/form';

const LOGO = require('@/assets/images/logo.png');

/**
 * El primer uso (la pantalla #ini de la web): bienvenida, tu nombre, tu app (personal o Business) y tus colores;
 * después arranca el recorrido. Con ?repaso=1 es la vista previa de "Ver el tutorial otra vez": se ve todo igual,
 * pero no se guarda nada (así se puede ver sin crear una cuenta nueva).
 */
export default function Bienvenida() {
  const q = useLocalSearchParams<{ repaso?: string; paso?: string }>();
  const repaso = q.repaso === '1';
  const { sb, datos: d, recargar, cambiarTema, tema: t } = useApp();
  const ins = useSafeAreaInsets();
  const [paso, setPaso] = useState<PasoSetup>(SETUP.includes(q.paso as PasoSetup) ? (q.paso as PasoSetup) : 'bienvenida');
  const ap = d?.apariencia;
  const [nom, setNom] = useState(ap?.usuario_nombre ?? '');
  const [ed, setEd] = useState<'personal' | 'business'>(ap?.edicion === 'business' ? 'business' : 'personal');
  const [biz, setBiz] = useState(ap?.edicion === 'business');
  const [cod, setCod] = useState('');
  const [app, setApp] = useState(ap?.edicion === 'business' ? ap?.app_nombre ?? '' : '');
  const [logo, setLogo] = useState<string | null>(null);
  const [pal, setPal] = useState(t.id);
  const [msg, setMsg] = useState<{ t: string; tono: 'bien' | 'mal' } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const i = SETUP.indexOf(paso);

  /* en el primer uso se guarda en qué paso va (si cierra la app, sigue desde ahí) */
  const ir = async (p: PasoSetup | 'tour') => {
    setMsg(null);
    if (!repaso && sb) { const ob = (await leerOnboarding(sb)) ?? {}; await guardarOnboarding(sb, { ...ob, setup: p, ...(p === 'tour' ? { tour: 0 } : {}) }).catch(() => {}); }
    if (p === 'tour') { empezarTutorial({ repaso }); router.dismissTo('/'); return; }
    setPaso(p);
  };
  const sig = () => ir(i + 1 < SETUP.length ? SETUP[i + 1] : 'tour');
  const hacer = async (f: () => Promise<void>) => { setOcupado(true); try { await f(); } catch (e) { setMsg({ t: (e as Error).message || 'No pudimos guardar los cambios. Inténtalo de nuevo.', tono: 'mal' }); } finally { setOcupado(false); } };

  const okNombre = () => hacer(async () => {
    if (!nom.trim()) { setMsg({ t: 'Escribe cómo quieres que te llamemos.', tono: 'mal' }); return; }
    if (!repaso && sb) { await guardarConfig(sb, { usuario_nombre: nom.trim() }); await recargar(); }
    await sig();
  });
  const okEdicion = () => hacer(async () => {
    if (ed === 'personal') {
      if (biz && !repaso && sb) { await guardarConfig(sb, { edicion: 'personal' }); await recargar(); }
      await sig(); return;
    }
    if (!biz) {
      if (!(await codigoBizOk(cod))) { setMsg({ t: 'Ese código no es válido. Revísalo e inténtalo de nuevo.', tono: 'mal' }); return; }
      if (!repaso && sb) { await guardarConfig(sb, { edicion: 'business' }); await recargar(); }
      setBiz(true); setMsg({ t: 'Business activado ✓ · ponle nombre y logo a tu app.', tono: 'bien' }); return;
    }
    if (!app.trim()) { setMsg({ t: 'Escribe el nombre de tu app.', tono: 'mal' }); return; }
    if (!repaso && sb) {
      await guardarConfig(sb, { app_nombre: app.trim(), ...(logo ? { logo, logo_v: new Date().toISOString() } : {}) });
      await recargar();
    }
    await sig();
  });
  const escogerPal = async (id: string) => {
    Haptics.selectionAsync(); setPal(id);
    if (repaso) { setMsg({ t: `Colores: ${PALETAS.find((x) => x.id === id)?.n} (vista previa: no se guarda)`, tono: 'bien' }); return; }
    const e = await cambiarTema(id);
    setMsg(e ? { t: e, tono: 'mal' } : { t: `Colores: ${PALETAS.find((x) => x.id === id)?.n} ✓`, tono: 'bien' });
  };

  return (
    <View style={{ flex: 1, backgroundColor: t.fondo }}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 22, paddingTop: ins.top + 18, paddingBottom: ins.bottom + 30, gap: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          {SETUP.map((_, k) => <View key={k} style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: k <= i ? t.a1 : t.relleno2 }} />)}
          {repaso && <Pressable hitSlop={10} onPress={() => router.back()} style={{ marginLeft: 8 }}><Text style={{ color: t.acentoTexto, fontWeight: '700' }}>Salir</Text></Pressable>}
        </View>
        {repaso && <View style={{ backgroundColor: t.a1Suave, borderRadius: 12, padding: 10 }}><Texto tam={12.5}>👀 Vista previa del tutorial: puedes tocar todo, pero no se guarda nada.</Texto></View>}

        {paso === 'bienvenida' && <>
          <Image source={LOGO} style={{ width: 96, height: 96, borderRadius: 26, alignSelf: 'center', marginTop: 20 }} />
          <Text style={{ color: t.texto, fontSize: 30, fontWeight: '800', textAlign: 'center' }}>Bienvenido a COLBily</Text>
          <Text style={{ color: t.suave2, fontSize: 17, textAlign: 'center' }}>Toda tu plata en un solo lugar.</Text>
          <Text style={{ color: t.acentoTexto, fontSize: 12, letterSpacing: 2, fontWeight: '700', textAlign: 'center' }}>TU DINERO · TUS CUENTAS · TU CONTROL</Text>
          <Texto tono="suave" estilo={{ textAlign: 'center' }}>Ya conectaste tu base de datos y creaste tu cuenta segura. Ahora la personalizas y te mostramos cómo funciona cada parte.</Texto>
          <Boton texto="Empezar" onPress={sig} />
        </>}

        {paso === 'nombre' && <>
          <Text style={{ color: t.texto, fontSize: 24, fontWeight: '800' }}>¿Cómo quieres que te llamemos?</Text>
          <Texto tono="suave">Es el nombre del saludo del inicio. Lo cambias cuando quieras en Ajustes.</Texto>
          <TextInput value={nom} onChangeText={setNom} maxLength={30} placeholder="Tu nombre" placeholderTextColor={t.tenue} autoFocus autoComplete="given-name"
            selectionColor={t.a1} cursorColor={t.a1} style={{ ...campo(t), flex: undefined, paddingVertical: 14, fontSize: 17 }} />
          <Boton texto="Continuar" ocupado={ocupado} onPress={okNombre} />
        </>}

        {paso === 'edicion' && <>
          <Text style={{ color: t.texto, fontSize: 24, fontWeight: '800' }}>Tu app</Text>
          <Texto tono="suave">COLBily es para tus finanzas personales. Si eres una empresa con licencia, activa la versión Business para ponerle tu nombre y tu logo.</Texto>
          <Opcion on={ed === 'personal'} onPress={() => setEd('personal')} img={LOGO} titulo="COLBily personal" sub="La app se llama COLBily y lleva su logo." />
          <Opcion on={ed === 'business'} onPress={() => setEd('business')} ico="🏢" titulo="Business app" sub="Con tu código de activación: tu nombre y tu logo, sin la marca COLBily." />
          {ed === 'business' && (!biz ? (
            <TextInput value={cod} onChangeText={setCod} placeholder="Código de activación" placeholderTextColor={t.tenue} autoCapitalize="characters" autoCorrect={false}
              selectionColor={t.a1} cursorColor={t.a1} style={{ ...campo(t), flex: undefined, paddingVertical: 13 }} />
          ) : <>
            <TextInput value={app} onChangeText={setApp} maxLength={40} placeholder="Nombre de tu empresa" placeholderTextColor={t.tenue}
              selectionColor={t.a1} cursorColor={t.a1} style={{ ...campo(t), flex: undefined, paddingVertical: 13 }} />
            <Opcion on={false} img={logo ? { uri: logo } : ap?.logo ? { uri: ap.logo } : LOGO} titulo="Logo" sub="Se recorta cuadrado desde el centro."
              onPress={() => hacer(async () => { const x = await escogerLogo(); if (x) setLogo(x); })} />
          </>)}
          <Boton texto="Continuar" ocupado={ocupado} onPress={okEdicion} />
        </>}

        {paso === 'color' && <>
          <Text style={{ color: t.texto, fontSize: 24, fontWeight: '800' }}>Escoge tus colores</Text>
          <Texto tono="suave">La primera es la de COLBily. Se aplica al tocarla; puedes cambiarla después en Ajustes.</Texto>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            {PALETAS.map((p) => {
              const x = temaDe(p.id), on = p.id === pal;
              return (
                <Pressable key={p.id} onPress={() => escogerPal(p.id)} style={{ width: '48%', flexGrow: 1, borderRadius: IOS ? 18 : 14, overflow: 'hidden', borderWidth: on ? 2.5 : 1, borderColor: on ? t.a1 : t.borde }}>
                  <View style={{ backgroundColor: x.fondo, padding: 10, gap: 6 }}>
                    <View style={{ flexDirection: 'row', gap: 5 }}>
                      <View style={{ flex: 1, height: 8, borderRadius: 4, backgroundColor: x.a1 }} /><View style={{ flex: 1, height: 8, borderRadius: 4, backgroundColor: x.a2 }} />
                    </View>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                      <Text numberOfLines={1} style={{ flex: 1, color: x.texto, fontWeight: '700', fontSize: 13 }}>{p.n}</Text>
                      {on && <Icono ios="checkmark.circle.fill" android="check_circle" tam={16} color={x.a1} />}
                    </View>
                  </View>
                </Pressable>
              );
            })}
          </View>
          <Boton texto="Continuar: ver cómo funciona" onPress={() => ir('tour')} />
        </>}
        {msg && <Mensaje tono={msg.tono} texto={msg.t} />}
      </ScrollView>
    </View>
  );
}

function Opcion({ on, onPress, img, ico, titulo, sub }: { on: boolean; onPress: () => void; img?: number | { uri: string }; ico?: string; titulo: string; sub: string }) {
  const { tema: t } = useApp();
  return (
    <Pressable onPress={() => { Haptics.selectionAsync(); onPress(); }} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: IOS ? 20 : 16,
      backgroundColor: on ? t.a1Suave : t.tarjeta, borderWidth: on ? 2 : 1, borderColor: on ? t.a1 : t.borde, opacity: pressed ? 0.8 : 1 })}>
      {img ? <Image source={img} style={{ width: 44, height: 44, borderRadius: 12 }} /> : <Text style={{ fontSize: 30, width: 44, textAlign: 'center' }}>{ico}</Text>}
      <View style={{ flex: 1 }}>
        <Text style={{ color: t.texto, fontSize: 16, fontWeight: '700' }}>{titulo}</Text>
        <Text style={{ color: t.suave, fontSize: 13 }}>{sub}</Text>
      </View>
    </Pressable>
  );
}
