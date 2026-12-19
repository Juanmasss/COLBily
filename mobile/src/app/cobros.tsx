import { useCallback, useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, Text, View, type ScrollViewInstance } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { objetivo } from '@/estado/objetivos';
import { useApp } from '@/estado/app';
import { moverMes, recargarCobros, useCobros, verLista } from '@/estado/cobros';
import { administrar, avisoQuitar, historial, listaActual, listasAct, mesKey, mesesMulti, papeleraListas, vistaCobros, type FilaCobro } from '@/core/cobros';
import { cap, MESES_N } from '@/core/fechas';
import { money } from '@/core/pesos';
import { quitarCobro, restaurarLista } from '@/data/cobros';
import { Boton, Ficha, IOS, Mensaje, Pagina, Tarjeta, Texto, hexA } from '@/ui/base';
import { Seccion } from '@/ui/movs';

/**
 * Cobros (la página de la web): las listas de lo que te pagan o de lo que pagas, mes a mes.
 * ✓ marca pagado (pregunta la cuenta y, en efectivo, los billetes); ×n paga varios meses en un solo
 * movimiento; ✎ edita. Quitar a alguien no toca sus pagos ni sus movimientos.
 */
export default function Cobros() {
  const { sb, datos: d, recargar, tema: t } = useApp();
  const { C, error, cobl, mes, cargando } = useCobros();
  const [verHist, setVerHist] = useState(false);
  const [verAdmin, setVerAdmin] = useState(false);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const tabs = useRef<ScrollViewInstance>(null);
  const pos = useRef<Record<string, number>>({});
  useFocusEffect(useCallback(() => { if (sb) recargarCobros(sb); }, [sb]));
  if (!d || !C) return <Pagina conEncabezado>{error ? <Mensaje tono="mal" texto={error} /> : <Texto tono="suave">Cargando…</Texto>}</Pagina>;
  const l = listaActual(C, cobl), mk = mesKey(mes), v = vistaCobros(d, C, l, mk);
  const L = listasAct(C), pap = papeleraListas(C);

  const tocar = async (f: FilaCobro) => {
    if (!sb) return;
    Haptics.selectionAsync();
    if (!f.pagado) return router.push({ pathname: '/cobro/pagar', params: { pid: f.p.id, meses: mk } });
    const { ex, aviso } = avisoQuitar(C, f.p, mk);
    const hacer = async () => {
      setOcupado(f.p.id);
      try { await quitarCobro(sb, ex); await Promise.all([recargarCobros(sb), recargar()]); } finally { setOcupado(null); }
    };
    if (aviso) Alert.alert('Quitar el pago', aviso, [{ text: 'Cancelar', style: 'cancel' }, { text: 'Quitar', style: 'destructive', onPress: hacer }]);
    else hacer();
  };
  const multi = (f: FilaCobro) => {
    const pago = v.pago;
    Alert.alert(`${f.p.nombre} · ${pago ? 'pagar varios meses' : 'pagó varios meses'}`,
      `Desde ${MESES_N[mes.getMonth()]} ${mes.getFullYear()} · ${money(f.monto)} al mes · queda un solo movimiento por el total`,
      [...[2, 3, 6].map((n) => ({ text: `×${n}`, onPress: () => {
        const meses = mesesMulti(C, f.p.id, mk, n);
        if (!meses.length) return Alert.alert('Esos meses ya están pagos');
        router.push({ pathname: '/cobro/pagar', params: { pid: f.p.id, meses: meses.join(',') } });
      } })), { text: 'Cancelar', style: 'cancel' as const }],
      // Android solo muestra 3 botones (se come el Cancelar): tocar afuera o atrás lo cierra
      { cancelable: true });
  };
  return (
    <Pagina conEncabezado onRefrescar={() => sb && recargarCobros(sb)} refrescando={cargando}>
      <Texto tono="suave">{l ? v.T.sb : 'Listas de lo que te pagan y de lo que pagas'}</Texto>
      <ScrollView ref={tabs} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {L.map((x) => (
          <View key={x.id} onLayout={(e) => { pos.current[x.id] = e.nativeEvent.layout.x; if (l && x.id === l.id) tabs.current?.scrollTo({ x: Math.max(0, e.nativeEvent.layout.x - 8), animated: false }); }}>
            <Ficha texto={`${x.icono} ${x.nombre}`} on={!!l && x.id === l.id} onPress={() => { verLista(x.id); tabs.current?.scrollTo({ x: Math.max(0, (pos.current[x.id] ?? 0) - 8), animated: true }); }} />
          </View>
        ))}
        <Ficha texto="＋ Nueva lista" on={false} onPress={() => router.push({ pathname: '/cobro/lista', params: { id: 'nueva' } })} />
      </ScrollView>

      <Tarjeta estilo={{ gap: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Flecha txt="‹" onPress={() => moverMes(-1)} />
          <Text numberOfLines={1} adjustsFontSizeToFit style={{ flex: 1, color: t.texto, fontSize: 17, fontWeight: '700', textAlign: 'center' }}>{cap(MESES_N[mes.getMonth()])} {mes.getFullYear()}</Text>
          <Flecha txt="›" onPress={() => moverMes(1)} />
        </View>
        {/* el progreso va en su propia fila: así nunca se corta, aunque los montos sean grandes o la letra del teléfono esté grande */}
        <View style={{ gap: 6 }}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
            <Text style={{ color: v.pago ? t.baja : t.sube, fontSize: 17, fontWeight: '800' }}>{v.prog} <Text style={{ color: t.suave, fontSize: 13, fontWeight: '600' }}>{v.pago ? 'pagados' : 'pagaron'}</Text></Text>
            <Text numberOfLines={1} adjustsFontSizeToFit style={{ flex: 1, color: t.suave, fontSize: 13, textAlign: 'right' }}>{v.progMonto}</Text>
          </View>
          <View style={{ height: 6, borderRadius: 3, backgroundColor: t.relleno2, overflow: 'hidden' }}>
            <View style={{ width: `${Math.round(v.frac * 100)}%`, height: 6, borderRadius: 3, backgroundColor: v.pago ? t.baja : t.sube }} />
          </View>
        </View>
        {v.vacio ? <Texto tono="suave">{v.vacio}</Texto> : v.secciones.map((s) => (
          <View key={s.titulo + (s.grupo?.id ?? '_')} style={{ gap: 2 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 8 }}>
              <Text style={{ flex: 1, color: t.suave2, fontSize: 12, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 }}>{s.titulo}</Text>
              {s.grupo && <Pressable hitSlop={8} onPress={() => router.push({ pathname: '/cobro/grupo', params: { id: s.grupo!.id } })}>
                <Text style={{ color: t.acentoTexto, fontSize: 13, fontWeight: '600' }}>✎ Editar grupo</Text></Pressable>}
            </View>
            {s.vacio && <Texto tono="suave" tam={13}>{s.vacio}</Texto>}
            {s.filas.map((f) => <FilaC key={f.p.id} f={f} pago={v.pago} ocupado={ocupado === f.p.id}
              onTick={() => tocar(f)} onMulti={() => multi(f)} onEditar={() => router.push({ pathname: '/cobro/persona', params: { id: f.p.id } })} />)}
          </View>
        ))}
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
          <View ref={objetivo('cobro-nueva')} collapsable={false} style={{ flex: 1 }}><Boton tipo="tonal" texto={v.T.nuevo} estilo={{ flex: 1 }} desactivado={!l} onPress={() => l && router.push({ pathname: '/cobro/persona', params: { id: 'nueva', lista: l.id } })} /></View>
          <Boton tipo="tonal" texto="+ Nuevo grupo" estilo={{ flex: 1 }} desactivado={!l} onPress={() => router.push({ pathname: '/cobro/grupo', params: { id: 'nuevo' } })} />
        </View>
      </Tarjeta>

      {l && (
        <>
          <Plegable titulo={v.T.hist} abierto={verHist} onPress={() => setVerHist((x) => !x)}>
            {historial(C, l).map((h) => (
              <View key={h.mes} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 }}>
                <Text style={{ color: t.texto, width: 120, fontSize: 14 }}>{cap(h.mes)}</Text>
                <View style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: t.relleno2, overflow: 'hidden' }}>
                  <View style={{ width: `${h.pct}%`, height: 6, backgroundColor: v.pago ? t.baja : t.sube }} />
                </View>
                <Text style={{ color: t.suave, fontSize: 12, width: 36, textAlign: 'right' }}>{h.n}/{h.de}</Text>
                <Text style={{ color: v.pago ? t.baja : t.texto, fontSize: 13, fontWeight: '700', minWidth: 74, textAlign: 'right' }}>{money(h.total)}</Text>
              </View>
            ))}
            {!historial(C, l).length && <Texto tono="suave">Aún no hay {v.pago ? 'pagos' : 'cobros'} registrados</Texto>}
          </Plegable>
          <Plegable titulo={v.T.admin} abierto={verAdmin} onPress={() => setVerAdmin((x) => !x)}>
            {administrar(C, l, mk).length ? <Texto tono="suave" tam={12}>Lo de cada uno en {MESES_N[mes.getMonth()]} {mes.getFullYear()}.</Texto> : <Texto tono="suave">No hay nadie</Texto>}
            {administrar(C, l, mk).map((a) => (
              <Pressable key={a.p.id} onPress={() => router.push({ pathname: '/cobro/persona', params: { id: a.p.id } })}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, borderTopWidth: 0.5, borderColor: t.linea }}>
                <View style={{ flex: 1 }}><Texto peso="600">{a.p.nombre}</Texto><Texto tono="suave" tam={12}>{a.sub}</Texto></View>
                <Text style={{ color: t.texto, fontWeight: '700' }}>{money(a.monto)}</Text>
                <Text style={{ color: t.acentoTexto, fontSize: 16 }}>✎</Text>
              </Pressable>
            ))}
          </Plegable>
          <Boton tipo="texto" texto="✎ Editar esta lista" estilo={{ alignSelf: 'center' }} onPress={() => router.push({ pathname: '/cobro/lista', params: { id: l.id } })} />
        </>
      )}

      {pap.length > 0 && (
        <>
          <Seccion titulo="🗑 Listas en la papelera" />
          <Tarjeta estilo={{ gap: 8 }}>
            {pap.map((x) => (
              <View key={x.l.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Text style={{ fontSize: 22 }}>{x.l.icono}</Text>
                <View style={{ flex: 1 }}><Texto peso="600">{x.l.nombre}</Texto><Texto tono="suave" tam={12}>{x.sub}</Texto></View>
                <Boton tipo="tonal" texto="↺ Recuperar" estilo={{ minHeight: 36 }} ocupado={ocupado === x.l.id} onPress={async () => {
                  if (!sb) return; setOcupado(x.l.id);
                  try { await restaurarLista(sb, x.l.id); verLista(x.l.id); await recargarCobros(sb); } catch (e) { Alert.alert('No se pudo', (e as Error).message); } finally { setOcupado(null); }
                }} />
              </View>
            ))}
          </Tarjeta>
          <Texto tono="suave" tam={12}>Sus personas, pagos y movimientos siguen ahí. Recupérala cuando quieras.</Texto>
        </>
      )}
    </Pagina>
  );
}

