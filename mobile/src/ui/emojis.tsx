import { useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { useHojaTuto } from '@/estado/tutorial';
import { useTema } from '@/estado/app';
import { EMO_GRUPOS, filtrarEmojis, leerEmojis, type Emo } from '@/core/categorias';
import { IOS } from '@/ui/base';
import { campo } from '@/ui/form';

/**
 * "Escoge un ícono" (el modal de emojis de la web): ⭐ los de finanzas, los grupos y un buscador en español.
 * La lista viene con la app (emojis.json de la web): no se pide nada a internet.
 */
let EMO: Emo[] | null = null;
const todos = () => (EMO ??= leerEmojis(require('@/assets/datos/emojis.json')));

export function HojaEmojis({ abierta, onEscoger, onCerrar }: { abierta: boolean; onEscoger: (e: string) => void; onCerrar: () => void }) {
  const t = useTema();
  useHojaTuto(abierta);
  const [q, setQ] = useState('');
  const [g, setG] = useState(-1);
  const L = useMemo(() => (abierta ? filtrarEmojis(q || g >= 0 ? todos() : [], q, g) : []), [abierta, q, g]);
  const cerrar = () => { setQ(''); setG(-1); onCerrar(); };
  return (
    <Modal visible={abierta} animationType="slide" presentationStyle={IOS ? 'pageSheet' : 'fullScreen'} onRequestClose={cerrar} statusBarTranslucent navigationBarTranslucent>
      <SafeAreaProvider>
        <SafeAreaView edges={IOS ? ['bottom'] : ['top', 'bottom']} style={{ flex: 1, backgroundColor: IOS ? t.hoja : t.fondo, padding: 16, gap: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Text style={{ flex: 1, color: t.texto, fontSize: 19, fontWeight: '700' }}>Escoge un ícono</Text>
            <Pressable hitSlop={10} onPress={cerrar}><Text style={{ color: t.acentoTexto, fontSize: 15, fontWeight: '600' }}>✕ Cerrar</Text></Pressable>
          </View>
          <TextInput value={q} onChangeText={setQ} placeholder="Buscar: perro, moto, plata, casa…" placeholderTextColor={t.tenue} autoCorrect={false}
            selectionColor={t.a1} cursorColor={t.a1} style={{ ...campo(t), flex: undefined, paddingVertical: 11 }} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, flexShrink: 0, height: 48 }} contentContainerStyle={{ gap: 6, alignItems: 'center' }}>
            {[['⭐', 'Para tus finanzas', -1] as const, ...EMO_GRUPOS.map(([e, n], i) => [e, n, i] as const)].map(([e, n, i]) => (
              <Pressable key={i} accessibilityLabel={n} onPress={() => { Haptics.selectionAsync(); setQ(''); setG(i); }}
                style={{ width: 44, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: !q && g === i ? t.a1Suave : t.relleno }}>
                <Text style={{ fontSize: 22 }}>{e}</Text>
              </Pressable>
            ))}
          </ScrollView>
          <FlatList data={L} keyExtractor={(e, i) => `${e}${i}`} numColumns={7} keyboardShouldPersistTaps="handled" initialNumToRender={70} style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 40 }}
            ListEmptyComponent={<Text style={{ color: t.suave, textAlign: 'center', marginTop: 30 }}>No encontré ningún emoji con eso</Text>}
            renderItem={({ item }) => (
              <Pressable onPress={() => { Haptics.selectionAsync(); onEscoger(item); cerrar(); }} style={({ pressed }) => ({ flex: 1 / 7, aspectRatio: 1, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: pressed ? t.relleno : 'transparent' })}>
                <Text style={{ fontSize: 28 }}>{item}</Text>
              </Pressable>
            )} />
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
}
