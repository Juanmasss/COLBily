import { useState } from 'react';
import { Text, View } from 'react-native';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useApp } from '@/estado/app';
import { cuadrarInicial, planCuadrar } from '@/core/admin';
import { DEN, MON, sumaB, type Conteo } from '@/core/billetes';
import { guardaMon, plataAct } from '@/core/cuentas';
import { money } from '@/core/pesos';
import { cuadrar } from '@/data/admin';
import type { Datos } from '@/data/tipos';
import { Boton, Etiqueta, Mensaje, Pagina, Tarjeta, Texto } from '@/ui/base';
import { FilaConteo } from '@/ui/billetes';
import { campo } from '@/ui/form';
import { CampoPesos } from '@/ui/pesos';

/**
 * Cuadrar saldos (Más, abajo, en la web): pones lo que tienes de verdad ahora y la app queda
 * mostrando exactamente eso, sin borrar ni cambiar ningún movimiento. En efectivo se cuentan los billetes.
 */
export default function Cuadrar() {
  const { datos: d } = useApp();
  if (!d) return <Pagina conEncabezado><Texto tono="suave">Cargando…</Texto></Pagina>;
  return <Formulario d={d} />;
}

function Formulario({ d }: { d: Datos }) {
  const { sb, recargar, tema: t } = useApp();
  const [ini] = useState(() => cuadrarInicial(d));
  const [ajb, setAjb] = useState(ini.ajb);
  const [ajm, setAjm] = useState(ini.ajm);
  const [saldos, setSaldos] = useState(ini.saldos);
  const [msg, setMsg] = useState<{ t: string; bien: boolean } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const tocar = (o: Conteo, den: number, k: number) => { const n = { ...o }; const c = (n[den] || 0) + k; if (c <= 0) delete n[den]; else n[den] = c; return n; };
  const L = plataAct(d);
  const ok = async () => {
    if (!sb) return;
    setOcupado(true); setMsg(null);
    try {
      await cuadrar(sb, planCuadrar(d, ajb, ajm, saldos));
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setMsg({ t: 'Cuadrado ✓', bien: true });
      recargar();
    } catch (e) { setMsg({ t: (e as Error).message, bien: false }); Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error); }
    finally { setOcupado(false); }
  };
  return (
    <Pagina conEncabezado>
      <Texto tono="suave" tam={13}>Esto es para <Text style={{ color: t.texto, fontWeight: '700' }}>cuadrar</Text> cuando algo no dé. Pon lo que tienes de verdad ahora mismo y la app queda mostrando exactamente eso.</Texto>
      {L.length ? L.map((k) => k.tipo === 'efectivo' ? (
        <Tarjeta key={k.id} estilo={{ gap: 2 }}>
          <Etiqueta>Billetes {guardaMon(d, k.id) ? 'y monedas ' : ''}que hay en {k.nombre}</Etiqueta>
          {DEN.slice().reverse().map((den) => <FilaConteo key={den} f={{ d: den, n: ajb[k.id]?.[den] || 0, max: null, lado: 'entra' }} etq=""
            onTocar={(n) => setAjb((a) => ({ ...a, [k.id]: tocar(a[k.id] || {}, den, n) }))} />)}
          {guardaMon(d, k.id) && MON.slice().reverse().map((den) => <FilaConteo key={'m' + den} f={{ d: den, n: ajm[k.id]?.[den] || 0, max: null, lado: 'mentra', moneda: true }} etq="moneda"
            onTocar={(n) => setAjm((a) => ({ ...a, [k.id]: tocar(a[k.id] || {}, den, n) }))} />)}
          <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 6, backgroundColor: t.relleno, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10 }}>
            <Text style={{ flex: 1, color: t.suave, fontSize: 14 }}>Suman</Text>
            <Text style={{ color: t.texto, fontSize: 17, fontWeight: '800' }}>{money(sumaB(ajb[k.id]) + (guardaMon(d, k.id) ? sumaB(ajm[k.id]) : 0))}</Text>
          </View>
        </Tarjeta>
      ) : (
        <Tarjeta key={k.id} estilo={{ gap: 4 }}>
          <Etiqueta>{k.nombre} ahora</Etiqueta>
          <CampoPesos centavos valor={saldos[k.id] ?? ''} onCambio={(v) => setSaldos((s) => ({ ...s, [k.id]: v }))} estilo={{ ...campo(t), flex: undefined, paddingVertical: 12 }} />
        </Tarjeta>
      )) : <Texto tono="suave">No hay cuentas</Texto>}
      <Texto tono="suave" tam={12}>Las cuentas vienen con lo que la app muestra hoy. El día de corte de cada tarjeta se cambia en Cuentas y tarjetas.</Texto>
      <Boton tipo="texto" texto="Cuentas y tarjetas ›" estilo={{ alignSelf: 'flex-start', paddingHorizontal: 0 }} onPress={() => router.push('/cuentas')} />
      {msg && <Mensaje tono={msg.bien ? 'bien' : 'mal'} texto={msg.t} />}
      <Boton texto="Cuadrar" ocupado={ocupado} onPress={ok} />
    </Pagina>
  );
}
