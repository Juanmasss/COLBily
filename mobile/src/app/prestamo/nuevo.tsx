import { useRef, useState } from 'react';
import { TextInput, View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useApp } from '@/estado/app';
import type { Pedido } from '@/core/billetes';
import { ctaNom, esCaja, esTC, plataAct, tarjAct } from '@/core/cuentas';
import { calcularCuotas, type Cuotas } from '@/core/cuotas';
import { hoyISO } from '@/core/fechas';
import { money } from '@/core/pesos';
import { clavePer, personasSugeridas, validarPrestamo, vistaPrestamo, type FormPrestamo } from '@/core/prestamos';
import { guardarPrestamo, type Cq } from '@/data/prestamos';
import { Boton, Etiqueta, Ficha, Fichas, Mensaje, Pagina, Tarjeta, Texto } from '@/ui/base';
import { HojaBilletes, type ResultadoB } from '@/ui/billetes';
import { CampoFecha } from '@/ui/fecha';
import { campo, CuotasCampo } from '@/ui/form';
import { CampoPesos } from '@/ui/pesos';

/** Prestar plata o anotar una deuda (modal-prestamo de la web). */
export default function NuevoPrestamo() {
  const { persona } = useLocalSearchParams<{ persona?: string }>();
  const { sb, datos: d, recargar, tema: t } = useApp();
  const [f, setF] = useState<FormPrestamo>({ persona: persona || '', monto: '', fecha: hoyISO(), nota: '', de: null });
  const [cq, setCq] = useState<Cuotas>({ n: 1, fuente: null, tasa: '', valor: '' });
  const [msg, setMsg] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [hoja, setHoja] = useState<Pedido | null>(null);
  const resp = useRef<((r: ResultadoB | null) => void) | null>(null);
  if (!d) return <Pagina conEncabezado><Texto tono="suave">Cargando…</Texto></Pagina>;
  const v = vistaPrestamo(d, f), sug = personasSugeridas(d).slice(0, 8);
  const ops: [string, string][] = [...plataAct(d).map((k): [string, string] => [k.id, k.nombre]), ...tarjAct(d).map((k): [string, string] => [k.id, '💳 ' + k.nombre]), ['nada', 'No salió plata']];
  const pon = (x: Partial<FormPrestamo>) => { setMsg(null); setF((a) => ({ ...a, ...x })); };
  const pedir = (pe: Pedido) => new Promise<ResultadoB | null>((res) => { resp.current = res; setHoja(pe); });
  const cerrar = (r: ResultadoB | null) => { const res = resp.current; resp.current = null; setHoja(null); res?.(r); };
  const ok = async () => {
    if (!sb) return;
    const val = validarPrestamo(f);
    if (!val.ok) { setMsg(val.err); return; }
    let c: Cq = { cuotas: null, cuota_valor: null, tasa_mensual: null };
    if (val.cuenta && esTC(d, val.cuenta)) { const x = calcularCuotas(val.monto, cq); if (!x.ok) { setMsg(x.err); return; } c = x.fila as Cq; }
    let din: ResultadoB = { billetes: null, monedas: 0, monedas_det: null };
    if (val.cuenta && esCaja(d, val.cuenta)) {
      const r = await pedir({ modo: 'gasto', dir: -1, monto: val.monto, caja: val.cuenta, exacto: false, destino: null,
        titulo: `Le prestas ${money(val.monto)} a ${val.persona}`, sub: `${ctaNom(d, val.cuenta)} · dime con qué billetes` });
      if (!r) return; din = r;
    }
    setOcupado(true);
    try { await guardarPrestamo(sb, d, { ...val, cq: c }, din); Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); await recargar(); router.back(); }
    catch (e) { setMsg((e as Error).message); } finally { setOcupado(false); }
  };
  return (
    <Pagina conEncabezado>
      <Stack.Screen options={{ title: v.titulo }} />
      <Texto tono="suave">Sale de tu cuenta y queda anotado quién te debe. Si no salió plata (te deben un trabajo, una venta…), escoge No salió plata.</Texto>
      <Tarjeta estilo={{ gap: 4 }}>
        <Etiqueta>¿A quién?</Etiqueta>
        <TextInput value={f.persona} onChangeText={(persona) => pon({ persona })} maxLength={40} placeholder="ej. Hannah" placeholderTextColor={t.tenue} autoFocus={!persona}
          selectionColor={t.a1} cursorColor={t.a1} returnKeyType="done" style={{ ...campo(t), flex: undefined, paddingVertical: 12 }} />
        {sug.length > 0 && <Fichas>{sug.map((n) => <Ficha key={n} texto={n} on={clavePer(n) === clavePer(f.persona)} onPress={() => pon({ persona: n })} />)}</Fichas>}
        <Etiqueta>¿Cuánto?</Etiqueta>
        <CampoPesos centavos={v.centavos} valor={f.monto} onCambio={(monto) => pon({ monto })} placeholder="30.000" estilo={{ ...campo(t), flex: undefined, paddingVertical: 12 }} />
        <Etiqueta>Fecha</Etiqueta>
        <CampoFecha valor={f.fecha} onCambio={(fecha) => pon({ fecha })} />
        <Etiqueta>¿De dónde salió la plata?</Etiqueta>
        <Fichas>{ops.map(([id, n]) => <Ficha key={id} texto={n} on={f.de === id} onPress={() => pon({ de: id })} />)}</Fichas>
        {!!v.hint && <Texto tono="suave" tam={12}>{v.hint}</Texto>}
        {v.tc && (
          <>
            <CuotasCampo monto={Number(f.monto) || 0} c={cq} onCambio={setCq} />
            <Texto tono="suave" tam={12}>Te paga por cuotas, con los mismos intereses de la tarjeta.</Texto>
          </>
        )}
        <Etiqueta>¿Para qué? (opcional)</Etiqueta>
        <TextInput value={f.nota} onChangeText={(nota) => pon({ nota })} maxLength={120} placeholder="ej. para pedir un carro" placeholderTextColor={t.tenue}
          selectionColor={t.a1} cursorColor={t.a1} returnKeyType="done" style={{ ...campo(t), flex: undefined, paddingVertical: 12 }} />
      </Tarjeta>
      {msg && <Mensaje tono="mal" texto={msg} />}
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Boton tipo="tonal" texto="Cancelar" estilo={{ flex: 1 }} onPress={() => router.back()} />
        <Boton texto={v.boton} estilo={{ flex: 1.4 }} ocupado={ocupado} onPress={ok} />
      </View>
      <HojaBilletes d={d} pedido={hoja} onListo={(r) => cerrar(r)} onCancelar={() => cerrar(null)} />
    </Pagina>
  );
}
