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

/** Una fecha que puede quedar vacía (el "Desde" y "Hasta" del buscador): vacía no filtra */
export function FechaOpcional({ valor, onCambio, vacio }: { valor: string; onCambio: (f: string) => void; vacio: string }) {
  const t = useTema();
  const [abierto, setAbierto] = useState(false);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      {IOS && valor ? (
        <DateTimePicker value={fechaD(valor)} mode="date" display="compact" accentColor={t.a1} themeVariant={t.claro ? 'light' : 'dark'}
          onValueChange={(_e, d) => onCambio(iso(d))} />
      ) : (
        <Pressable onPress={() => (IOS ? onCambio(hoyISO()) : setAbierto(true))} android_ripple={{ color: t.a1Suave }}
          style={{ paddingHorizontal: 14, paddingVertical: 9, borderRadius: IOS ? 18 : 10, borderWidth: IOS ? 0 : 1, overflow: 'hidden',
            borderColor: valor ? t.a1 : t.borde, backgroundColor: valor ? t.a1Suave : t.relleno2 }}>
          <Text style={{ color: valor ? t.acentoTexto : t.suave, fontSize: 15 }}>📅 {valor ? fechaCorta(valor) : vacio}</Text>
        </Pressable>
      )}
      {!!valor && (
        <Pressable onPress={() => onCambio('')} hitSlop={8}>
          <Text style={{ color: t.suave, fontSize: 14 }}>✕ Quitar</Text>
        </Pressable>
      )}
      {!IOS && abierto && (
        <DateTimePicker value={valor ? fechaD(valor) : new Date()} mode="date" accentColor={t.a1} themeVariant={t.claro ? 'light' : 'dark'}
          positiveButton={{ label: 'Listo' }} negativeButton={{ label: 'Cancelar' }}
          onChange={(e, d) => { setAbierto(false); if (e.type === 'set' && d) onCambio(iso(d)); }} />
      )}
    </View>
  );
}

/** Escoger la hora ("08:00"): la rueda compacta de iOS en iPhone; el reloj de Material en Android */
export function CampoHora({ valor, onCambio }: { valor: string; onCambio: (h: string) => void }) {
  const t = useTema();
  const [abierto, setAbierto] = useState(false);
  const [H, M] = (valor || '08:00').split(':').map(Number);
  const fecha = new Date(2000, 0, 1, H || 0, M || 0);
  const aTexto = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  if (IOS) return (
    <View style={{ alignItems: 'flex-start' }}>
      <DateTimePicker value={fecha} mode="time" display="compact" accentColor={t.a1} themeVariant={t.claro ? 'light' : 'dark'} onValueChange={(_e, d) => onCambio(aTexto(d))} />
    </View>
  );
  const h12 = `${((H + 11) % 12) + 1}:${String(M || 0).padStart(2, '0')} ${H < 12 ? 'a. m.' : 'p. m.'}`;
  return (
    <View style={{ flexDirection: 'row' }}>
      <Pressable onPress={() => setAbierto(true)} android_ripple={{ color: t.a1Suave }}
        style={{ paddingHorizontal: 14, paddingVertical: 9, borderRadius: 10, borderWidth: 1, overflow: 'hidden', borderColor: t.a1, backgroundColor: t.a1Suave }}>
        <Text style={{ color: t.acentoTexto, fontSize: 15 }}>🕗 {h12}</Text>
      </Pressable>
      {abierto && (
        <DateTimePicker value={fecha} mode="time" accentColor={t.a1} themeVariant={t.claro ? 'light' : 'dark'}
          positiveButton={{ label: 'Listo' }} negativeButton={{ label: 'Cancelar' }}
          onChange={(e, d) => { setAbierto(false); if (e.type === 'set' && d) onCambio(aTexto(d)); }} />
      )}
    </View>
  );
}
