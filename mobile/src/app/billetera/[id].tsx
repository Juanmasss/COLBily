import { useState } from 'react';
import { Alert, Image, Pressable, Text, View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { objetivo } from '@/estado/objetivos';
import { useApp } from '@/estado/app';
import { billetera } from '@/core/admin';
import { DEN, MON } from '@/core/billetes';
import { FOTO_BILLETE, FOTO_MONEDA } from '@/core/billetes-img';
import { sinDividir } from '@/core/cuentas';
import { money } from '@/core/pesos';
import { restaurarBolsillo } from '@/data/admin';
import { Boton, Etiqueta, Mensaje, Pagina, Tarjeta, Texto, hexA } from '@/ui/base';

/**
 * Al tocar una cuenta en Cartera (el modal-billetera de la web): el total, los bolsillos
 * (cuánto es de cada cosa, pasar plata, crear, papelera) y, en efectivo, los billetes que hay.
 */
export default function Billetera() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { sb, datos: d, recargar, tema: t } = useApp();
  const [verPap, setVerPap] = useState(false);
  const [ocupado, setOcupado] = useState<string | null>(null);
  if (!d || !id) return <Pagina conEncabezado><Texto tono="suave">Cargando…</Texto></Pagina>;
  const w = billetera(d, id);
  const recuperar = (bid: string) => {
    const x = d.bolsillos.find((b) => b.id === bid);
    const hacer = async () => {
      if (!sb) return; setOcupado(bid);
      try { await restaurarBolsillo(sb, bid); await recargar(); } catch (e) { Alert.alert('No se pudo', (e as Error).message); } finally { setOcupado(null); }
    };
    if (x && x.saldo > 0) Alert.alert('Recuperar bolsillo', `"${x.nombre}" vuelve con ${money(x.saldo)}, que salen de lo que está sin dividir (${money(sinDividir(d, x.cuenta))}). ¿Sigo?`,
      [{ text: 'Cancelar', style: 'cancel' }, { text: 'Sí, recuperar', onPress: hacer }]);
    else hacer();
  };
  const pasar = (hacia: string) => router.push({ pathname: '/pasar', params: { c: id, desde: '', hacia } });
  return (
    <Pagina conEncabezado>
      <Stack.Screen options={{ title: w.nombre }} />
      <Texto tono="suave">{w.sub}</Texto>
      <Tarjeta estilo={{ flexDirection: 'row', alignItems: 'center' }}>
        <Texto tono="suave2" peso="600" estilo={{ flex: 1 }}>Total</Texto>
        <Text adjustsFontSizeToFit numberOfLines={1} style={{ color: w.total < 0 ? t.baja : t.texto, fontSize: 28, fontWeight: '800', fontVariant: ['tabular-nums'] }}>{money(w.total)}</Text>
      </Tarjeta>

      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Etiqueta>Bolsillos</Etiqueta>
        <View style={{ flex: 1 }} />
        {w.bolsillos.length > 0 && <Boton tipo="texto" texto="⇄ Pasar plata" estilo={{ minHeight: 32, paddingHorizontal: 4 }} onPress={() => pasar(w.bolsillos[0].id)} />}
      </View>
      {w.bolsillos.length ? (
        <Tarjeta estilo={{ paddingVertical: 4 }}>
          {w.bolsillos.map((b, i) => (
            <Pressable key={b.id} onPress={() => { Haptics.selectionAsync(); pasar(b.id); }} android_ripple={{ color: hexA(t.a1, 0.15) }}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 11, borderTopWidth: i ? 0.5 : 0, borderColor: t.linea }}>
              <Text style={{ fontSize: 22, width: 30, textAlign: 'center' }}>{b.icono}</Text>
              <View style={{ flex: 1, gap: 5 }}>
                <Texto peso="600" lineas={1}>{b.nombre}</Texto>
                <View style={{ height: 5, borderRadius: 3, backgroundColor: t.relleno2, overflow: 'hidden' }}>
                  <View style={{ width: `${b.pct}%`, height: 5, borderRadius: 3, backgroundColor: t.a1 }} />
                </View>
              </View>
              <Text style={{ color: b.saldo < 0 ? t.baja : t.texto, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{money(b.saldo)}</Text>
              <Pressable hitSlop={8} onPress={() => router.push({ pathname: '/bolsillo/[id]', params: { id: b.id, cuenta: id } })} accessibilityLabel="Editar bolsillo">
                <Text style={{ color: t.acentoTexto, fontSize: 17 }}>✎</Text>
              </Pressable>
            </Pressable>
          ))}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 11, borderTopWidth: 0.5, borderColor: t.linea }}>
            <Text style={{ fontSize: 18, width: 30, textAlign: 'center', color: t.suave }}>∗</Text>
            <View style={{ flex: 1 }}>
              <Texto peso="600">Sin dividir</Texto>
              <Texto tono="suave" tam={12}>lo que no está en ningún bolsillo</Texto>
            </View>
            <Text style={{ color: w.sinDividir < 0 ? t.baja : t.texto, fontWeight: '700', fontVariant: ['tabular-nums'], marginRight: 22 }}>{money(w.sinDividir)}</Text>
          </View>
        </Tarjeta>
      ) : <Texto tono="suave" tam={13}>{w.vacioBols}</Texto>}
      {w.avisoBols && <Mensaje tono="normal" texto={w.avisoBols} />}
      <View ref={objetivo('bol-nuevo')} collapsable={false}><Boton tipo="tonal" texto="+ Nuevo bolsillo" onPress={() => router.push({ pathname: '/bolsillo/[id]', params: { id: 'nuevo', cuenta: id } })} /></View>
      {w.papelera.length > 0 && (
        <Tarjeta estilo={{ gap: 6 }}>
          <Pressable onPress={() => setVerPap((v) => !v)}><Texto peso="600">🗑 Papelera ({w.papelera.length}) {verPap ? '▴' : '▾'}</Texto></Pressable>
          {verPap && w.papelera.map((b) => (
            <View key={b.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Text style={{ fontSize: 20 }}>{b.icono}</Text>
              <View style={{ flex: 1 }}><Texto>{b.nombre}</Texto><Texto tono="suave" tam={12}>{b.usos ?? 0} movimiento{b.usos === 1 ? '' : 's'}</Texto></View>
              <Boton tipo="tonal" texto="↺ Recuperar" estilo={{ minHeight: 36 }} ocupado={ocupado === b.id} onPress={() => recuperar(b.id)} />
            </View>
          ))}
        </Tarjeta>
      )}

      {w.caja && (
        <>
          <Etiqueta>{w.titB}</Etiqueta>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {DEN.slice().reverse().map((den) => <Celda key={'b' + den} den={den} n={w.billetes[den] || 0} foto={`data:image/jpeg;base64,${FOTO_BILLETE[den]}`} moneda={false} />)}
            {w.gm && MON.slice().reverse().map((den) => <Celda key={'m' + den} den={den} n={w.monedas[den] || 0} foto={`data:image/png;base64,${FOTO_MONEDA[den]}`} moneda />)}
          </View>
          <Tarjeta estilo={{ flexDirection: 'row', alignItems: 'center' }}>
            <Texto tono="suave" tam={13} estilo={{ flex: 1 }}>{w.labTot}</Texto>
            <Text style={{ color: t.texto, fontSize: 18, fontWeight: '800' }}>{money(w.totalB)}</Text>
          </Tarjeta>
          {w.aviso && <Mensaje tono="normal" texto={w.aviso} />}
        </>
      )}
    </Pagina>
  );
}

function Celda({ den, n, foto, moneda }: { den: number; n: number; foto: string; moneda: boolean }) {
  const { tema: t } = useApp();
  return (
    <View style={{ width: '48%', flexGrow: 1, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: t.tarjeta, borderRadius: 14, padding: 10, opacity: n ? 1 : 0.45,
      borderWidth: 0.5, borderColor: t.borde }}>
      <View style={{ width: 56, alignItems: 'center' }}>
        <Image source={{ uri: foto }} style={moneda ? { width: 30, height: 30, borderRadius: 15 } : { width: 56, height: 26, borderRadius: 4 }} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ color: t.texto, fontSize: 14, fontWeight: '700' }}>{n} {moneda ? (n === 1 ? 'moneda' : 'monedas') : n === 1 ? 'billete' : 'billetes'}</Text>
        <Text style={{ color: t.suave, fontSize: 11 }} numberOfLines={1}>{money(den)}{n ? ' · ' + money(n * den) : ''}</Text>
      </View>
    </View>
  );
}
