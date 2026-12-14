import { useCallback, useEffect, useRef, useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { SegmentedControl } from '@expo/ui/community/segmented-control';
import * as Haptics from 'expo-haptics';
import { useApp } from '@/estado/app';
import type { Pedido } from '@/core/billetes';
import {
  abrirEdicion, avisosEdicion, billetesEdicion, cambiarTipo, datosPartes, filaEditada, firmaPartes, sumaPartesE, validarEdicion, vistaEdicion,
  type Edicion, type ParteE,
} from '@/core/editar';
import { fechaMedia } from '@/core/fechas';
import { nombreMov, partesDe, type TipoMov } from '@/core/movs';
import { money } from '@/core/pesos';
import { cobroDe, guardarEdicion, traerMov, type Cobro } from '@/data/movimientos';
import type { Datos } from '@/data/tipos';
import { Boton, Etiqueta, Ficha, Fichas, IOS, Mensaje, Pagina, Tarjeta, Texto } from '@/ui/base';
import { HojaBilletes, type ResultadoB } from '@/ui/billetes';
import { CampoFecha } from '@/ui/fecha';
import { CuotasCampo, Division } from '@/ui/form';
import { CampoPesos } from '@/ui/pesos';

/**
 * Editar un movimiento (el modal-editar de la web): tipo, cuentas, bolsillos, categoría o división,
 * cuotas, monto, fecha y resumen. Si cambia la plata en efectivo, pregunta otra vez con qué billetes.
 */
const TIPOS: Record<TipoMov, string> = { gasto: 'Gasto', ingreso: 'Ingreso', pago_tc: 'Pago TC', traslado: 'Traslado' };
let llave = 1e6;

export default function Editar() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { sb, datos: d } = useApp();
  const [e, setE] = useState<Edicion | null>(null);
  const [cobro, setCobro] = useState<Cobro | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!sb || !id || !d) return;
    let vivo = true;
    (async () => {
      const x = await traerMov(sb, id);
      if (!vivo) return;
      if (!x) { setError('Ese movimiento ya no existe'); return; }
      setE(abrirEdicion(d, x));
      setCobro(await cobroDe(sb, x.id));
    })();
    return () => { vivo = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- se abre una vez con los datos de ese momento
  }, [sb, id]);
  if (error) return <Pagina conEncabezado><Mensaje tono="mal" texto={error} /></Pagina>;
  if (!e || !d) return <Pagina conEncabezado><Texto tono="suave">Cargando…</Texto></Pagina>;
  return <Formulario d={d} e0={e} cobro={cobro} />;
}

