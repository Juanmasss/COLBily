import { useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useApp } from '@/estado/app';
import { opsBol, planPasar } from '@/core/admin';
import { ctaNom, dispBol } from '@/core/cuentas';
import { money } from '@/core/pesos';
import { pasarPlata } from '@/data/admin';
import { Boton, Etiqueta, Ficha, Fichas, Mensaje, Pagina, Tarjeta, Texto } from '@/ui/base';
import { campo } from '@/ui/form';
import { CampoPesos } from '@/ui/pesos';

/** Pasar plata entre "sin dividir" y los bolsillos, o entre dos bolsillos (modal-pasar de la web). */
export default function Pasar() {
  const p = useLocalSearchParams<{ c: string; desde?: string; hacia?: string }>();
  const { sb, datos: d, recargar, tema: t } = useApp();
  const [desde, setDesde] = useState(p.desde || '');
  const [hacia0, setHacia] = useState(p.hacia || '');
  const [monto, setMonto] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  if (!d || !p.c) return <Pagina conEncabezado><Texto tono="suave">Cargando…</Texto></Pagina>;
  const ops = opsBol(d, p.c), haciaOps = ops.filter((o) => o[0] !== desde);
  const hacia = haciaOps.some((o) => o[0] === hacia0) ? hacia0 : (haciaOps[0] || [''])[0];
  const nd = desde ? ops.find((o) => o[0] === desde)?.[1] : 'Sin dividir';
  const pasar = async () => {
    if (!sb) return;
    const r = planPasar(d, { c: p.c, desde, hacia, monto });
    if (!r.ok) { setMsg(r.err); return; }
    setOcupado(true);
    try { await pasarPlata(sb, r); Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); await recargar(); router.back(); }
    catch (e) { setMsg((e as Error).message); } finally { setOcupado(false); }
  };
  return (
    <Pagina conEncabezado>
      <Texto tono="suave">En {ctaNom(d, p.c)} · no cambia el saldo, solo cómo está dividido</Texto>
      <Tarjeta estilo={{ gap: 4 }}>
        <Etiqueta>Sale de</Etiqueta>
        <Fichas>{ops.map(([id, nom]) => <Ficha key={id || 'sin'} texto={nom} on={id === desde} onPress={() => { setDesde(id); setMsg(null); }} />)}</Fichas>
        <Etiqueta>Va para</Etiqueta>
        <Fichas>{haciaOps.map(([id, nom]) => <Ficha key={id || 'sin'} texto={nom} on={id === hacia} onPress={() => { setHacia(id); setMsg(null); }} />)}</Fichas>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Etiqueta>¿Cuánto?</Etiqueta>
          <View style={{ flex: 1 }} />
          <Boton tipo="texto" texto="Todo" estilo={{ minHeight: 30, paddingHorizontal: 4 }} onPress={() => setMonto(String(Math.max(Math.floor(dispBol(d, p.c, desde)), 0)))} />
        </View>
        <CampoPesos centavos valor={monto} onCambio={(v) => { setMonto(v); setMsg(null); }} placeholder="0" estilo={{ ...campo(t), flex: undefined, paddingVertical: 12 }} />
        <Texto tono="suave" tam={12}>{nd} tiene {money(dispBol(d, p.c, desde))}</Texto>
      </Tarjeta>
      {msg && <Mensaje tono="mal" texto={msg} />}
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Boton tipo="tonal" texto="Cancelar" estilo={{ flex: 1 }} onPress={() => router.back()} />
        <Boton texto="Pasar" estilo={{ flex: 1.4 }} ocupado={ocupado} onPress={pasar} />
      </View>
    </Pagina>
  );
}
