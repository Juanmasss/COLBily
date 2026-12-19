import { useState } from 'react';
import { Alert, Pressable, ScrollView, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { objetivo } from '@/estado/objetivos';
import { useApp } from '@/estado/app';
import { PALETAS } from '@/core/paletas';
import { temaDe } from '@/core/tema';
import { textoMonedas } from '@/core/admin';
import { sumaB } from '@/core/billetes';
import { guardaMon, plataAct } from '@/core/cuentas';
import { contarMonedas } from '@/data/admin';
import { EXCEL_MIN, progresoExcel, textoBloqueo } from '@/core/descarga';
import { TextoB } from '@/ui/graficas';
import { Apariencia, TuBase } from '@/ui/apariencia';
import { Etiqueta, Ficha, Fichas, Icono, IOS, Mensaje, Tarjeta, Texto } from '@/ui/base';

/**
 * Ajustes › Colores: las 21 paletas de la web. La que escojas se guarda en tu base,
 * así que la web también cambia (y al revés). Los estilos de la web no aplican aquí:
 * el aspecto es el nativo de cada teléfono.
 */
export default function Ajustes() {
  const { tema: t, cambiarTema } = useApp();
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <ScrollView style={{ flex: 1, backgroundColor: t.fondo }} contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: 40 }}>
      <View ref={objetivo('excel')} collapsable={false} style={{ gap: 10 }}><DescargarExcel /></View>
      <Monedas />
      <Apariencia />
      <Texto tono="suave2" tam={13} peso="700" estilo={{ marginTop: 8 }}>COLORES</Texto>
      <Texto tono="suave">Colores de COLBily. Se guarda en tu base: la web también cambia.</Texto>
      {msg && <Mensaje tono="mal" texto={msg} />}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {PALETAS.map((p) => {
          const x = temaDe(p.id);
          const on = p.id === t.id;
          return (
            <Pressable key={p.id} onPress={async () => {
              Haptics.selectionAsync();
              setMsg(await cambiarTema(p.id));
            }} style={({ pressed }) => [{ width: '48%', flexGrow: 1, borderRadius: IOS ? 20 : 16, overflow: 'hidden',
              borderWidth: on ? 2.5 : 1, borderColor: on ? t.a1 : t.borde, transform: [{ scale: pressed ? 0.97 : 1 }] }]}>
              <View style={{ backgroundColor: x.fondo, padding: 12, gap: 8 }}>
                <View style={{ backgroundColor: x.tarjeta, borderRadius: 12, padding: 10, gap: 6 }}>
                  <Text style={{ color: x.suave, fontSize: 11 }}>Total</Text>
                  <Text style={{ color: x.texto, fontSize: 18, fontWeight: '800' }}>$1.234.567</Text>
                  <View style={{ flexDirection: 'row', gap: 6 }}>
                    <View style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: x.a1 }} />
                    <View style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: x.a2 }} />
                  </View>
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Text style={{ color: x.texto, fontWeight: '700', fontSize: 14, flex: 1 }} numberOfLines={1}>{p.n}</Text>
                  {on ? <Icono ios="checkmark.circle.fill" android="check_circle" tam={18} color={x.a1} /> : null}
                </View>
                <Text style={{ color: x.suave, fontSize: 12 }} numberOfLines={2}>{p.d}</Text>
              </View>
            </Pressable>
          );
        })}
      </View>
      <TuBase />
    </ScrollView>
  );
}

/** ¿Contar monedas? (la tarjeta ap-mon de la web): se guarda en la base, para todas las cuentas en efectivo */
/** Descargar en Excel (en la web también está en Ajustes): con o sin detalles; se desbloquea con el tiempo */
function DescargarExcel() {
  const { datos: d, tema: t } = useApp();
  if (!d) return null;
  const p = progresoExcel(d);
  const fila = (det: boolean) => (
    <Pressable onPress={() => { Haptics.selectionAsync(); router.push({ pathname: '/excel', params: { det: det ? '1' : '0' } }); }}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, opacity: pressed ? 0.6 : p.ok ? 1 : 0.5,
        borderTopWidth: det ? 0 : 0.5, borderColor: t.linea })}>
      <Text style={{ fontSize: 22 }}>{det ? '📊' : '📄'}</Text>
      <View style={{ flex: 1 }}>
        <Text style={{ color: t.texto, fontSize: 15, fontWeight: '600' }}>Descargar movimientos {det ? 'con' : 'sin'} detalles</Text>
        <Text style={{ color: t.suave, fontSize: 12.5 }}>{det ? 'Categorías, descripción y gráficas' : 'Fecha, tipo, cuenta y monto · sin categorías'}</Text>
      </View>
      <Text style={{ color: t.suave, fontSize: 20 }}>›</Text>
    </Pressable>
  );
  return (
    <>
      <Texto tono="suave2" tam={13} peso="700">DESCARGAR EN EXCEL · NO SE GUARDA EN LA APP</Texto>
      {!p.ok && (
        <Tarjeta estilo={{ gap: 8 }}>
          <Texto tam={14}>🔒 Tu Excel se desbloquea cuando lleves {EXCEL_MIN.movs} movimientos y {EXCEL_MIN.dias} días anotando.</Texto>
          <View style={{ height: 8, borderRadius: 4, backgroundColor: t.relleno2, overflow: 'hidden' }}>
            <View style={{ width: `${p.pct}%`, height: 8, borderRadius: 4, backgroundColor: t.a1 }} />
          </View>
          <TextoB txt={textoBloqueo(p)} tam={12.5} />
        </Tarjeta>
      )}
      <Tarjeta estilo={{ paddingVertical: 2 }}>{fila(true)}{fila(false)}</Tarjeta>
    </>
  );
}

function Monedas() {
  const { sb, datos: d, recargar } = useApp();
  const [msg, setMsg] = useState<{ t: string; tono: 'bien' | 'mal' | 'normal' } | null>(null);
  if (!d) return null;
  const poner = (on: boolean) => {
    if (on === d.contarMonedas || !sb) return;
    const hacer = async () => {
      setMsg({ t: 'Guardando…', tono: 'normal' });
      try {
        await contarMonedas(sb, on);
        await recargar();
        setMsg({ t: on ? 'Listo: ahora cuenta tus monedas en Más › Cuadrar saldos ✓' : 'Listo: ya no se cuentan las monedas ✓', tono: 'bien' });
      } catch (e) { setMsg({ t: (e as Error).message, tono: 'mal' }); }
    };
    if (!on && plataAct(d).some((k) => guardaMon(d, k.id) && sumaB(d.monederos[k.id]) > 0))
      Alert.alert('Dejar de contar monedas', 'Tus monedas dejan de contarse: el saldo de tus cuentas en efectivo baja en lo que valen. ¿Seguro?',
        [{ text: 'Cancelar', style: 'cancel' }, { text: 'Sí, dejar de contar', style: 'destructive', onPress: hacer }]);
    else hacer();
  };
  return (
    <Tarjeta estilo={{ gap: 4 }}>
      <Etiqueta>¿Contar monedas?</Etiqueta>
      <Fichas>
        <Ficha texto="No, solo billetes" on={!d.contarMonedas} onPress={() => poner(false)} />
        <Ficha texto="Sí, contar monedas" on={d.contarMonedas} onPress={() => poner(true)} />
      </Fichas>
      <Texto tono="suave" tam={12}>{textoMonedas(d)}</Texto>
      {msg && <Mensaje tono={msg.tono} texto={msg.t} />}
    </Tarjeta>
  );
}
