import { useRef, useState } from 'react';
import { View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useApp } from '@/estado/app';
import { recargarCobros, ultimoCobro, useCobros } from '@/estado/cobros';
import type { Pedido } from '@/core/billetes';
import { abrirCobro, planCobro, vistaCobro, type FormCobro } from '@/core/cobros';
import { bolsDe, esCaja, plataAct, tarjAct } from '@/core/cuentas';
import { guardarCobro } from '@/data/cobros';
import { Boton, Etiqueta, Ficha, Fichas, Mensaje, Pagina, Tarjeta, Texto } from '@/ui/base';
import { HojaBilletes, type ResultadoB } from '@/ui/billetes';
import { CampoFecha } from '@/ui/fecha';

/** Marcar pagado (el modal-cobro de la web): a qué cuenta entró o de cuál salió, el bolsillo y el día. */
export default function Pagar() {
  const { pid, meses: m } = useLocalSearchParams<{ pid: string; meses: string }>();
  const { sb, datos: d, recargar } = useApp();
  const { C } = useCobros();
  const meses = String(m || '').split(',').filter(Boolean);
  const p = C?.personas.find((x) => x.id === pid);
  const [f, setF] = useState<FormCobro | null>(() => (d && C && p ? abrirCobro(d, C, p, meses, new Date(), ultimoCobro) : null));
  const [msg, setMsg] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [hoja, setHoja] = useState<Pedido | null>(null);
  const resp = useRef<((r: ResultadoB | null) => void) | null>(null);
  if (!d || !C || !p || !f) return <Pagina conEncabezado><Texto tono="suave">Cargando…</Texto></Pagina>;
  const v = vistaCobro(d, C, p, meses), conTC = v.pago && f.kind === 'tc' && tarjAct(d).length > 0;
  const ops = conTC ? tarjAct(d) : plataAct(d), sel = conTC ? f.tc : f.cuenta;
  const bols = conTC || !f.cuenta ? [] : bolsDe(d, f.cuenta);
  const pon = (x: Partial<FormCobro>) => { setMsg(null); setF((a) => ({ ...a!, ...x })); };
  const pedir = (pe: Pedido) => new Promise<ResultadoB | null>((res) => { resp.current = res; setHoja(pe); });
  const cerrar = (r: ResultadoB | null) => { const res = resp.current; resp.current = null; setHoja(null); res?.(r); };
  const marcar = async () => {
    if (!sb) return;
    const plan = planCobro(d, C, p, meses, { ...f, bol: bols.some((b) => b.id === f.bol) ? f.bol : '' });
    if (!plan.ok) { setMsg(plan.err); return; }
    Object.assign(ultimoCobro, { cuenta: f.cuenta, tc: f.tc });
    let fila = plan.fila;
    if (esCaja(d, plan.cuenta)) {
      const r = await pedir({ modo: plan.pago ? 'gasto' : 'ingreso', dir: plan.pago ? -1 : 1, monto: plan.total, caja: plan.cuenta, exacto: false, destino: null, titulo: plan.titulo, sub: plan.sub });
      if (!r) return;
      fila = { ...fila, ...r };
    } else fila = { ...fila, billetes: null, monedas: 0, monedas_det: null };
    setOcupado(true);
    try {
      await guardarCobro(sb, fila, plan.pagos);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await Promise.all([recargarCobros(sb), recargar()]);
      router.back();
    } catch (e) { setMsg((e as Error).message); } finally { setOcupado(false); }
  };
  return (
    <Pagina conEncabezado>
      <Stack.Screen options={{ title: v.titulo }} />
      <Texto tono="suave">{v.sub}</Texto>
      <Tarjeta estilo={{ gap: 4 }}>
        {v.conKind && (
          <>
            <Etiqueta>¿Con qué pagaste?</Etiqueta>
            <Fichas>
              <Ficha texto="💵 Cuenta" on={!conTC} onPress={() => pon({ kind: 'cta' })} />
              <Ficha texto="💳 Tarjeta" on={conTC} onPress={() => pon({ kind: 'tc' })} />
            </Fichas>
          </>
        )}
        <Etiqueta>{conTC ? '¿Con qué tarjeta?' : v.pago ? '¿De qué cuenta salió?' : '¿A qué cuenta entró?'}</Etiqueta>
        <Fichas>{ops.map((k) => <Ficha key={k.id} texto={k.nombre} on={k.id === sel} onPress={() => pon(conTC ? { tc: k.id } : { cuenta: k.id, bol: '' })} />)}</Fichas>
        {bols.length > 0 && (
          <>
            <Etiqueta>{v.pago ? '¿De qué bolsillo sale?' : '¿A qué bolsillo entra?'}</Etiqueta>
            <Fichas>
              <Ficha texto="Sin dividir" on={!f.bol} onPress={() => pon({ bol: '' })} />
              {bols.map((b) => <Ficha key={b.id} texto={`${b.icono} ${b.nombre}`} on={b.id === f.bol} onPress={() => pon({ bol: b.id })} />)}
            </Fichas>
          </>
        )}
        <Etiqueta>{v.labFecha}</Etiqueta>
        <CampoFecha valor={f.fecha} onCambio={(fecha) => pon({ fecha })} />
      </Tarjeta>
      <Texto tono="suave" tam={12}>{v.hint}</Texto>
      {msg && <Mensaje tono="mal" texto={msg} />}
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Boton tipo="tonal" texto="Cancelar" estilo={{ flex: 1 }} onPress={() => router.back()} />
        <Boton texto={v.boton} estilo={{ flex: 1.4 }} ocupado={ocupado} onPress={marcar} />
      </View>
      <HojaBilletes d={d} pedido={hoja} onListo={(r) => cerrar(r)} onCancelar={() => cerrar(null)} />
    </Pagina>
  );
}
