import { useCallback, useState } from 'react';
import { Alert, Image, Pressable, Text, View } from 'react-native';
import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useApp } from '@/estado/app';
import { DEN, MON, type Conteo } from '@/core/billetes';
import { FOTO_BILLETE, FOTO_MONEDA } from '@/core/billetes-img';
import { avisoBorrar, cabezaDetalle, filasDetalle, type FilaD } from '@/core/detalle';
import { money } from '@/core/pesos';
import type { Mov } from '@/core/movs';
import { borrarMov, cobroDe, partesPago, traerMov, type Cobro } from '@/data/movimientos';
import { Boton, Mensaje, Pagina, Tarjeta, Texto } from '@/ui/base';

/**
 * El detalle de un movimiento (el modal-detalle de la web): todo lo que tiene, y Editar / Eliminar.
 * Un pago con varias carteras se edita parte por parte (el ✎ de cada cartera).
 */
type Vista = { x: Mov; grupo: Mov[] | null; cobro: Cobro | null };

export default function Detalle() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { sb, datos: d, recargar, tema: t } = useApp();
  const [v, setV] = useState<Vista | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [borrando, setBorrando] = useState(false);

  /* se trae fresco cada vez que se ve (al volver de editarlo, ya sale cambiado) */
  useFocusEffect(useCallback(() => {
    if (!sb || !id) return;
    let vivo = true;
    (async () => {
      let x = await traerMov(sb, id);
      if (!x) { if (vivo) setError('Ese movimiento ya no existe'); return; }
      let grupo = x.pago_grupo ? await partesPago(sb, x.pago_grupo) : null;
      if (grupo && grupo.length < 2) grupo = null;
      if (grupo) x = grupo.find((r) => r.billetes || r.monedas_det) || grupo.find((r) => String(r.id) === String(x!.id)) || grupo[0];
      const cobro = await cobroDe(sb, x.id);
      if (vivo) { setV({ x, grupo, cobro }); setError(null); }
    })();
    return () => { vivo = false; };
  }, [sb, id]));

  const borrar = () => {
    if (!v || !d || !sb) return;
    const { aviso, grupo } = avisoBorrar(d, v.x, v.grupo, v.cobro);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    Alert.alert(grupo ? 'Eliminar el pago' : 'Eliminar', aviso, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Eliminar', style: 'destructive', onPress: async () => {
        setBorrando(true);
        try {
          await borrarMov(sb, v.x, grupo, !!v.cobro);
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          recargar();
          router.back();
        } catch (e) { setError((e as Error).message); }
        finally { setBorrando(false); }
      } },
    ]);
  };

  const cab = v ? cabezaDetalle(v.x, v.grupo) : null;
  return (
    <>
      <Stack.Screen options={{ title: cab?.tipo ?? 'Movimiento' }} />
      <Pagina conEncabezado>
        {error && <Mensaje tono="mal" texto={error} />}
        {!v || !d || !cab ? (!error && <Texto tono="suave">Cargando…</Texto>) : (
          <>
            <View style={{ alignItems: 'center', paddingVertical: 12 }}>
              <Text adjustsFontSizeToFit numberOfLines={1} style={{ color: cab.entra ? t.sube : t.baja, fontSize: 42, fontWeight: '800', fontVariant: ['tabular-nums'] }}>{cab.monto}</Text>
              <Texto tono="suave" tam={15}>{cab.tipo}</Texto>
            </View>
            <Tarjeta estilo={{ paddingVertical: 4 }}>
              {filasDetalle(d, v.x, v.grupo, v.cobro).map((f, i) => <FilaDet key={f.k + i} f={f} primera={i === 0} />)}
            </Tarjeta>
            {!v.grupo && <Boton texto="✎ Editar movimiento" onPress={() => router.push({ pathname: '/editar/[id]', params: { id: v.x.id } })} />}
            <Boton tipo="peligro" texto={v.grupo ? 'Eliminar el pago' : 'Eliminar'} ocupado={borrando} onPress={borrar} />
          </>
        )}
      </Pagina>
    </>
  );
}