function Formulario({ d, e0, cobro }: { d: Datos; e0: Edicion; cobro: Cobro | null }) {
  const { sb, recargar, tema: t } = useApp();
  const [e1, setE] = useState(e0);
  const [msg, setMsg] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [hoja, setHoja] = useState<Pedido | null>(null);
  const respuesta = useRef<((r: ResultadoB | null) => void) | null>(null);
  const v = vistaEdicion(d, e1), e = v.e, x = e.x;
  const pon = (c: Partial<Edicion>) => { setMsg(null); setE((a) => ({ ...vistaEdicion(d, a).e, ...c })); };
  const n = filaEditada(d, e);
  const avisos = avisosEdicion(d, e, d.anclas, cobro);
  const montoTotal = v.dividiendo ? sumaPartesE(e.dividir!) : Number(e.monto) || 0;

  const pedirBilletes = (p: Pedido) => new Promise<ResultadoB | null>((res) => { respuesta.current = res; setHoja(p); });
  const cerrarHoja = useCallback((r: ResultadoB | null) => { const res = respuesta.current; respuesta.current = null; setHoja(null); res?.(r); }, []);

  const guardar = async () => {
    if (!sb) return;
    const err = validarEdicion(d, e, n);
    if (err) { setMsg(err); Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error); return; }
    let { n: fila, pedido } = billetesEdicion(d, x, n, d.anclas);
    if (pedido) {
      const r = await pedirBilletes(pedido);
      if (!r) return;                                   // canceló los billetes: sigue editando
      fila = { ...fila, ...r };
    }
    const viejas = partesDe(x).map((p) => ({ categoria: p.categoria, monto: Number(p.monto), nota: p.nota || null }));
    const dp = (fila.tipo === 'gasto' || fila.tipo === 'ingreso') && e.dividir ? datosPartes(e.dividir) : null;
    const nuevas = dp && dp.ok ? dp.partes : [];
    const cambiaron = firmaPartes(nuevas) !== firmaPartes(viejas) || (fila.tipo !== x.tipo && viejas.length > 0);
    setOcupado(true);
    try {
      await guardarEdicion(sb, x, fila, nuevas, viejas, cambiaron);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      recargar();
      router.back();
    } catch (er) {
      setMsg((er as Error).message);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally { setOcupado(false); }
  };

  const quitarDivision = () => {
    const ps = e.dividir ?? [];
    const mayor = ps.slice().sort((a, b) => (Number(b.monto) || 0) - (Number(a.monto) || 0))[0];
    const s = sumaPartesE(ps);
    pon({ dividir: null, categoria: mayor?.categoria || e.categoria, monto: s ? String(s) : '' });
  };
  const activarDivision = () => pon({ dividir: [
    { k: ++llave, categoria: e.categoria || '', monto: e.monto, nota: '' }, { k: ++llave, categoria: '', monto: '', nota: '' }] });

  return (
    <Pagina conEncabezado>
      <Texto tono="suave" tam={14}>{`${x.nota || nombreMov(d, x)} · ${fechaMedia(x.fecha)}`}</Texto>
      {!v.enGrupo && (
        <SegmentedControl values={v.tipos.map((k) => TIPOS[k])} selectedIndex={Math.max(0, v.tipos.indexOf(e.tipo))}
          onChange={(ev) => { Haptics.selectionAsync(); setMsg(null); setE((a) => cambiarTipo(d, vistaEdicion(d, a).e, v.tipos[ev.nativeEvent.selectedSegmentIndex])); }}
          tintColor={IOS ? undefined : t.a1Suave} appearance={t.claro ? 'light' : 'dark'} style={{ height: IOS ? 34 : 48 }} />
      )}

      <Tarjeta estilo={{ alignItems: 'center', paddingVertical: 18 }}>
        <Texto tono="suave2" tam={13} peso="600">{v.dividiendo ? 'Monto (suma de las partes)' : 'Monto'}</Texto>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4 }}>
          {v.dividiendo ? (
            <Text style={{ color: montoTotal ? t.texto : t.tenue, fontSize: 40, fontWeight: '800' }} adjustsFontSizeToFit numberOfLines={1}>{money(montoTotal)}</Text>
          ) : (
            <>
              <Text style={{ color: t.suave, fontSize: 30, fontWeight: '700' }}>$</Text>
              <CampoPesos autoAncho valor={e.monto} onCambio={(monto) => pon({ monto })} centavos={v.centavos}
                estilo={{ fontSize: 40, fontWeight: '800', minWidth: 60, textAlign: 'center', paddingVertical: 2, paddingHorizontal: 4 }} />
            </>
          )}
        </View>
      </Tarjeta>

      <Tarjeta estilo={{ gap: 4 }}>
        {v.puedeTC && (
          <>
            <Etiqueta>{v.labKind}</Etiqueta>
            <Fichas>
              <Ficha texto="💵 Cuenta" on={e.kind === 'cta'} onPress={() => pon({ kind: 'cta' })} />
              <Ficha texto="💳 Tarjeta" on={e.kind === 'tc'} onPress={() => pon({ kind: 'tc' })} />
            </Fichas>
          </>
        )}
        {e.tipo === 'pago_tc' && (
          <>
            <Etiqueta>¿Qué tarjeta pagaste?</Etiqueta>
            <Fichas>{v.tcs.map(([k, nom]) => <Ficha key={k} texto={nom} on={k === e.tc} onPress={() => pon({ tc: k })} />)}</Fichas>
          </>
        )}
        <Etiqueta>{v.labCuenta}</Etiqueta>
        <Fichas>
          {v.ops.map(([k, nom]) => <Ficha key={k} texto={nom} on={k === (v.conTC ? e.tc : e.cta)} onPress={() => pon(v.conTC ? { tc: k } : { cta: k })} />)}
        </Fichas>
        {v.bols.length > 1 && (
          <>
            <Etiqueta>{v.labBol}</Etiqueta>
            <Fichas>{v.bols.map(([k, nom]) => <Ficha key={k || 'sin'} texto={nom} on={k === e.bol} onPress={() => pon({ bol: k })} />)}</Fichas>
          </>
        )}
        {e.tipo === 'traslado' && (
          <>
            <Etiqueta>¿A dónde va?</Etiqueta>
            <Fichas>{v.destinos.map(([k, nom]) => <Ficha key={k} texto={nom} on={k === e.destino} onPress={() => pon({ destino: k })} />)}</Fichas>
            {v.bolsDest.length > 1 && (
              <>
                <Etiqueta>¿A qué bolsillo entra?</Etiqueta>
                <Fichas>{v.bolsDest.map(([k, nom]) => <Ficha key={k || 'sin'} texto={nom} on={k === e.bolDest} onPress={() => pon({ bolDest: k })} />)}</Fichas>
              </>
            )}
          </>
        )}
        {v.conCuotas && <CuotasCampo monto={montoTotal} c={e.cuotas} onCambio={(cuotas) => pon({ cuotas })} />}
      </Tarjeta>

      {v.conCat && (
        <Tarjeta estilo={{ gap: 4 }}>
          {!v.dividiendo ? (
            <>
              <Etiqueta>Categoría</Etiqueta>
              <Fichas>{v.cats.map((c) => <Ficha key={c.nombre ?? '—'} texto={`${c.icono} ${c.nombre ?? 'Sin categoría'}`} on={c.nombre === e.categoria} onPress={() => pon({ categoria: c.nombre })} />)}</Fichas>
              {v.puedeDividir && <Boton tipo="texto" texto="➗ Dividir en varias categorías" estilo={{ alignSelf: 'flex-start', paddingHorizontal: 0, marginTop: 4 }} onPress={activarDivision} />}
            </>
          ) : (
            <Division partes={e.dividir as ParteE[]} cats={v.catsDiv}
              onCambio={(l) => pon({ dividir: l })} onQuitar={quitarDivision} nueva={() => ({ k: ++llave, categoria: '', monto: '', nota: '' })} />
          )}
        </Tarjeta>
      )}

      <Tarjeta estilo={{ gap: 4 }}>
        <Etiqueta>Fecha</Etiqueta>
        <CampoFecha valor={e.fecha} onCambio={(fecha) => pon({ fecha })} />
        <Etiqueta>Resumen corto — ¿qué fue?</Etiqueta>
        <TextInput value={e.nota} onChangeText={(nota) => pon({ nota })} placeholderTextColor={t.tenue} selectionColor={t.a1} cursorColor={t.a1} returnKeyType="done"
          style={{ backgroundColor: t.relleno2, color: t.texto, fontSize: 16, borderRadius: IOS ? 12 : 10, paddingHorizontal: 14, paddingVertical: 12, borderWidth: IOS ? 0 : 1, borderColor: t.borde }} />
      </Tarjeta>

      {avisos.map((a) => <Mensaje key={a} tono="normal" texto={a} />)}
      {msg && <Mensaje tono="mal" texto={msg} />}
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Boton tipo="tonal" texto="Cancelar" estilo={{ flex: 1 }} onPress={() => router.back()} />
        <Boton texto="Guardar cambios" estilo={{ flex: 1.5 }} ocupado={ocupado} onPress={guardar} />
      </View>
      <HojaBilletes d={d} pedido={hoja} onListo={(r) => cerrarHoja(r)} onCancelar={() => cerrarHoja(null)} />
    </Pagina>
  );
}
