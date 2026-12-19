import { useState } from 'react';
import { Alert, ScrollView, TextInput, View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useApp } from '@/estado/app';
import { tutorialEvento } from '@/estado/tutorial';
import { recargarCobros, useCobros } from '@/estado/cobros';
import { abrirPersona, bajaDe, listaActual, listaDe, mesKey, nuevoSvc, planPersona, vistaPersona, type FormPersona } from '@/core/cobros';
import { DIAS_PAGO } from '@/core/admin';
import { hoyISO } from '@/core/fechas';
import { guardarPersona, quitarPersona } from '@/data/cobros';
import { Boton, Etiqueta, Ficha, Fichas, Mensaje, Pagina, Tarjeta, Texto } from '@/ui/base';
import { CampoHora } from '@/ui/fecha';
import { campo, Quitar } from '@/ui/form';
import { CampoPesos } from '@/ui/pesos';

/** Una persona que te paga (o un pago que haces) en una lista de Cobros (el "modal" de la web). id = "nueva" + lista. */
export default function PersonaCobro() {
  const { id, lista } = useLocalSearchParams<{ id: string; lista?: string }>();
  const { datos: d } = useApp();
  const { C, cobl, mes } = useCobros();
  const pid = id === 'nueva' ? null : id;
  const p = pid ? C?.personas.find((x) => x.id === pid) : undefined;
  const l = C ? (p ? listaDe(C, p.lista_id || undefined) || listaActual(C, cobl) : listaDe(C, lista) || listaActual(C, cobl)) : null;
  if (!d || !C || !l) return <Pagina conEncabezado><Texto tono="suave">Cargando…</Texto></Pagina>;
  return <Formulario f0={abrirPersona(d, C, pid, l, mesKey(mes))} />;
}

