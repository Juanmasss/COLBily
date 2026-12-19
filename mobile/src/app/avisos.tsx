import { useCallback, useState } from 'react';
import { Alert, Pressable, Switch, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useApp } from '@/estado/app';
import { AV_INFO, cuandoFue, cuandoPlan, SIN_EDITAR, SOLO_WEB, subAviso, type Aviso, type Envio } from '@/core/avisos';
import { cargarAvisos, prender } from '@/data/avisos';
import { activar, apagar, encendidas, permiso, probar, programadas, reprogramar, type Permiso } from '@/lib/notificaciones';
import { Boton, hexA, IOS, Mensaje, Pagina, Tarjeta, Texto } from '@/ui/base';
import { Seccion } from '@/ui/movs';
import type { Datos } from '@/data/tipos';

/**
 * Avisos, como la web: prender las notificaciones en este teléfono, los recordatorios (los tuyos)
 * y los avisos de la app (tarjeta, cobros, préstamos, resumen, anotar). Prender o apagar uno se guarda en tu base.
 */
export default function Avisos() {
  const { sb, datos: d, tema: t } = useApp();
  const [A, setA] = useState<{ avisos: Aviso[]; envios: Envio[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [est, setEst] = useState<{ on: boolean; p: Permiso } | null>(null);
  const [prox, setProx] = useState<{ titulo: string; cuando: Date }[]>([]);
  const [msg, setMsg] = useState<{ t: string; tono: 'bien' | 'mal' } | null>(null);
  const [ocupado, setOcupado] = useState('');

  const cargar = useCallback(async (replanear = false) => {
    if (!sb || !d) return;
    try { setA(await cargarAvisos(sb)); setError(null); } catch (e) { setError((e as Error).message); }
    const [on, p] = await Promise.all([encendidas(), permiso()]);
    setEst({ on, p });
    if (on && replanear) await reprogramar(sb, d, true);
    setProx(on ? await programadas() : []);
  }, [sb, d]);
  useFocusEffect(useCallback(() => { cargar(true); }, [cargar]));

  if (!d) return <Pagina conEncabezado><Texto tono="suave">Cargando…</Texto></Pagina>;
  const R = (A?.avisos ?? []).filter((a) => a.tipo === 'recordatorio'), S = (A?.avisos ?? []).filter((a) => a.tipo !== 'recordatorio');
  const nOn = (A?.avisos ?? []).filter((a) => a.activo).length;

  const hacer = async (cual: string, f: () => Promise<void>) => { setOcupado(cual); setMsg(null); try { await f(); } finally { setOcupado(''); } };
  const prenderTel = () => hacer('activar', async () => {
    const r = await activar();
    setMsg({ t: r.msg, tono: r.ok ? 'bien' : 'mal' });
    await cargar(true);
  });
  const apagarTel = () => Alert.alert('¿Apagar los avisos en este teléfono?', 'En la web y en tus otros aparatos siguen llegando.', [
    { text: 'Cancelar', style: 'cancel' },
    { text: 'Apagar', style: 'destructive', onPress: () => hacer('apagar', async () => { await apagar(); setMsg({ t: 'Listo: en este teléfono ya no llegan.', tono: 'bien' }); await cargar(); }) },
  ]);
  const cambiar = async (a: Aviso, on: boolean) => {
    if (!sb) return;
    Haptics.selectionAsync();
    setA((x) => x && { ...x, avisos: x.avisos.map((y) => (y.id === a.id ? { ...y, activo: on } : y)) });
    try { await prender(sb, a.id, on); await cargar(true); }
    catch (e) { Alert.alert('No se pudo cambiar', (e as Error).message); await cargar(); }
  };

  const p = est?.p, on = !!est?.on;
  const estado = on ? '✓ Activadas en este teléfono' : p === 'denied' ? '🔕 Bloqueadas en este teléfono' : '🔕 Apagadas en este teléfono';
  const sub = on ? 'Te llegan aunque la app esté cerrada. El teléfono las programa con tus datos de ahora y las vuelve a programar cada vez que abres COLBily.'
    : p === 'denied' ? 'Le dijiste que no a las notificaciones de COLBily. Actívalas en los ajustes del teléfono (Notificaciones › COLBily) y vuelve a tocar Activar.'
      : 'Actívalas para que te lleguen los recordatorios y los avisos de abajo, aunque no tengas la app abierta.';

  return (
    <Pagina conEncabezado onRefrescar={() => cargar(true)}>
      <Texto tono="suave">Recordatorios y avisos al teléfono · {nOn} {nOn === 1 ? 'prendido' : 'prendidos'}</Texto>
      <Tarjeta estilo={{ gap: 8 }}>
        <Texto peso="700">{est ? estado : 'Revisando…'}</Texto>
        <Texto tono="suave" tam={13}>{sub}</Texto>
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
          {!on ? <Boton texto="🔔 Activar en este teléfono" estilo={{ flex: 1 }} ocupado={ocupado === 'activar'} onPress={prenderTel} />
            : <>
              <Boton tipo="tonal" texto="Probar" estilo={{ flex: 1 }} ocupado={ocupado === 'probar'} onPress={() => hacer('probar', async () => { await probar(); setMsg({ t: 'En unos segundos te llega una de prueba.', tono: 'bien' }); })} />
              <Boton tipo="tonal" texto="Apagar aquí" estilo={{ flex: 1 }} ocupado={ocupado === 'apagar'} onPress={apagarTel} />
            </>}
        </View>
        {msg && <Mensaje tono={msg.tono} texto={msg.t} />}
        <Texto tono="tenue" tam={11.5}>Si también activaste las notificaciones de la web en este mismo teléfono, te pueden llegar dos veces: deja prendidas solo unas.</Texto>
      </Tarjeta>
      {error && <Mensaje tono="mal" texto={error} />}

      <Seccion titulo="Tus recordatorios" />
      <Tarjeta estilo={{ paddingVertical: 2 }}>
        {R.length ? R.map((a, i) => <Fila key={a.id} a={a} primera={i === 0} d={d} cambiar={cambiar} />)
          : <Texto tono="suave" tam={13} estilo={{ paddingVertical: 12 }}>Todavía no tienes recordatorios. Ej.: “Pagar la moto”, el último día de cada mes, con el link de pago y el número del crédito en la nota.</Texto>}
      </Tarjeta>
      <Boton tipo="tonal" texto="＋ Nuevo recordatorio" onPress={() => router.push({ pathname: '/aviso/[id]', params: { id: 'nuevo' } })} />

      <Seccion titulo="Avisos de la app" />
      <Tarjeta estilo={{ paddingVertical: 2 }}>{S.map((a, i) => <Fila key={a.id} a={a} primera={i === 0} d={d} cambiar={cambiar} />)}</Tarjeta>

      {on && (
        <>
          <Seccion titulo="Los próximos en este teléfono" cuenta={prox.length ? String(prox.length) : undefined} />
          <Tarjeta estilo={{ gap: 0, paddingVertical: 4 }}>
            {prox.length ? prox.slice(0, 8).map((x, i) => (
              <View key={i} style={{ paddingVertical: 9, borderTopWidth: i ? 0.5 : 0, borderColor: t.linea }}>
                <Text style={{ color: t.texto, fontSize: 14 }} numberOfLines={1}>{x.titulo}</Text>
                <Text style={{ color: t.suave, fontSize: 12 }}>{cuandoPlan(x.cuando)}</Text>
              </View>
            )) : <Texto tono="suave" tam={13} estilo={{ paddingVertical: 10 }}>Nada para los próximos días.</Texto>}
          </Tarjeta>
        </>
      )}

      <Seccion titulo="Lo que te ha llegado" />
      <Tarjeta estilo={{ paddingVertical: 4 }}>
        {(A?.envios ?? []).slice(0, 15).length ? (A?.envios ?? []).slice(0, 15).map((e, i) => (
          <Pressable key={e.id} onPress={() => router.push({ pathname: '/aviso/ver', params: { envio: e.id } })}
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderTopWidth: i ? 0.5 : 0, borderColor: t.linea, opacity: pressed ? 0.6 : 1 })}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: t.texto, fontSize: 14 }} numberOfLines={1}>{e.titulo}</Text>
              <Text style={{ color: t.suave, fontSize: 12 }}>{cuandoFue(e.ultimo)}{(e.veces ?? 1) > 1 ? ` · ${e.veces} veces` : ''}</Text>
            </View>
            {e.listo_en && <Text style={{ color: t.sube, fontSize: 12, fontWeight: '700' }}>✓ listo</Text>}
          </Pressable>
        )) : <Texto tono="suave" tam={13} estilo={{ paddingVertical: 10 }}>Aquí salen los avisos que te van llegando.</Texto>}
      </Tarjeta>
    </Pagina>
  );
}

