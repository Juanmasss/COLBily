import { useEffect, useState } from 'react';
import { Alert, Pressable, Text, TextInput, View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { SegmentedControl } from '@expo/ui/community/segmented-control';
import { useApp } from '@/estado/app';
import { abrirCat, avisoBorrarCat, primerEmoji, validarCat, vistaCat, type CatUso, type FormCat } from '@/core/categorias';
import { borrarCat, cargarCatsUso, guardarCat, restaurarCat } from '@/data/categorias';
import { Boton, Etiqueta, Ficha, IOS, Mensaje, Pagina, Tarjeta, Texto } from '@/ui/base';
import { HojaEmojis } from '@/ui/emojis';
import { campo } from '@/ui/form';

/** Crear o editar una categoría (modal-cat de la web). Renombrar cambia el nombre en sus movimientos; la papelera no los toca. */
export default function EditarCategoria() {
  const { id, tipo } = useLocalSearchParams<{ id: string; tipo?: 'gasto' | 'ingreso' }>();
  const { sb, datos: d, recargar, tema: t } = useApp();
  const [L, setL] = useState<CatUso[] | null>(null);
  const [f, setF] = useState<FormCat | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState('');
  const [emojis, setEmojis] = useState(false);

  useEffect(() => {
    if (!sb || !d || L) return;
    cargarCatsUso(sb, new Set(d.categorias.filter((c) => c.borrada_en).map((c) => c.id)))
      .then((x) => { setL(x); setF(abrirCat(x, id === 'nueva' ? null : id, tipo === 'ingreso' ? 'ingreso' : 'gasto')); })
      .catch((e) => setMsg((e as Error).message));
  }, [sb, d, L, id, tipo]);

  if (!L || !f) return <Pagina conEncabezado>{msg ? <Mensaje tono="mal" texto={msg} /> : <Texto tono="suave">Cargando…</Texto>}</Pagina>;
  const v = vistaCat(L, f);
  const pon = (x: Partial<FormCat>) => { setMsg(null); setF((a) => a && { ...a, ...x }); };
  const listo = async () => { await recargar(); Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); router.back(); };
  const guardar = () => {
    const r = validarCat(f);
    if (!r.ok) return setMsg(r.err);
    const hacer = async () => {
      if (!sb) return;
      setOcupado('guardar');
      try { await guardarCat(sb, f.id, r.nombre, f.tipo, r.icono); await listo(); } catch (e) { setMsg((e as Error).message); } finally { setOcupado(''); }
    };
    if (r.confirmar) Alert.alert('¿Cambiar el nombre?', r.confirmar, [{ text: 'Cancelar', style: 'cancel' }, { text: 'Sí, cambiar', onPress: hacer }]);
    else hacer();
  };
  const borrar = () => Alert.alert(`¿Mandar "${f.nombre0}" a la papelera?`, avisoBorrarCat(f), [
    { text: 'Cancelar', style: 'cancel' },
    { text: 'Mandar a la papelera', style: 'destructive', onPress: async () => {
      if (!sb || !f.id) return;
      setOcupado('borrar');
      try { await borrarCat(sb, f.id); await listo(); } catch (e) { setMsg((e as Error).message); } finally { setOcupado(''); }
    } },
  ]);
  const recuperar = async (c: CatUso) => {
    if (!sb) return;
    setOcupado(c.id);
    try { await restaurarCat(sb, c.id); await listo(); } catch (e) { setMsg((e as Error).message); } finally { setOcupado(''); }
  };

  return (
    <Pagina conEncabezado>
      <Stack.Screen options={{ title: v.titulo }} />
      <Texto tono="suave">{v.sub}</Texto>
      <Tarjeta estilo={{ gap: 4 }}>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ width: 74 }}>
            <Etiqueta>Ícono</Etiqueta>
            <TextInput value={f.icono} onChangeText={(x) => pon({ icono: primerEmoji(x) })} selectionColor={t.a1} cursorColor={t.a1}
              style={{ ...campo(t), flex: undefined, fontSize: 26, textAlign: 'center', paddingVertical: 8 }} />
          </View>
          <View style={{ flex: 1 }}>
            <Etiqueta>Nombre</Etiqueta>
            <TextInput value={f.nombre} onChangeText={(nombre) => pon({ nombre })} maxLength={40} editable={!v.prot} placeholder="ej. Mascotas" placeholderTextColor={t.tenue}
              autoFocus={!f.id} selectionColor={t.a1} cursorColor={t.a1} style={{ ...campo(t), flex: undefined, paddingVertical: 13, opacity: v.prot ? 0.6 : 1 }} />
          </View>
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
          {v.sug.map((e) => (
            <Pressable key={e} onPress={() => { Haptics.selectionAsync(); pon({ icono: e }); }}
              style={{ width: 42, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: e === f.icono ? t.a1Suave : t.relleno,
                borderWidth: e === f.icono ? 1.5 : 0, borderColor: t.a1 }}>
              <Text style={{ fontSize: 21 }}>{e}</Text>
            </Pressable>
          ))}
        </View>
        <Boton tipo="tonal" texto="😀 Ver todos los emojis" estilo={{ marginTop: 6 }} onPress={() => setEmojis(true)} />
        <Etiqueta>Tipo</Etiqueta>
        <SegmentedControl values={['Gasto', 'Ingreso']} selectedIndex={f.tipo === 'gasto' ? 0 : 1} enabled={!v.fijo}
          onChange={(e) => { Haptics.selectionAsync(); pon({ tipo: e.nativeEvent.selectedSegmentIndex ? 'ingreso' : 'gasto' }); }}
          tintColor={IOS ? undefined : t.a1Suave} appearance={t.claro ? 'light' : 'dark'} style={{ height: IOS ? 32 : 44, opacity: v.fijo ? 0.6 : 1 }} />
        {!!v.hint && <Texto tono="suave" tam={12}>{v.hint}</Texto>}
        {v.papelera.length > 0 && <>
          <Etiqueta>🗑 En la papelera · toca una para recuperarla</Etiqueta>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {v.papelera.map((c) => <Ficha key={c.id} texto={ocupado === c.id ? 'Recuperando…' : `${c.icono} ${c.nombre} ↺`} on={false} onPress={() => recuperar(c)} />)}
          </View>
        </>}
      </Tarjeta>
      {msg && <Mensaje tono="mal" texto={msg} />}
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Boton tipo="tonal" texto="Cancelar" estilo={{ flex: 1 }} onPress={() => router.back()} />
        <Boton texto="Guardar" estilo={{ flex: 1.4 }} ocupado={ocupado === 'guardar'} onPress={guardar} />
      </View>
      {v.puedeBorrar && <Boton tipo="peligro" texto="🗑 Mandar a la papelera" ocupado={ocupado === 'borrar'} onPress={borrar} />}
      <HojaEmojis abierta={emojis} onEscoger={(e) => pon({ icono: e })} onCerrar={() => setEmojis(false)} />
    </Pagina>
  );
}
