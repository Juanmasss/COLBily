import { useState } from 'react';
import { Alert, ScrollView, TextInput, View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useApp } from '@/estado/app';
import { recargarCobros, useCobros } from '@/estado/cobros';
import { grupoDe, lidDe, listaActual, nombreDia, planGrupo } from '@/core/cobros';
import { DIAS_PAGO } from '@/core/admin';
import { borrarGrupo, guardarGrupo } from '@/data/cobros';
import { Boton, Etiqueta, Ficha, Fichas, Mensaje, Pagina, Tarjeta, Texto } from '@/ui/base';
import { campo } from '@/ui/form';

/** Un grupo de una lista (modal-grupo): nombre, día del mes y quién está. id = "nuevo" para crear. */
export default function GrupoCobro() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { sb, tema: t } = useApp();
  const { C, cobl } = useCobros();
  const l = C ? listaActual(C, cobl) : null;
  const g = C && id !== 'nuevo' ? C.grupos.find((x) => x.id === id) : undefined;
  const [nombre, setNombre] = useState(g?.nombre ?? '');
  const [dia, setDia] = useState<number | null>(g?.dia ?? null);
  const [miembros, setMiembros] = useState<string[]>(() => (g && C ? C.personas.filter((p) => p.grupo_id === g.id).map((p) => p.id) : []));
  const [msg, setMsg] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState<'' | 'g' | 'b'>('');
  if (!C || !l) return <Pagina conEncabezado><Texto tono="suave">Cargando…</Texto></Pagina>;
  const ps = C.personas.filter((p) => lidDe(p) === l.id && !p.baja_mes).sort((a, b) => a.nombre.localeCompare(b.nombre));
  const guardar = async () => {
    if (!sb) return;
    const plan = planGrupo({ id: g?.id ?? null, lista: l.id, nombre, dia, miembros });
    if (!plan.ok) { setMsg(plan.err); return; }
    setOcupado('g');
    try { await guardarGrupo(sb, plan.args); await recargarCobros(sb); router.back(); } catch (e) { setMsg((e as Error).message); } finally { setOcupado(''); }
  };
  const borrar = () => {
    if (!g || !sb) return;
    const n = C.personas.filter((p) => p.grupo_id === g.id && !p.baja_mes).length;
    Alert.alert(`¿Borrar el grupo "${g.nombre}"?`, `${n ? `Las ${n} personas que tiene quedan "sin grupo" (no se borran).\n` : ''}Los pagos y movimientos no se tocan.`, [
      { text: 'Cancelar', style: 'cancel' }, { text: 'Borrar', style: 'destructive', onPress: async () => {
        setOcupado('b');
        try { await borrarGrupo(sb, g.id); await recargarCobros(sb); router.back(); } catch (e) { setMsg((e as Error).message); } finally { setOcupado(''); }
      } }]);
  };
  return (
    <Pagina conEncabezado>
      <Stack.Screen options={{ title: g ? 'Editar grupo' : 'Nuevo grupo' }} />
      <Texto tono="suave">En {l.nombre}</Texto>
      <Tarjeta estilo={{ gap: 4 }}>
        <Etiqueta>Nombre</Etiqueta>
        <TextInput value={nombre} onChangeText={(v) => { setNombre(v); setMsg(null); }} maxLength={40} placeholder={dia ? nombreDia(dia) : 'ej. Día 5 del mes'}
          placeholderTextColor={t.tenue} selectionColor={t.a1} cursorColor={t.a1} returnKeyType="done" style={{ ...campo(t), flex: undefined, paddingVertical: 12 }} />
        <Etiqueta>Día del mes</Etiqueta>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          <Ficha texto="— sin día" on={dia == null} onPress={() => setDia(null)} />
          {DIAS_PAGO.map(([n, txt]) => <Ficha key={n} texto={n === 1 || n === 31 ? txt : String(n)} on={dia === n} onPress={() => setDia(n)} />)}
        </ScrollView>
        <Etiqueta>¿Quién está?</Etiqueta>
        {ps.length ? (
          <Fichas>
            {ps.map((p) => { const on = miembros.includes(p.id), og = grupoDe(C, p);
              return <Ficha key={p.id} texto={`${p.nombre}${!on && og && og.id !== g?.id ? ` · ${og.nombre}` : ''}`} on={on}
                onPress={() => setMiembros((m) => (on ? m.filter((x) => x !== p.id) : [...m, p.id]))} />; })}
          </Fichas>
        ) : <Texto tono="suave" tam={13}>Todavía no hay nadie en esta lista.</Texto>}
      </Tarjeta>
      {msg && <Mensaje tono="mal" texto={msg} />}
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Boton tipo="tonal" texto="Cancelar" estilo={{ flex: 1 }} onPress={() => router.back()} />
        <Boton texto="Guardar" estilo={{ flex: 1.4 }} ocupado={ocupado === 'g'} onPress={guardar} />
      </View>
      {g && <Boton tipo="peligro" texto="🗑 Borrar el grupo" ocupado={ocupado === 'b'} onPress={borrar} />}
    </Pagina>
  );
}