function FilaC({ f, pago, ocupado, onTick, onMulti, onEditar }: { f: FilaCobro; pago: boolean; ocupado: boolean; onTick: () => void; onMulti: () => void; onEditar: () => void }) {
  const { tema: t } = useApp();
  const color = !f.pagado ? t.texto : f.solo ? t.suave : pago ? t.baja : t.sube;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, borderTopWidth: 0.5, borderColor: t.linea, opacity: ocupado ? 0.5 : 1 }}>
      <Pressable onPress={onTick} disabled={ocupado} hitSlop={6} accessibilityRole="checkbox" accessibilityState={{ checked: f.pagado }}
        accessibilityLabel={f.pagado ? `Quitar el pago de ${f.p.nombre}` : `Marcar pagado a ${f.p.nombre}`}
        style={{ width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', borderWidth: 2,
          borderColor: f.pagado ? (f.solo ? t.suave : pago ? t.baja : t.sube) : t.borde,
          backgroundColor: f.pagado ? (f.solo ? 'transparent' : pago ? t.bajaSuave : t.subeSuave) : 'transparent' }}>
        <Text style={{ color: f.pagado ? color : t.tenue, fontSize: 16, fontWeight: '800' }}>✓</Text>
      </Pressable>
      <View style={{ flex: 1 }}>
        <Texto peso="600" lineas={1}>{f.p.nombre}</Texto>
        <Texto tono="suave" tam={12} lineas={2}>{f.sub}{f.auto ? <Text style={{ color: t.acentoTexto }}>{' · ' + f.auto}</Text> : null}</Texto>
      </View>
      <Text style={{ color, fontWeight: '700', fontVariant: ['tabular-nums'], textDecorationLine: f.solo ? 'underline' : 'none' }}>{money(f.monto)}</Text>
      {!f.baja && <Chico txt="×n" onPress={onMulti} />}
      {!f.baja && <Chico txt="✎" onPress={onEditar} acento />}
    </View>
  );
}
function Chico({ txt, onPress, acento }: { txt: string; onPress: () => void; acento?: boolean }) {
  const { tema: t } = useApp();
  return (
    <Pressable onPress={onPress} hitSlop={4} android_ripple={{ color: hexA(t.a1, 0.2), borderless: true }}
      style={({ pressed }) => ({ minWidth: 34, height: 34, borderRadius: 17, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center',
        backgroundColor: acento ? t.a1Suave : t.relleno2, opacity: IOS && pressed ? 0.6 : 1 })}>
      <Text style={{ color: acento ? t.acentoTexto : t.texto, fontSize: 14, fontWeight: '700' }}>{txt}</Text>
    </Pressable>
  );
}
function Flecha({ txt, onPress }: { txt: string; onPress: () => void }) {
  const { tema: t } = useApp();
  return (
    <Pressable onPress={() => { Haptics.selectionAsync(); onPress(); }} hitSlop={6}
      style={{ width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: t.relleno2 }}>
      <Text style={{ color: t.texto, fontSize: 20, fontWeight: '600', marginTop: -2 }}>{txt}</Text>
    </Pressable>
  );
}
function Plegable({ titulo, abierto, onPress, children }: { titulo: string; abierto: boolean; onPress: () => void; children: React.ReactNode }) {
  const { tema: t } = useApp();
  return (
    <Tarjeta estilo={{ gap: 4 }}>
      <Pressable onPress={onPress} style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Text style={{ flex: 1, color: t.texto, fontSize: 16, fontWeight: '600' }}>{titulo}</Text>
        <Text style={{ color: t.suave, fontSize: 16 }}>{abierto ? '▴' : '▾'}</Text>
      </Pressable>
      {abierto && <View style={{ marginTop: 6 }}>{children}</View>}
    </Tarjeta>
  );
}