function FilaDet({ f, primera }: { f: FilaD; primera: boolean }) {
  const { tema: t } = useApp();
  const color = f.tono === 'sube' ? t.sube : f.tono === 'baja' ? t.baja : f.tono === 'aviso' ? t.aviso : t.texto;
  return (
    <View style={{ paddingVertical: 11, borderTopWidth: primera ? 0 : 0.5, borderColor: t.linea, gap: 6 }}>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Text style={{ color: t.suave, fontSize: 13, width: 110 }}>{f.k}</Text>
        <View style={{ flex: 1, alignItems: 'flex-end', gap: 3 }}>
          {f.v ? <Text style={{ color, fontSize: 15, fontWeight: f.fuerte ? '700' : '500', textAlign: 'right' }}>{f.v}</Text> : null}
          <Eti txt={f.eti} />
          {f.prestamo && <Pressable hitSlop={8} onPress={() => router.push({ pathname: '/prestamo/[id]', params: { id: f.prestamo! } })}>
            <Text style={{ color: t.acentoTexto, fontSize: 13, fontWeight: '600' }}>Ver ›</Text></Pressable>}
          {f.nota && !f.lineas ? <Text style={{ color: t.suave, fontSize: 12, textAlign: 'right' }}>{f.nota}</Text> : null}
        </View>
      </View>
      {f.lineas && (
        <View style={{ gap: 6 }}>
          {f.lineas.map((l, i) => (
            <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: t.relleno, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 }}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ color: t.texto, fontSize: 14 }}>{l.izq}</Text>
                {l.sub ? <Text style={{ color: t.suave, fontSize: 12 }}>{l.sub}</Text> : null}
                <Eti txt={l.eti} />
              </View>
              <Text style={{ color: t.texto, fontSize: 14, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{l.der}</Text>
              {l.editar && (
                <Pressable hitSlop={8} onPress={() => router.push({ pathname: '/editar/[id]', params: { id: l.editar! } })}>
                  <Text style={{ color: t.acentoTexto, fontSize: 16 }}>✎</Text>
                </Pressable>
              )}
            </View>
          ))}
          {f.nota ? <Text style={{ color: t.suave, fontSize: 12 }}>{f.nota}</Text> : null}
        </View>
      )}
      {f.billetes && <Billetes b={f.billetes.b} m={f.billetes.m} />}
    </View>
  );
}

/** "en la papelera", "extracto"… */
function Eti({ txt }: { txt?: string }) {
  const { tema: t } = useApp();
  if (!txt) return null;
  return <Text style={{ color: t.avisoTexto, backgroundColor: t.avisoSuave, fontSize: 11, fontWeight: '600', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, overflow: 'hidden', alignSelf: 'flex-start' }}>{txt}</Text>;
}

/** los billetes y monedas con su foto (chipsBM de la web) */
function Billetes({ b, m }: { b: Conteo; m: Conteo }) {
  const { tema: t } = useApp();
  const chip = (key: string, foto: string, moneda: boolean, n: number, den: number) => (
    <View key={key} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: t.relleno, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 5 }}>
      <Image source={{ uri: foto }} style={moneda ? { width: 20, height: 20, borderRadius: 10 } : { width: 40, height: 19, borderRadius: 3 }} />
      <Text style={{ color: t.texto, fontSize: 13, fontVariant: ['tabular-nums'] }}>{n} × {money(den)}</Text>
    </View>
  );
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'flex-end' }}>
      {DEN.slice().reverse().filter((x) => b[x]).map((x) => chip('b' + x, `data:image/jpeg;base64,${FOTO_BILLETE[x]}`, false, b[x], x))}
      {MON.slice().reverse().filter((x) => m[x]).map((x) => chip('m' + x, `data:image/png;base64,${FOTO_MONEDA[x]}`, true, m[x], x))}
    </View>
  );
}
