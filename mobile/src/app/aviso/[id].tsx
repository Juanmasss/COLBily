import { useEffect, useState } from 'react';
import { Alert, ScrollView, TextInput, View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useApp } from '@/estado/app';
import { antesOpc, AV_INFO, cuandoTxt, hhmm, REPETIR, repTxt, SEMANA, type Aviso } from '@/core/avisos';
import { nombreDia } from '@/core/cobros';
import { cap, hoyISO } from '@/core/fechas';
import { borrarAviso, cargarAvisos, guardarAviso } from '@/data/avisos';
import { reprogramar } from '@/lib/notificaciones';
import { Boton, Etiqueta, Ficha, Fichas, Mensaje, Pagina, Tarjeta, Texto } from '@/ui/base';
import { CampoFecha, CampoHora } from '@/ui/fecha';
import { campo } from '@/ui/form';

/**
 * Crear o editar un recordatorio (o un aviso de la app: su hora, cuántos días antes y si se repite), como el modal de la web.
 * Borrar un recordatorio no toca ningún movimiento.
 */
type F = { titulo: string; nota: string; cada: Aviso['cada']; dia: number; sem: number; fecha: string; hora: string; rep: number | null; antes: number };

export default function EditarAviso() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { sb, datos: d, recargar, tema: t } = useApp();
  const [todos, setTodos] = useState<Aviso[] | null>(null);
  const [f, setF] = useState<F | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState<'' | 'guardar' | 'borrar'>('');
  const nuevo = id === 'nuevo';

  useEffect(() => {
    if (!sb) return;
    cargarAvisos(sb).then(({ avisos }) => {
      setTodos(avisos);
      const a = avisos.find((x) => x.id === id);
      setF({
        titulo: a?.titulo ?? '', nota: a?.nota ?? '', cada: a?.cada ?? 'mes',
        dia: a && a.cada === 'mes' ? a.dia || 1 : 1, sem: a && a.cada === 'semana' ? a.dia || 1 : 1,
        fecha: a?.fecha ?? hoyISO(), hora: a ? hhmm(a.hora) : '09:00',
        rep: a ? a.repetir_min : 120, antes: a?.dias_antes ?? (a?.tipo === 'prestamos' ? 30 : 3),
      });
    }).catch((e) => setMsg((e as Error).message));
  }, [sb, id]);

  const a = todos?.find((x) => x.id === id);
  if (!f || !todos || (!nuevo && !a)) return <Pagina conEncabezado><Texto tono="suave">{msg ?? 'Cargando…'}</Texto></Pagina>;
  const tipo = a?.tipo ?? 'recordatorio', rec = tipo === 'recordatorio', sis = !rec;
  const pon = (x: Partial<F>) => { setMsg(null); setF((v) => v && { ...v, ...x }); };
  const titulo = a ? (sis ? a.titulo : 'Editar recordatorio') : 'Nuevo recordatorio';
  const resumen = rec ? `${cuandoTxt({ cada: f.cada, dia: f.cada === 'mes' ? f.dia : f.sem, fecha: f.fecha, hora: f.hora })}${f.rep ? ' · ' + repTxt(f.rep) + ' hasta que lo marques listo' : ''}.` : '';

  const guardar = async () => {
    if (!sb) return;
    const x: Partial<Aviso> = { hora: f.hora || '09:00' };
    if (rec) {
      x.titulo = f.titulo.trim(); if (!x.titulo) return setMsg('Escribe qué te recuerdo');
      x.nota = f.nota.trim() || null; x.cada = f.cada;
      x.dia = f.cada === 'mes' ? f.dia : f.cada === 'semana' ? f.sem : null;
      x.fecha = f.cada === 'una' ? f.fecha || null : null;
      if (f.cada === 'una' && !x.fecha) return setMsg('Escoge el día');
      x.repetir_min = f.rep;
    } else {
      if (tipo === 'tarjeta' || tipo === 'prestamos') x.dias_antes = f.antes;
      if (tipo === 'tarjeta') x.repetir_min = f.rep;
    }
    setOcupado('guardar');
    try {
      await guardarAviso(sb, a?.id ?? null, x, todos.length + 10);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await recargar();
      if (d) reprogramar(sb, d, true);
      router.back();
    } catch (e) { setMsg((e as Error).message); } finally { setOcupado(''); }
  };
  const borrar = () => a && Alert.alert(`¿Borrar el recordatorio “${a.titulo}”?`, 'Ya no te llega más. No toca ningún movimiento.', [
    { text: 'Cancelar', style: 'cancel' },
    { text: 'Borrar', style: 'destructive', onPress: async () => {
      if (!sb) return;
      setOcupado('borrar');
      try { await borrarAviso(sb, a.id); await recargar(); if (d) reprogramar(sb, d, true); router.back(); }
      catch (e) { setMsg((e as Error).message); } finally { setOcupado(''); }
    } },
  ]);

  return (
    <Pagina conEncabezado>
      <Stack.Screen options={{ title: titulo }} />
      <Texto tono="suave">{sis ? AV_INFO[tipo]?.sub ?? '' : 'Te llega al teléfono a su hora. Al tocarlo ves la nota (con botones para copiar) y lo marcas listo.'}</Texto>
      <Tarjeta estilo={{ gap: 4 }}>
        {rec && <>
          <Etiqueta>¿Qué te recuerdo?</Etiqueta>
          <TextInput value={f.titulo} onChangeText={(titulo) => pon({ titulo })} maxLength={80} placeholder="ej. Pagar la moto" placeholderTextColor={t.tenue}
            autoFocus={nuevo} selectionColor={t.a1} cursorColor={t.a1} style={{ ...campo(t), flex: undefined, paddingVertical: 12 }} />
          <Etiqueta>Nota (sale al abrir la notificación)</Etiqueta>
          <TextInput value={f.nota} onChangeText={(nota) => pon({ nota })} maxLength={2000} multiline textAlignVertical="top"
            placeholder="Links, números de cuenta o de crédito… lo que necesites a mano. Cada línea se puede copiar." placeholderTextColor={t.tenue}
            selectionColor={t.a1} cursorColor={t.a1} style={{ ...campo(t), flex: undefined, minHeight: 110, paddingVertical: 12 }} />
          <Etiqueta>¿Cada cuánto?</Etiqueta>
          <Fichas>
            {([['mes', 'Cada mes'], ['semana', 'Cada semana'], ['dia', 'Cada día'], ['una', 'Una vez']] as [Aviso['cada'], string][]).map(([v, txt]) =>
              <Ficha key={v} texto={txt} on={f.cada === v} onPress={() => pon({ cada: v })} />)}
          </Fichas>
          {f.cada === 'mes' && <>
            <Etiqueta>¿Qué día del mes?</Etiqueta>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {Array.from({ length: 31 }, (_, i) => i + 1).map((n) => <Ficha key={n} texto={n === 31 ? nombreDia(31) : String(n)} on={f.dia === n} onPress={() => pon({ dia: n })} />)}
            </ScrollView>
          </>}
          {f.cada === 'semana' && <>
            <Etiqueta>¿Qué día de la semana?</Etiqueta>
            <Fichas>{SEMANA.map((s, i) => <Ficha key={s} texto={cap(s)} on={f.sem === i + 1} onPress={() => pon({ sem: i + 1 })} />)}</Fichas>
          </>}
          {f.cada === 'una' && <>
            <Etiqueta>¿Qué día?</Etiqueta>
            <CampoFecha valor={f.fecha} onCambio={(fecha) => pon({ fecha })} />
          </>}
        </>}
        {(tipo === 'tarjeta' || tipo === 'prestamos') && <>
          <Etiqueta>{tipo === 'tarjeta' ? '¿Cuántos días antes del día de pago?' : '¿Avisar cuando alguien lleve cuántos días sin pagarte?'}</Etiqueta>
          <Fichas>{antesOpc(tipo).map(([n, txt]) => <Ficha key={n} texto={txt} on={f.antes === n} onPress={() => pon({ antes: n })} />)}</Fichas>
        </>}
        <Etiqueta>¿A qué hora?</Etiqueta>
        <View style={{ alignItems: 'flex-start' }}><CampoHora valor={f.hora} onCambio={(hora) => pon({ hora })} /></View>
        {(rec || tipo === 'tarjeta') && <>
          <Etiqueta>¿Repetir hasta que lo marques listo?</Etiqueta>
          <Fichas>{REPETIR.map(([v, txt]) => <Ficha key={String(v)} texto={txt} on={f.rep === v} onPress={() => pon({ rep: v })} />)}</Fichas>
          <Texto tono="suave" tam={12}>Se repite desde su hora hasta las 10 de la noche. Al tocar la notificación sale el botón Listo.</Texto>
        </>}
        {!!resumen && <Texto tam={13} estilo={{ marginTop: 8 }}>{resumen}</Texto>}
      </Tarjeta>
      {msg && <Mensaje tono="mal" texto={msg} />}
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Boton tipo="tonal" texto="Cancelar" estilo={{ flex: 1 }} onPress={() => router.back()} />
        <Boton texto="Guardar" estilo={{ flex: 1.4 }} ocupado={ocupado === 'guardar'} onPress={guardar} />
      </View>
      {a && rec && <Boton tipo="peligro" texto="Borrar recordatorio" ocupado={ocupado === 'borrar'} onPress={borrar} />}
    </Pagina>
  );
}
