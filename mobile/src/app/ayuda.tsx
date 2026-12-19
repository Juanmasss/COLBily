import { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { useApp } from '@/estado/app';
import { buscarAyuda, TEMAS_AY, type ArtAyuda } from '@/core/ayuda';
import { Ficha, Pagina, Tarjeta, Texto } from '@/ui/base';
import { campo } from '@/ui/form';
import { Html } from '@/ui/html';

/** "Cómo funciona la app" (page-ayuda de la web): busca tu duda o lee por temas. */
export default function Ayuda() {
  const { tema: t } = useApp();
  const [q, setQ] = useState('');
  const [tema, setTema] = useState('Todos');
  const [abiertos, setAbiertos] = useState<Record<number, boolean>>({});
  const R = buscarAyuda(q, tema);
  return (
    <Pagina conEncabezado>
      <Texto tono="suave">Busca tu duda o lee por temas</Texto>
      <TextInput value={q} onChangeText={(x) => { setQ(x); setAbiertos({}); }} placeholder="Busca: bolsillo, cuotas, billetes, papelera…" placeholderTextColor={t.tenue}
        autoCorrect={false} clearButtonMode="while-editing" selectionColor={t.a1} cursorColor={t.a1} style={{ ...campo(t), flex: undefined, paddingVertical: 12 }} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {TEMAS_AY.map((x) => <Ficha key={x} texto={x} on={x === tema} onPress={() => { setTema(x); setAbiertos({}); }} />)}
      </ScrollView>
      {!!R.cuenta && <Texto tono="suave" tam={12.5}>{R.cuenta}</Texto>}
      {R.L.length ? R.L.map((a) => <Art key={a.i} a={a} ws={R.ws} abierto={abiertos[a.i] ?? R.abierto} cambiar={() => { Haptics.selectionAsync(); setAbiertos((x) => ({ ...x, [a.i]: !(x[a.i] ?? R.abierto) })); }} />)
        : <Texto tono="suave" estilo={{ textAlign: 'center', marginTop: 20 }}>No encontré nada con “{q.trim()}”. Prueba con otra palabra.</Texto>}
    </Pagina>
  );
}

function Art({ a, ws, abierto, cambiar }: { a: ArtAyuda; ws: string[]; abierto: boolean; cambiar: () => void }) {
  const { tema: t } = useApp();
  return (
    <Tarjeta estilo={{ paddingVertical: 0 }}>
      <Pressable onPress={cambiar} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, opacity: pressed ? 0.6 : 1 })}>
        <Text style={{ fontSize: 22 }}>{a.ico}</Text>
        <View style={{ flex: 1 }}>
          <Text style={{ color: t.texto, fontSize: 15, fontWeight: '700' }}>{a.t}</Text>
          <Text style={{ color: t.suave, fontSize: 12 }}>{a.tema}</Text>
        </View>
        <Text style={{ color: t.suave, fontSize: 20, transform: [{ rotate: abierto ? '90deg' : '0deg' }] }}>›</Text>
      </Pressable>
      {abierto && <View style={{ paddingBottom: 14 }}><Html h={a.h} ws={ws} /></View>}
    </Tarjeta>
  );
}