function Formulario({ f0 }: { f0: FormPersona }) {
  const { sb, datos: d, recargar, tema: t } = useApp();
  const { C } = useCobros();
  const [f, setF] = useState(f0);
  const [msg, setMsg] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState<'' | 'g' | 'q'>('');
  if (!d || !C) return null;
  const v = vistaPersona(d, C, f);
  const pon = (x: Partial<FormPersona>) => { setMsg(null); setF((a) => ({ ...a, ...x })); };
  const p = f.id ? C.personas.find((x) => x.id === f.id) : undefined;
  const ctaAuto = v.ctas.some((k) => k.id === f.cta) ? f.cta : v.ctas[0]?.id ?? null;
  const guardar = async () => {
    if (!sb) return;
    const plan = planPersona(d, C, { ...f, cta: ctaAuto }, hoyISO());
    if (!plan.ok) { setMsg(plan.err); return; }
    setOcupado('g');
    try {
      await guardarPersona(sb, f.id, plan.rpc, plan.cambios, plan.auto);
      tutorialEvento('cobro');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await Promise.all([recargarCobros(sb), recargar()]);
      router.back();
    } catch (e) { setMsg((e as Error).message); } finally { setOcupado(''); }
  };
  const quitar = () => {
    if (!p || !sb) return;
    const { baja, aviso } = bajaDe(C, p);
    Alert.alert(v.quitar!, aviso, [{ text: 'Cancelar', style: 'cancel' }, { text: 'Quitar', style: 'destructive', onPress: async () => {
      setOcupado('q');
      try { await quitarPersona(sb, p.id, baja); await recargarCobros(sb); router.back(); } catch (e) { setMsg((e as Error).message); } finally { setOcupado(''); }
    } }]);
  };
  return (
    <Pagina conEncabezado>
      <Stack.Screen options={{ title: v.titulo }} />
      <Texto tono="suave">{v.sub}</Texto>
      <Tarjeta estilo={{ gap: 4 }}>
        <Etiqueta>Nombre</Etiqueta>
        <TextInput value={f.nombre} onChangeText={(nombre) => pon({ nombre })} maxLength={40} placeholder={v.placeholder} placeholderTextColor={t.tenue}
          autoFocus={!f.id} selectionColor={t.a1} cursorColor={t.a1} returnKeyType="done" style={{ ...campo(t), flex: undefined, paddingVertical: 12 }} />
        <Etiqueta>Grupo</Etiqueta>
        <Fichas>{v.grupos.map(([id, n]) => <Ficha key={id || 'sin'} texto={n} on={f.grupo === id} onPress={() => pon({ grupo: id })} />)}</Fichas>
        <Etiqueta>Categoría del movimiento</Etiqueta>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {v.catOps.map(([id, n]) => <Ficha key={id || 'lista'} texto={n} on={f.categoria === id} onPress={() => pon({ categoria: id })} />)}
        </ScrollView>
        {v.v5 && v.conDia && (
          <>
            <Etiqueta>Día del mes</Etiqueta>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {DIAS_PAGO.map(([n, txt]) => <Ficha key={n} texto={n === 1 || n === 31 ? txt : String(n)} on={f.dia === n} onPress={() => pon({ dia: n })} />)}
            </ScrollView>
            <Texto tono="suave" tam={12}>{v.hintDia}</Texto>
          </>
        )}
      </Tarjeta>

      <Tarjeta estilo={{ gap: 8 }}>
        <Etiqueta>{v.T.svc}</Etiqueta>
        {f.svc.map((s, i) => (
          <View key={s.k} style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
            <TextInput value={s.servicio} onChangeText={(servicio) => pon({ svc: f.svc.map((x, j) => (j === i ? { ...x, servicio } : x)) })} placeholder={v.T.ph}
              placeholderTextColor={t.tenue} selectionColor={t.a1} cursorColor={t.a1} returnKeyType="done" style={{ ...campo(t), flex: 1.3 }} />
            <CampoPesos centavos={false} valor={s.monto} onCambio={(monto) => pon({ svc: f.svc.map((x, j) => (j === i ? { ...x, monto } : x)) })} placeholder="8.500" estilo={campo(t)} />
            <Quitar onPress={() => pon({ svc: f.svc.filter((_, j) => j !== i) })} />
          </View>
        ))}
        <Boton tipo="tonal" texto="+ Agregar servicio" onPress={() => pon({ svc: [...f.svc, nuevoSvc()] })} />
      </Tarjeta>

      {v.v5 && (
        <Tarjeta estilo={{ gap: 4 }}>
          <Etiqueta>¿Marcarlo solo cada mes?</Etiqueta>
          <Fichas>
            <Ficha texto="No, lo marco yo" on={!f.auto} onPress={() => pon({ auto: false })} />
            <Ficha texto="⚡ Marcar solo" on={f.auto} onPress={() => pon({ auto: true })} />
          </Fichas>
          {f.auto && (
            <>
              <Etiqueta>{v.labCta}</Etiqueta>
              {v.ctas.length ? <Fichas>{v.ctas.map((k) => <Ficha key={k.id} texto={`${k.tipo === 'tarjeta' ? '💳' : '🏦'} ${k.nombre}`} on={k.id === ctaAuto} onPress={() => pon({ cta: k.id })} />)}</Fichas>
                : <Texto tono="suave" tam={13}>No tienes cuentas virtuales (banco, Nequi…).</Texto>}
              <View style={{ flexDirection: 'row', gap: 16, alignItems: 'flex-start', marginTop: 4 }}>
                <View style={{ gap: 4 }}><Etiqueta>¿A qué hora?</Etiqueta><CampoHora valor={f.hora} onCambio={(hora) => pon({ hora })} /></View>
                <View style={{ gap: 4, flex: 1 }}><Etiqueta>¿Qué día?</Etiqueta><Texto peso="600">{v.diaAuto}</Texto></View>
              </View>
            </>
          )}
          <Texto tono="suave" tam={12}>{vistaPersona(d, C, { ...f, cta: ctaAuto }).hintAuto}</Texto>
        </Tarjeta>
      )}

      {msg && <Mensaje tono="mal" texto={msg} />}
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Boton tipo="tonal" texto="Cancelar" estilo={{ flex: 1 }} onPress={() => router.back()} />
        <Boton texto="Guardar" estilo={{ flex: 1.4 }} ocupado={ocupado === 'g'} onPress={guardar} />
      </View>
      {v.quitar && <Boton tipo="peligro" texto={v.quitar} ocupado={ocupado === 'q'} onPress={quitar} />}
    </Pagina>
  );
}
