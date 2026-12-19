import { Pressable, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { useTema } from '@/estado/app';
import { filaMov, NOMTP, type Mov, type TipoMov } from '@/core/movs';
import { money } from '@/core/pesos';
import type { Datos } from '@/data/tipos';
import { IOS, Texto, hexA } from './base';

/** Una fila de movimiento (filaMov de la web): ícono, qué fue, detalle y monto. Al tocarla abre el detalle. */
export function FilaMovUI({ d, x, primera, onPress }: { d: Datos; x: Mov; primera?: boolean; onPress: () => void }) {
  const t = useTema();
  const f = filaMov(d, x);
  return (
    <Pressable onPress={() => { Haptics.selectionAsync(); onPress(); }} android_ripple={{ color: hexA(t.a1, 0.15) }}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12,
        borderTopWidth: primera ? 0 : 0.5, borderColor: t.linea, backgroundColor: IOS && pressed ? t.relleno : 'transparent' })}>
      <Text style={{ fontSize: 22, width: 30, textAlign: 'center' }}>{f.ico}</Text>
      <View style={{ flex: 1 }}>
        <Texto peso="600" lineas={1}>{f.titulo}</Texto>
        <Texto tono="suave" tam={12} lineas={2}>{f.sub}</Texto>
      </View>
      <Text style={{ color: f.entra ? t.sube : t.baja, fontWeight: '700', fontSize: 15, fontVariant: ['tabular-nums'] }}>{f.monto}</Text>
      <Text style={{ color: t.tenue, fontSize: 17 }}>›</Text>
    </Pressable>
  );
}

/** Las sumas por tipo (pillsSumas de la web) */
export function Pildoras({ sumas }: { sumas: Record<string, number> | null | undefined }) {
  const t = useTema();
  const ks = (['gasto', 'ingreso', 'pago_tc', 'traslado'] as TipoMov[]).filter((k) => sumas && Number(sumas[k]));
  if (!ks.length) return null;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 16, paddingTop: 12 }}>
      {ks.map((k) => (
        <View key={k} style={{ backgroundColor: t.relleno2, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 6 }}>
          <Text style={{ color: t.suave, fontSize: 13 }}>{NOMTP[k]} <Text style={{ fontWeight: '700', color: k === 'ingreso' ? t.sube : k === 'traslado' ? t.texto : t.baja }}>{money(Number(sumas![k]))}</Text></Text>
        </View>
      ))}
    </View>
  );
}

/** Título de una sección (los h2 de la web), con un contador gris al lado */
export function Seccion({ titulo, cuenta }: { titulo: string; cuenta?: string }) {
  const t = useTema();
  return (
    <Text style={{ color: t.texto, fontSize: 20, fontWeight: '700', marginTop: 8 }}>
      {titulo}{cuenta ? <Text style={{ color: t.suave, fontSize: 14, fontWeight: '500' }}>{'  '}{cuenta}</Text> : null}
    </Text>
  );
}
