import { useRef, useState } from 'react';
import { Alert, View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useApp } from '@/estado/app';
import type { Pedido } from '@/core/billetes';
import { ctaNom, esCaja, plataAct } from '@/core/cuentas';
import { hoyISO } from '@/core/fechas';
import { abrirPago, montoCuotas, pCuotas, validarPago, vistaPago, type FormPago } from '@/core/prestamos';
import { guardarPago } from '@/data/prestamos';
import type { Datos, Prestamo } from '@/data/tipos';
import { Boton, Etiqueta, Ficha, Fichas, Mensaje, Pagina, Tarjeta, Texto } from '@/ui/base';
import { HojaBilletes, type ResultadoB } from '@/ui/billetes';
import { CampoFecha } from '@/ui/fecha';
import { campo } from '@/ui/form';
import { CampoPesos } from '@/ui/pesos';

/** Te pagó todo, o un abono (modal-ppago de la web). Si paga menos, lo que falta lo sigue debiendo o se lo regalas. */
export default function PagoPrestamo() {
  const { id, modo } = useLocalSearchParams<{ id: string; modo: 'pago' | 'abono' }>();
  const { datos: d } = useApp();
  const p = d?.prestamos?.find((x) => x.id === id);
  if (!d || !p) return <Pagina conEncabezado><Texto tono="suave">Cargando…</Texto></Pagina>;
  return <Formulario d={d} p={p} f0={abrirPago(d, p, modo === 'abono' ? 'abono' : 'pago', hoyISO())} />;
}

function Formulario({ d, p, f0 }: { d: Datos; p: Prestamo; f0: FormPago }) {
  const { sb, recargar, tema: t } = useApp();
  const [f, setF] = useState(f0);
  const [msg, setMsg] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [hoja, setHoja] = useState<Pedido | null>(null);
  const resp = useRef<((r: ResultadoB | null) => void) | null>(null);
  const v = vistaPago(d, p, f);
  const pon = (x: Partial<FormPago>) => { setMsg(null); setF((a) => ({ ...a, ...x })); };
  const pedir = (pe: Pedido) => new Promise<ResultadoB | null>((res) => { resp.current = res; setHoja(pe); });
  const cerrar = (r: ResultadoB | null) => { const res = resp.current; resp.current = null; setHoja(null); res?.(r); };
  const guardar = async (val: Extract<ReturnType<typeof validarPago>, { ok: true }>) => {
    if (!sb) return;
    let din: ResultadoB = { billetes: null, monedas: 0, monedas_det: null };
    if (val.cuenta && esCaja(d, val.cuenta)) {
      const r = await pedir({ modo: 'ingreso', dir: 1, monto: val.monto, caja: val.cuenta, exacto: false, destino: null, titulo: val.titulo, sub: `${ctaNom(d, val.cuenta)} · dime con qué billetes` });
      if (!r) return; din = r;
    }
    setOcupado(true);
    try { await guardarPago(sb, d, p, val, din); Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); await recargar(); router.back(); }
    catch (e) { setMsg((e as Error).message); } finally { setOcupado(false); }
  };
  const ok = () => {
    const val = validarPago(d, p, f);
    if (!val.ok) { setMsg(val.err); return; }
    if (val.masDe) Alert.alert('Es más de lo que debe', val.masDe, [{ text: 'Cancelar', style: 'cancel' }, { text: 'Anotarlo igual', onPress: () => guardar(val) }]);
    else guardar(val);
  };
  return (
    <Pagina conEncabezado>
      <Stack.Screen options={{ title: v.titulo }} />
      <Texto tono="suave">{v.sub}</Texto>
      <Tarjeta estilo={{ gap: 4 }}>
        {v.cuotasOps.length > 0 && (
          <>
            <Etiqueta>¿Cuántas cuotas te pagó?</Etiqueta>
            <Fichas>{v.cuotasOps.map(([n, txt]) => <Ficha key={n} texto={txt} on={f.cuotas === n}
              onPress={() => pon(n > 0 ? { cuotas: n, monto: String(montoCuotas(d, p, n)) } : { cuotas: 0 })} />)}</Fichas>
          </>
        )}
        <Etiqueta>{v.labMonto}</Etiqueta>
        <CampoPesos centavos={v.centavos} valor={f.monto} autoFocus={f.modo === 'abono'} estilo={{ ...campo(t), flex: undefined, paddingVertical: 12 }}
          onCambio={(monto) => pon(pCuotas(p) && f.cuotas > 0 && Number(monto) !== montoCuotas(d, p, f.cuotas) ? { monto, cuotas: 0 } : { monto })} />
        <Etiqueta>Fecha</Etiqueta>
        <CampoFecha valor={f.fecha} onCambio={(fecha) => pon({ fecha })} />
        <Etiqueta>¿A dónde entró la plata?</Etiqueta>
        <Fichas>
          {plataAct(d).map((k) => <Ficha key={k.id} texto={k.nombre} on={f.a === k.id} onPress={() => pon({ a: k.id })} />)}
          <Ficha texto="Sin mover plata" on={f.a === 'nada'} onPress={() => pon({ a: 'nada' })} />
        </Fichas>
        <Texto tono="suave" tam={12}>Puede ser otra cuenta distinta a la que le prestaste.</Texto>
        {v.conFalta && (
          <>
            <Etiqueta>{v.labFalta}</Etiqueta>
            <Fichas>
              <Ficha texto="Me lo sigue debiendo (abono)" on={f.falta === 'debe'} onPress={() => pon({ falta: 'debe' })} />
              <Ficha texto="Se lo regalo" on={f.falta === 'regalo'} onPress={() => pon({ falta: 'regalo' })} />
            </Fichas>
          </>
        )}
        {!!v.resultado && <Texto tam={14} estilo={{ marginTop: 6 }}>{v.resultado}</Texto>}
      </Tarjeta>
      {msg && <Mensaje tono="mal" texto={msg} />}
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Boton tipo="tonal" texto="Cancelar" estilo={{ flex: 1 }} onPress={() => router.back()} />
        <Boton texto="Listo" estilo={{ flex: 1.4 }} ocupado={ocupado} onPress={ok} />
      </View>
      <HojaBilletes d={d} pedido={hoja} onListo={(r) => cerrar(r)} onCancelar={() => cerrar(null)} />
    </Pagina>
  );
}