function Fila({ a, primera, d, cambiar }: { a: Aviso; primera: boolean; d: Datos; cambiar: (a: Aviso, on: boolean) => void }) {
  const { tema: t } = useApp();
  const sis = a.tipo !== 'recordatorio', I = AV_INFO[a.tipo] ?? { ico: '🔔', c: '#FB923C' }, edita = !SIN_EDITAR.includes(a.tipo);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderTopWidth: primera ? 0 : 0.5, borderColor: t.linea, opacity: a.activo ? 1 : 0.6 }}>
      <View style={{ width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: hexA(I.c, 0.18) }}><Text style={{ fontSize: 18 }}>{I.ico}</Text></View>
      <Pressable style={{ flex: 1 }} disabled={!edita} onPress={() => router.push({ pathname: '/aviso/[id]', params: { id: a.id } })}>
        <Text style={{ color: t.texto, fontSize: 15, fontWeight: '600' }}>{a.titulo}</Text>
        <Text style={{ color: t.suave, fontSize: 12.5, marginTop: 2 }}>{subAviso(a, d)}{sis && SOLO_WEB.includes(a.tipo) ? ' · en el teléfono llega desde la web' : ''}</Text>
        {edita && <Text style={{ color: t.acentoTexto, fontSize: 12.5, fontWeight: '600', marginTop: 4 }}>Editar</Text>}
      </Pressable>
      <Switch value={a.activo} onValueChange={(v) => cambiar(a, v)} trackColor={{ true: t.a1, false: t.relleno2 }} thumbColor={IOS ? undefined : a.activo ? '#FFFFFF' : t.suave2} />
    </View>
  );
}
