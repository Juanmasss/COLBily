import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { DateTimePicker } from '@expo/ui/community/datetime-picker';
import { fechaCorta, fechaD, hoyISO, iso, sumarDias } from '@/core/fechas';
import { useTema } from '@/estado/app';
import { Ficha, IOS } from './base';

/**
 * Escoger la fecha: Hoy / Ayer a un toque, y el calendario NATIVO para otra
 * (el compacto de iOS en iPhone; el diálogo de Material en Android).
 */
export function CampoFecha({ valor, onCambio }: { valor: string; onCambio: (f: string) => void }) {
  const t = useTema();
  const [abierto, setAbierto] = useState(false);
  const hoy = hoyISO(), ayer = sumarDias(hoy, -1);
  const otra = valor !== hoy && valor !== ayer;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
      <Ficha texto="Hoy" on={valor === hoy} onPress={() => onCambio(hoy)} />
      <Ficha texto="Ayer" on={valor === ayer} onPress={() => onCambio(ayer)} />
      {IOS ? (
        <DateTimePicker value={fechaD(valor)} mode="date" display="compact" maximumDate={new Date(2100, 0, 1)}
          accentColor={t.a1} themeVariant={t.claro ? 'light' : 'dark'}
          onValueChange={(_e, d) => onCambio(iso(d))} />
      ) : (
        <>
          <Pressable onPress={() => setAbierto(true)} android_ripple={{ color: t.a1Suave }}
            style={{ paddingHorizontal: 14, paddingVertical: 9, borderRadius: 10, borderWidth: 1, overflow: 'hidden',
              borderColor: otra ? t.a1 : t.borde, backgroundColor: otra ? t.a1Suave : t.relleno2 }}>
            <Text style={{ color: otra ? t.acentoTexto : t.texto, fontSize: 15 }}>📅 {otra ? fechaCorta(valor) : 'Otra fecha'}</Text>
          </Pressable>
          {abierto && (
            <DateTimePicker value={fechaD(valor)} mode="date" accentColor={t.a1} themeVariant={t.claro ? 'light' : 'dark'}
              positiveButton={{ label: 'Listo' }} negativeButton={{ label: 'Cancelar' }}
              onChange={(e, d) => { setAbierto(false); if (e.type === 'set' && d) onCambio(iso(d)); }} />
          )}
        </>
      )}
    </View>
  );
}
