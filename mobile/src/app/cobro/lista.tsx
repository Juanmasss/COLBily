import { useState } from 'react';
import { Alert, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useApp } from '@/estado/app';
import { recargarCobros, useCobros, verLista } from '@/estado/cobros';
import { catsLista, EMOJIS_LISTA, listaDe } from '@/core/cobros';
import { primerEmoji } from '@/core/admin';
import { borrarLista, guardarLista } from '@/data/cobros';
import { Boton, Etiqueta, Ficha, Fichas, IOS, Mensaje, Pagina, Tarjeta, Texto } from '@/ui/base';
import { campo } from '@/ui/form';

/** Crear o editar una lista de Cobros (modal-lista): lo que te pagan o lo que pagas. id = "nueva" para crear. */
export default function ListaCobro() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { sb, datos: d, tema: t } = useApp();
  const { C } = useCobros();
  const l = C && id !== 'nueva' ? listaDe(C, id) : undefined;
  const [tipo, setTipo] = useState<'ingreso' | 'gasto'>(l?.tipo ?? 'ingreso');
  const [nombre, setNombre] = useState(l?.nombre ?? '');
  const [icono, setIcono] = useState(l?.icono ?? EMOJIS_LISTA.ingreso[0]);
  const [cat, setCat] = useState<string | null>(l?.categoria ?? null);
  const [msg, setMsg] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState<'' | 'g' | 'b'>('');
  if (!d || !C) return <Pagina conEncabezado><Texto tono="suave">Cargando…</Texto></Pagina>;
  const cs = catsLista(d, tipo, cat), E = EMOJIS_LISTA[tipo], emojis = E.includes(icono) || !icono ? E : [icono, ...E];
  const cambiarTipo = (x: 'ingreso' | 'gasto') => { if (icono === EMOJIS_LISTA[tipo][0]) setIcono(EMOJIS_LISTA[x][0]); setTipo(x); setCat(null); };
  const guardar = async () => {
    if (!sb) return;
    if (!nombre.trim()) { setMsg('Ponle un nombre a la lista'); return; }
    setOcupado('g');
    try {
      const nueva = await guardarLista(sb, { p_id: l?.id ?? null, p_nombre: nombre.trim(), p_tipo: tipo, p_categoria: cs.valor || null, p_icono: primerEmoji(icono) || null });
      if (!l && nueva) verLista(nueva);
      await recargarCobros(sb); router.back();
    } catch (e) { setMsg((e as Error).message); } finally { setOcupado(''); }
  };
  const borrar = () => {
    if (!l || !sb) return;
    Alert.alert(`¿Mandar la lista "${l.nombre}" a la papelera?`, 'Deja de salir en Cobros. Su gente, sus pagos y sus movimientos quedan igual. La recuperas cuando quieras.', [
      { text: 'Cancelar', style: 'cancel' }, { text: 'Mandar a la papelera', style: 'destructive', onPress: async () => {
        setOcupado('b');
        try { await borrarLista(sb, l.id); verLista(null); await recargarCobros(sb); router.back(); } catch (e) { setMsg((e as Error).message); } finally { setOcupado(''); }
      } }]);
  };
  return (
    <Pagina conEncabezado>
      <Stack.Screen options={{ title: l ? 'Editar lista' : 'Nueva lista' }} />
      <Texto tono="suave">{l ? `${l.tipo === 'gasto' ? 'Lo que pagas' : 'Lo que te pagan'} · el tipo no se cambia` : 'Cada lista tiene su gente (o sus pagos) y sus grupos'}</Texto>
      <Tarjeta estilo={{ gap: 4 }}>
        {!l && (
          <>
            <Etiqueta>¿Qué es?</Etiqueta>
            <Fichas>
              <Ficha texto="💰 Me pagan" on={tipo === 'ingreso'} onPress={() => cambiarTipo('ingreso')} />
              <Ficha texto="🧾 Yo pago" on={tipo === 'gasto'} onPress={() => cambiarTipo('gasto')} />
            </Fichas>
            <Texto tono="suave" tam={12}>{tipo === 'gasto' ? 'Al marcarlo pagado se anota un gasto (desde una cuenta o tarjeta). Ej.: deudas, arriendo.' : 'Al marcarlo pagado se anota un ingreso. Ej.: suscripciones que compartes.'}</Texto>
          </>
        )}
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ width: 78 }}>
            <Etiqueta>Ícono</Etiqueta>
            <TextInput value={icono} onChangeText={(x) => setIcono(primerEmoji(x))} style={{ ...campo(t), flex: undefined, fontSize: 24, textAlign: 'center', paddingVertical: 8 }} />
          </View>
          <View style={{ flex: 1 }}>
            <Etiqueta>Nombre</Etiqueta>
            <TextInput value={nombre} onChangeText={(x) => { setNombre(x); setMsg(null); }} maxLength={40} placeholder={tipo === 'gasto' ? 'ej. Deudas' : 'ej. Suscripciones'}
              placeholderTextColor={t.tenue} selectionColor={t.a1} cursorColor={t.a1} returnKeyType="done" style={{ ...campo(t), flex: undefined, paddingVertical: 12 }} />
          </View>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingVertical: 6 }}>
          {emojis.map((e) => (
            <Pressable key={e} onPress={() => setIcono(e)} style={{ width: 44, height: 44, borderRadius: IOS ? 22 : 12, alignItems: 'center', justifyContent: 'center',
              backgroundColor: e === icono ? t.a1Suave : t.relleno2, borderWidth: e === icono ? 1.5 : 0, borderColor: t.a1 }}>
              <Text style={{ fontSize: 22 }}>{e}</Text>
            </Pressable>
          ))}
        </ScrollView>
        <Etiqueta>Categoría de los movimientos</Etiqueta>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {cs.ops.map(([n, txt]) => <Ficha key={n} texto={txt} on={cs.valor === n} onPress={() => setCat(n)} />)}
        </ScrollView>
      </Tarjeta>
      {msg && <Mensaje tono="mal" texto={msg} />}
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Boton tipo="tonal" texto="Cancelar" estilo={{ flex: 1 }} onPress={() => router.back()} />
        <Boton texto="Guardar" estilo={{ flex: 1.4 }} ocupado={ocupado === 'g'} onPress={guardar} />
      </View>
      {l && <Boton tipo="peligro" texto="🗑 Mandar la lista a la papelera" ocupado={ocupado === 'b'} onPress={borrar} />}
    </Pagina>
  );
}
