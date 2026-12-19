import { useState } from 'react';
import { Alert, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useApp } from '@/estado/app';
import { EMOJIS_BOL, planBolsillo, primerEmoji } from '@/core/admin';
import { ctaNom, sinDividir } from '@/core/cuentas';
import { money } from '@/core/pesos';
import { borrarBolsillo, guardarBolsillo } from '@/data/admin';
import { Boton, Etiqueta, IOS, Mensaje, Pagina, Tarjeta, Texto } from '@/ui/base';
import { campo } from '@/ui/form';
import { CampoPesos } from '@/ui/pesos';

/** Crear o editar un bolsillo (modal-bol de la web). id = "nuevo" para crear; cuenta = de qué cuenta. */
export default function Bolsillo() {
  const { id, cuenta } = useLocalSearchParams<{ id: string; cuenta: string }>();
  const { sb, datos: d, recargar, tema: t } = useApp();
  const b = d && id !== 'nuevo' ? d.bolsillos.find((x) => x.id === id) : undefined;
  const c = b ? b.cuenta : cuenta;
  const [nombre, setNombre] = useState(b?.nombre ?? '');
  const [icono, setIcono] = useState(b?.icono ?? '👛');
  const [monto, setMonto] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState<'' | 'g' | 'b'>('');
  if (!d || !c) return <Pagina conEncabezado><Texto tono="suave">Cargando…</Texto></Pagina>;
  const L = EMOJIS_BOL.includes(icono) || !icono ? EMOJIS_BOL : [icono, ...EMOJIS_BOL];
  const guardar = async () => {
    if (!sb) return;
    const p = planBolsillo(d, { id: b?.id ?? null, cuenta: c, nombre, icono, monto });
    if (!p.ok) { setMsg(p.err); return; }
    setOcupado('g');
    try { await guardarBolsillo(sb, p); Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); await recargar(); router.back(); }
    catch (e) { setMsg((e as Error).message); } finally { setOcupado(''); }
  };
  const papelera = () => {
    if (!b || !sb) return;
    Alert.alert(`¿Mandar "${b.nombre}" a la papelera?`, `La plata que tiene (${money(b.saldo)}) vuelve a "sin dividir". Sus movimientos quedan igual. Lo recuperas cuando quieras.`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Mandar a la papelera', style: 'destructive', onPress: async () => {
        setOcupado('b');
        try { await borrarBolsillo(sb, b.id); await recargar(); router.back(); } catch (e) { setMsg((e as Error).message); } finally { setOcupado(''); }
      } },
    ]);
  };
  return (
    <Pagina conEncabezado>
      <Stack.Screen options={{ title: b ? 'Editar bolsillo' : 'Nuevo bolsillo' }} />
      <Texto tono="suave">{b ? `${ctaNom(d, c)} · tiene ${money(b.saldo)} · si le cambias el nombre, cambia en sus movimientos` : `En ${ctaNom(d, c)}`}</Texto>
      <Tarjeta estilo={{ gap: 4 }}>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ width: 78 }}>
            <Etiqueta>Ícono</Etiqueta>
            <TextInput value={icono} onChangeText={(v) => setIcono(primerEmoji(v))} style={{ ...campo(t), flex: undefined, fontSize: 24, textAlign: 'center', paddingVertical: 8 }} />
          </View>
          <View style={{ flex: 1 }}>
            <Etiqueta>Nombre</Etiqueta>
            <TextInput value={nombre} onChangeText={(v) => { setNombre(v); setMsg(null); }} maxLength={30} placeholder="ej. Mercado" placeholderTextColor={t.tenue} autoFocus={!b}
              selectionColor={t.a1} cursorColor={t.a1} returnKeyType="done" style={{ ...campo(t), flex: undefined, paddingVertical: 12 }} />
          </View>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingVertical: 6 }}>
          {L.map((e) => (
            <Pressable key={e} onPress={() => { Haptics.selectionAsync(); setIcono(e); }}
              style={{ width: 44, height: 44, borderRadius: IOS ? 22 : 12, alignItems: 'center', justifyContent: 'center', backgroundColor: e === icono ? t.a1Suave : t.relleno2,
                borderWidth: e === icono ? 1.5 : 0, borderColor: t.a1 }}>
              <Text style={{ fontSize: 22 }}>{e}</Text>
            </Pressable>
          ))}
        </ScrollView>
        {!b && (
          <>
            <Etiqueta>¿Cuánto le pasas ahora?</Etiqueta>
            <CampoPesos centavos valor={monto} onCambio={(v) => { setMonto(v); setMsg(null); }} placeholder="0" estilo={{ ...campo(t), flex: undefined, paddingVertical: 12 }} />
            <Texto tono="suave" tam={12}>Sale de lo que está sin dividir: {money(sinDividir(d, c))}</Texto>
          </>
        )}
      </Tarjeta>
      {msg && <Mensaje tono="mal" texto={msg} />}
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Boton tipo="tonal" texto="Cancelar" estilo={{ flex: 1 }} onPress={() => router.back()} />
        <Boton texto="Guardar" estilo={{ flex: 1.4 }} ocupado={ocupado === 'g'} onPress={guardar} />
      </View>
      {b && <Boton tipo="peligro" texto="🗑 Mandar a la papelera" ocupado={ocupado === 'b'} onPress={papelera} />}
    </Pagina>
  );
}
