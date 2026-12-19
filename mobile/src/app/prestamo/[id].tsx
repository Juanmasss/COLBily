import { useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useApp } from '@/estado/app';
import { detallePrestamo, pTotal } from '@/core/prestamos';
import { money } from '@/core/pesos';
import { borrarPrestamo, quitarPago } from '@/data/prestamos';
import { Boton, Mensaje, Pagina, Tarjeta, Texto } from '@/ui/base';

/** Un préstamo y sus pagos (modal-pdet de la web). Quitar un pago o el préstamo no borra movimientos. */
export default function DetallePrestamo() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { sb, datos: d, recargar, tema: t } = useApp();
  const [msg, setMsg] = useState<string | null>(null);
  const p = d?.prestamos?.find((x) => x.id === id);
  if (!d || !p) return <Pagina conEncabezado><Texto tono="suave">{d ? 'Ese préstamo ya no existe' : 'Cargando…'}</Texto></Pagina>;
  const x = detallePrestamo(d, p);
  const quitar = (pid: string) => Alert.alert('¿Quitar este pago?', 'Vuelve a quedar debiendo eso.\nEl movimiento de la plata que entró NO se borra (si quieres, bórralo en Movimientos).', [
    { text: 'Cancelar', style: 'cancel' }, { text: 'Quitar', style: 'destructive', onPress: async () => {
      if (!sb) return; try { await quitarPago(sb, pid); await recargar(); } catch (e) { setMsg((e as Error).message); }
    } }]);
  const borrar = () => Alert.alert(`¿Eliminar este préstamo de ${money(pTotal(p))} a ${p.persona.trim()}?`, 'Sus movimientos (lo que salió y lo que te pagó) se quedan como están.', [
    { text: 'Cancelar', style: 'cancel' }, { text: 'Eliminar', style: 'destructive', onPress: async () => {
      if (!sb) return; try { await borrarPrestamo(sb, p.id); await recargar(); router.back(); } catch (e) { setMsg((e as Error).message); }
    } }]);
  return (
    <Pagina conEncabezado>
      <Stack.Screen options={{ title: x.titulo }} />
      <Texto tono="suave">{x.sub}</Texto>
      <Tarjeta estilo={{ paddingVertical: 4 }}>
        <Linea k="Debe" primera><Text style={{ color: x.saldo > 0 ? t.baja : t.sube, fontWeight: '700', fontSize: 15 }}>{x.saldo > 0 ? money(x.saldo) : 'Nada: está al día ✓'}</Text></Linea>
        {x.cuotas && <Linea k="Cuotas"><Texto tam={14} estilo={{ textAlign: 'right' }}>{x.cuotas}</Texto></Linea>}
        {x.regalo && <Linea k="Le regalaste"><Texto tam={14}>{x.regalo}</Texto></Linea>}
        <Linea k="Abonos y pagos">
          {x.pagos.length ? x.pagos.map((q) => (
            <View key={q.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: t.relleno, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8, marginBottom: 6, alignSelf: 'stretch' }}>
              <Text style={{ flex: 1, color: t.suave, fontSize: 12 }}>{q.texto}</Text>
              <Text style={{ color: t.texto, fontWeight: '700' }}>{money(q.monto)}</Text>
              <Pressable hitSlop={8} onPress={() => quitar(q.id)} accessibilityLabel="Quitar este pago"><Text style={{ color: t.baja, fontSize: 15 }}>✕</Text></Pressable>
            </View>
          )) : <Texto tono="suave" tam={14}>Todavía ninguno</Texto>}
        </Linea>
      </Tarjeta>
      <Texto tono="suave" tam={12}>Quitar un pago o el préstamo no borra sus movimientos: tu plata queda como está. Si quieres, los borras en Movimientos.</Texto>
      {msg && <Mensaje tono="mal" texto={msg} />}
      {x.saldo > 0 && (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Boton tipo="tonal" texto="＋ Abono" estilo={{ flex: 1 }} onPress={() => router.push({ pathname: '/prestamo/pago', params: { id: p.id, modo: 'abono' } })} />
          <Boton texto="Pagó todo" estilo={{ flex: 1 }} onPress={() => router.push({ pathname: '/prestamo/pago', params: { id: p.id, modo: 'pago' } })} />
        </View>
      )}
      <Boton tipo="peligro" texto="🗑 Eliminar el préstamo" onPress={borrar} />
    </Pagina>
  );
}

function Linea({ k, primera, children }: { k: string; primera?: boolean; children: React.ReactNode }) {
  const { tema: t } = useApp();
  return (
    <View style={{ gap: 6, paddingVertical: 11, borderTopWidth: primera ? 0 : 0.5, borderColor: t.linea }}>
      <Text style={{ color: t.suave, fontSize: 13 }}>{k}</Text>
      <View style={{ alignItems: 'flex-start' }}>{children}</View>
    </View>
  );
}
