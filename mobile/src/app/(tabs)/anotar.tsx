import { useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SegmentedControl } from '@expo/ui/community/segmented-control';
import * as Crypto from 'expo-crypto';
import * as Haptics from 'expo-haptics';
import { useApp, useTema } from '@/estado/app';
import type { Pedido } from '@/core/billetes';
import { bolsDe, catsAct, ctaNom, cuenta, dispBol, esCaja, plataAct, tarjAct } from '@/core/cuentas';
import { calcularCuotas, pct, tasaEA, type Cuotas } from '@/core/cuotas';
import { hoyISO } from '@/core/fechas';
import { money } from '@/core/pesos';
import { armar, guardarPlan, restoVarias, sumaPartes, variasAplica, type Formulario, type Otra, type Parte, type TipoMov } from '@/data/anotar';
import type { Datos } from '@/data/tipos';
import { BARRA_LISTO, Boton, Encabezado, Etiqueta, Ficha, Fichas, IOS, Mensaje, Pagina, Tarjeta, Texto, hexA } from '@/ui/base';
import { HojaBilletes, type ResultadoB } from '@/ui/billetes';
import { CampoFecha } from '@/ui/fecha';
import { CampoPesos } from '@/ui/pesos';

/**
 * Anotar: un gasto, un ingreso, un pago de tarjeta o un traslado. Guarda EXACTAMENTE lo que guarda la web,
 * con el efectivo contado en billetes y monedas, dividido en varias categorías o pagado con varias carteras.
 */
const TIPOS: { id: TipoMov; n: string }[] = [
  { id: 'gasto', n: 'Gasto' }, { id: 'ingreso', n: 'Ingreso' }, { id: 'pago_tc', n: 'Pago TC' }, { id: 'traslado', n: 'Traslado' },
];
const SIN_CUOTAS: Cuotas = { n: 1, fuente: null, tasa: '', valor: '' };
/* cada parte / cartera lleva una llave fija para que su campo no se confunda al quitar otra */
type ParteUI = Parte & { k: number };
type OtraUI = Otra & { k: number };
type FormUI = Omit<Formulario, 'dividir' | 'varias'> & { dividir: ParteUI[] | null; varias: OtraUI[] | null };
let llave = 0;
/* lo escrito se guarda aquí: si la página se repinta (botón ",00"), el formulario no se pierde */
let guardado: FormUI | null = null;
const espera = (ms: number) => new Promise((r) => setTimeout(r, ms));

export default function Anotar() {
  const { datos: d } = useApp();
  return (
    <Pagina>
      <Encabezado titulo="Anotar" sub="Un gasto, un ingreso, un pago de tarjeta o un traslado" />
      {d ? <Formul d={d} /> : <Texto tono="suave">Cargando…</Texto>}
    </Pagina>
  );
}

function Formul({ d }: { d: Datos }) {
  const { sb, recargar, tema: t } = useApp();
  const pl = plataAct(d), tcs = tarjAct(d);
  const [f, setF0] = useState<FormUI>(() => guardado ?? ({
    tipo: 'gasto', kind: 'cta', selCta: pl[0]?.id ?? null, selTc: tcs[0]?.id ?? null, destino: null,
    selBol: '', selBolDest: '', categoria: null, monto: '', fecha: hoyISO(), nota: '', cuotas: SIN_CUOTAS, dividir: null, varias: null,
  }));
  const setF = (x: (v: FormUI) => FormUI) => setF0((v) => { const n = x(v); guardado = n; return n; });
  const [msg, setMsg] = useState<{ t: string; tono: 'bien' | 'mal' } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [hoja, setHoja] = useState<Pedido | null>(null);
  const respuesta = useRef<((r: ResultadoB | null) => void) | null>(null);
  const pon = (x: Partial<typeof f>) => { setMsg(null); setF((v) => ({ ...v, ...x })); };

  /* lo que se puede escoger, igual que pintarTipos / pintarCuentas / pintarChips de la web */
  const ok: Record<TipoMov, boolean> = { gasto: true, ingreso: true, pago_tc: tcs.length > 0, traslado: pl.length > 1 };
  const tipos = TIPOS.filter((x) => ok[x.id]);
  const tipo = ok[f.tipo] ? f.tipo : 'gasto';
  const kind = tcs.length ? f.kind : 'cta';
  const conTC = tipo === 'gasto' && kind === 'tc';
  const selCta = pl.some((k) => k.id === f.selCta) ? f.selCta : pl[0]?.id ?? null;
  const selTc = tcs.some((k) => k.id === f.selTc) ? f.selTc : tcs[0]?.id ?? null;
  const dest = pl.filter((k) => k.id !== selCta);
  const destino = tipo === 'traslado' ? (dest.some((k) => k.id === f.destino) ? f.destino : dest[0]?.id ?? null) : null;
  const bolsC = conTC ? [] : bolsDe(d, selCta);
  const selBol = bolsC.some((b) => b.id === f.selBol) ? f.selBol : '';
  const bolsD = destino ? bolsDe(d, destino) : [];
  const selBolDest = bolsD.some((b) => b.id === f.selBolDest) ? f.selBolDest : '';
  const cats = useMemo(() => catsAct(d).filter((c) => c.tipo === tipo && c.nombre !== 'Ajuste de cuadre'), [d, tipo]);
  const categoria = cats.some((c) => c.nombre === f.categoria) ? f.categoria : cats[0]?.nombre ?? null;

  /* dividir en varias categorías (solo gasto o ingreso; las categorías de otro tipo se vacían, como DIVA.repintar) */
  const conCats = tipo === 'gasto' || tipo === 'ingreso';
  const dividir = conCats && f.dividir ? f.dividir.map((p) => (p.categoria && !cats.some((c) => c.nombre === p.categoria) ? { ...p, categoria: '' } : p)) : null;
  /* varias carteras (como PGA.pintar: cada fila con una cartera libre; si ya no aplica, se quita) */
  const variasOk = variasAplica(d, { tipo, kind, selCta, dividir });
  const libres = (i: number, lista: OtraUI[]) => pl.filter((k) => k.id !== selCta && !lista.some((o, j) => j !== i && o.cuenta === k.id));
  let varias: OtraUI[] | null = null;
  if (variasOk && f.varias) {
    const l = f.varias.map((o) => ({ ...o }));
    l.forEach((o, i) => { const lb = libres(i, l); if (!lb.some((k) => k.id === o.cuenta)) o.cuenta = lb[0]?.id ?? ''; });
    varias = l.filter((o) => o.cuenta);
    if (!varias.length) varias = null;
  }
  const montoTotal = dividir ? sumaPartes(dividir) : Number(f.monto) || 0;
  /* centavos solo en cuentas virtuales y tarjetas: el efectivo va en billetes */
  const centavos = conTC || !(esCaja(d, selCta) || (tipo === 'traslado' && esCaja(d, destino)));
  const actual: Formulario = { ...f, tipo, kind, selCta, selTc, destino, selBol, selBolDest, categoria, dividir, varias };

  const labCuenta = conTC ? '¿Con qué tarjeta?'
    : tipo === 'pago_tc' ? '¿Desde qué cuenta?' : tipo === 'ingreso' ? '¿A dónde entró?' : tipo === 'traslado' ? '¿De dónde sale?' : '¿De qué cuenta?';
  const tc = cuenta(d, selTc);
  const vaEnEfectivo = !conTC && (esCaja(d, selCta) || (tipo === 'traslado' && esCaja(d, destino)) || (varias ?? []).some((o) => esCaja(d, o.cuenta)));

  /* la hoja de billetes: se abre y se espera lo que diga (null = canceló) */
  const pedirBilletes = (p: Pedido) => new Promise<ResultadoB | null>((res) => { respuesta.current = res; setHoja(p); });
  const cerrarHoja = (r: ResultadoB | null) => { const res = respuesta.current; respuesta.current = null; setHoja(null); res?.(r); };

  const mal = (texto: string) => { setMsg({ t: texto, tono: 'mal' }); Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error); };
  const guardar = async () => {
    if (!sb) return;
    const plan = armar(d, actual, () => Crypto.randomUUID());
    if (!plan.ok) return mal(plan.err);
    const filas = plan.filas.map((x) => ({ ...x }));
    const quedan = (i: number) => plan.pedidos.slice(i + 1).some(Boolean);
    for (let i = 0; i < filas.length; i++) {
      const p = plan.pedidos[i];
      if (!p) continue;
      const r = await pedirBilletes(p);
      if (!r) return;                                  // canceló: no se guarda nada
      Object.assign(filas[i], r);
      if (quedan(i)) await espera(IOS ? 550 : 250);    // que se cierre una hoja antes de abrir la otra
    }
    setOcupado(true);
    try {
      const texto = await guardarPlan(sb, filas, plan.partes);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setMsg({ t: texto, tono: 'bien' });
      setF((v) => ({ ...v, monto: '', nota: '', cuotas: SIN_CUOTAS, dividir: null, varias: null }));
      recargar();
    } catch (e) {
      mal((e as Error).message);
    } finally { setOcupado(false); }
  };

  /* dividir */
  const activarDivision = () => pon({ dividir: [
    { k: ++llave, categoria: categoria || '', monto: f.monto, nota: '' }, { k: ++llave, categoria: '', monto: '', nota: '' }] });
  const quitarDivision = () => {
    const mayor = (dividir ?? []).slice().sort((a, b) => (Number(b.monto) || 0) - (Number(a.monto) || 0))[0];
    const s = sumaPartes(dividir ?? []);
    pon({ dividir: null, categoria: mayor?.categoria || categoria, monto: s ? String(s) : '' });
  };
  const ponParte = (i: number, x: Partial<Parte>) => pon({ dividir: (dividir ?? []).map((p, j) => (j === i ? { ...p, ...x } : p)) });
  /* varias carteras */
  const ponOtra = (i: number, x: Partial<Otra>) => pon({ varias: (varias ?? []).map((o, j) => (j === i ? { ...o, ...x } : o)) });
  const resto = restoVarias(Math.round(montoTotal * 100) / 100, varias ?? []);
  const ing = tipo === 'ingreso';

  return (
    <>
      <SegmentedControl
        values={tipos.map((x) => x.n)}
        selectedIndex={Math.max(0, tipos.findIndex((x) => x.id === tipo))}
        onChange={(e) => { Haptics.selectionAsync(); pon({ tipo: tipos[e.nativeEvent.selectedSegmentIndex].id }); }}
        tintColor={IOS ? undefined : t.a1Suave}
        appearance={t.claro ? 'light' : 'dark'}
        style={{ height: IOS ? 34 : 48 }}
      />

      {/* el monto, grande */}
      <Tarjeta estilo={{ alignItems: 'center', paddingVertical: 20 }}>
        <Texto tono="suave2" tam={13} peso="600">{dividir ? 'Monto (suma de las partes)'
          : tipo === 'ingreso' ? '¿Cuánto entró?' : tipo === 'traslado' ? '¿Cuánto pasas?' : tipo === 'pago_tc' ? '¿Cuánto pagaste?' : '¿Cuánto fue?'}</Texto>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4 }}>
          {dividir ? (
            <Text style={{ color: montoTotal ? t.texto : t.tenue, fontSize: 44, fontWeight: '800' }} adjustsFontSizeToFit numberOfLines={1}>{money(montoTotal)}</Text>
          ) : (
            <>
              <Text style={{ color: t.suave, fontSize: 34, fontWeight: '700' }}>$</Text>
              <CampoPesos autoAncho valor={f.monto} onCambio={(n) => pon({ monto: n })} centavos={centavos}
                estilo={{ fontSize: 44, fontWeight: '800', minWidth: 60, textAlign: 'center', paddingVertical: 2, paddingHorizontal: 4 }} />
            </>
          )}
        </View>
        {tipo === 'pago_tc' && tc && (tc.corte_anterior > 0 || tc.total_pagar > 0) ? (
          <Fichas>
            {tc.corte_anterior > 0 ? <Ficha texto={`Corte anterior ${money(tc.corte_anterior)}`} on={false} onPress={() => pon({ monto: String(Math.round(tc.corte_anterior)) })} /> : null}
            {tc.total_pagar > 0 ? <Ficha texto={`Total ${money(tc.total_pagar)}`} on={false} onPress={() => pon({ monto: String(Math.round(tc.total_pagar)) })} /> : null}
          </Fichas>
        ) : null}
      </Tarjeta>

      <Tarjeta estilo={{ gap: 4 }}>
        {tipo === 'gasto' && tcs.length > 0 && (
          <>
            <Etiqueta>¿Con qué pagaste?</Etiqueta>
            <Fichas>
              <Ficha texto="💵 Cuenta" on={kind === 'cta'} onPress={() => pon({ kind: 'cta' })} />
              <Ficha texto="💳 Tarjeta" on={kind === 'tc'} onPress={() => pon({ kind: 'tc' })} />
            </Fichas>
          </>
        )}
        {tipo === 'pago_tc' && (
          <>
            <Etiqueta>¿Qué tarjeta pagaste?</Etiqueta>
            <Fichas>{tcs.map((k) => <Ficha key={k.id} texto={k.nombre} on={k.id === selTc} onPress={() => pon({ selTc: k.id })} />)}</Fichas>
          </>
        )}
        <Etiqueta>{labCuenta}</Etiqueta>
        <Fichas>
          {(conTC ? tcs : pl).map((k) => (
            <Ficha key={k.id} texto={k.nombre} on={k.id === (conTC ? selTc : selCta)} onPress={() => pon(conTC ? { selTc: k.id } : { selCta: k.id })} />
          ))}
        </Fichas>
        {bolsC.length > 0 && (
          <>
            <Etiqueta>{tipo === 'ingreso' ? '¿A qué bolsillo entra?' : '¿De qué bolsillo sale?'}</Etiqueta>
            <Fichas>
              <Ficha texto="Sin dividir" on={!selBol} onPress={() => pon({ selBol: '' })} />
              {bolsC.map((b) => <Ficha key={b.id} texto={`${b.icono} ${b.nombre}`} on={b.id === selBol} onPress={() => pon({ selBol: b.id })} />)}
            </Fichas>
            <Texto tono="suave" tam={13}>{selBol ? bolsC.find((b) => b.id === selBol)?.nombre : 'Sin dividir'} tiene {money(dispBol(d, selCta!, selBol))}</Texto>
          </>
        )}
        {tipo === 'traslado' && (
          <>
            <Etiqueta>¿A dónde va?</Etiqueta>
            <Fichas>{dest.map((k) => <Ficha key={k.id} texto={k.nombre} on={k.id === destino} onPress={() => pon({ destino: k.id })} />)}</Fichas>
            {bolsD.length > 0 && (
              <>
                <Etiqueta>¿A qué bolsillo entra?</Etiqueta>
                <Fichas>
                  <Ficha texto="Sin dividir" on={!selBolDest} onPress={() => pon({ selBolDest: '' })} />
                  {bolsD.map((b) => <Ficha key={b.id} texto={`${b.icono} ${b.nombre}`} on={b.id === selBolDest} onPress={() => pon({ selBolDest: b.id })} />)}
                </Fichas>
              </>
            )}
          </>
        )}
        {conTC && <CuotasCampo monto={montoTotal} c={f.cuotas} onCambio={(cuotas) => pon({ cuotas })} />}
        {variasOk && !varias && (
          <Boton tipo="texto" estilo={{ alignSelf: 'flex-start', paddingHorizontal: 0, marginTop: 4 }}
            texto={ing ? '＋ Recibir una parte en otra cartera' : '＋ Pagar una parte con otra cartera'}
            onPress={() => { const l = libres(0, []); if (l.length) pon({ varias: [{ k: ++llave, cuenta: l[0].id, monto: '' }] }); }} />
        )}
      </Tarjeta>

      {/* pagado con varias carteras: un movimiento por cartera, todos del mismo pago */}
      {varias && (
        <Tarjeta estilo={{ gap: 8 }}>
          <Cabeza titulo={`${ing ? 'Entró a' : 'Pagado con'} ${varias.length + 1} carteras`} boton="Quitar" onPress={() => pon({ varias: null })} />
          <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: t.relleno, borderRadius: 12, padding: 12 }}>
            <View style={{ flex: 1 }}>
              <Texto peso="600">{ctaNom(d, selCta)}</Texto>
              <Texto tono="suave" tam={12}>{ing ? 'la de arriba: recibe el resto' : 'la de arriba: pone el resto'}</Texto>
            </View>
            <Texto tam={17} peso="800" tono={montoTotal && resto <= 0 ? 'baja' : 'texto'}>{montoTotal ? money(resto) : '—'}</Texto>
          </View>
          {varias.map((o, i) => (
            <View key={o.k} style={{ gap: 8, borderTopWidth: 1, borderTopColor: t.linea, paddingTop: 10 }}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                {libres(i, varias).map((k) => <Ficha key={k.id} texto={k.nombre} on={k.id === o.cuenta} onPress={() => ponOtra(i, { cuenta: k.id })} />)}
              </ScrollView>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <CampoPesos centavos valor={o.monto} onCambio={(monto) => ponOtra(i, { monto })} placeholder="Monto" estilo={campo(t)} />
                <Quitar onPress={() => { const l = varias!.filter((_, j) => j !== i); pon({ varias: l.length ? l : null }); }} />
              </View>
            </View>
          ))}
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            {libres(-1, varias).length > 0
              ? <Boton tipo="texto" texto="＋ Otra cartera" estilo={{ paddingHorizontal: 0 }}
                  onPress={() => { const l = libres(-1, varias!); if (l.length) pon({ varias: [...varias!, { k: ++llave, cuenta: l[0].id, monto: '' }] }); }} />
              : null}
            <View style={{ flex: 1 }} />
            <Texto tono="suave">Total: <Text style={{ fontWeight: '700', color: t.texto }}>{money(montoTotal)}</Text></Texto>
          </View>
          <Texto tono="suave" tam={12}>Queda como un solo movimiento. Cada parte {ing ? 'entra a' : 'sale de'} su cartera y, si es en efectivo, te pregunto con qué billetes.</Texto>
        </Tarjeta>
      )}

      {conCats && (
        <Tarjeta estilo={{ gap: 4 }}>
          {!dividir ? (
            <>
              <Etiqueta>Categoría</Etiqueta>
              <Fichas>{cats.map((c) => <Ficha key={c.id} texto={`${c.icono} ${c.nombre}`} on={c.nombre === categoria} onPress={() => pon({ categoria: c.nombre })} />)}</Fichas>
              {!varias && <Boton tipo="texto" texto="➗ Dividir en varias categorías" estilo={{ alignSelf: 'flex-start', paddingHorizontal: 0, marginTop: 4 }} onPress={activarDivision} />}
            </>
          ) : (
            <View style={{ gap: 10 }}>
              <Cabeza titulo={`Dividido en ${dividir.length} partes`} boton="Quitar división" onPress={quitarDivision} />
              {dividir.map((p, i) => (
                <View key={(p as ParteUI).k} style={{ gap: 8, borderTopWidth: i ? 1 : 0, borderTopColor: t.linea, paddingTop: i ? 10 : 0 }}>
                  <Texto tono="suave2" tam={12} peso="700">PARTE {i + 1}</Texto>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                    {cats.map((c) => <Ficha key={c.id} texto={`${c.icono} ${c.nombre}`} on={c.nombre === p.categoria} onPress={() => ponParte(i, { categoria: c.nombre })} />)}
                  </ScrollView>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <CampoPesos centavos valor={p.monto} onCambio={(monto) => ponParte(i, { monto })} placeholder="Monto" estilo={campo(t)} />
                    <Quitar desactivado={dividir.length <= 2} onPress={() => pon({ dividir: dividir.filter((_, j) => j !== i) as ParteUI[] })} />
                  </View>
                  <TextInput value={p.nota} onChangeText={(nota) => ponParte(i, { nota })} maxLength={60} placeholder="¿Qué fue? (opcional, ej. Claro)"
                    placeholderTextColor={t.tenue} selectionColor={t.a1} cursorColor={t.a1} returnKeyType="done" style={campo(t)} />
                </View>
              ))}
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                {dividir.length < 20 && <Boton tipo="texto" texto="＋ Agregar parte" estilo={{ paddingHorizontal: 0 }}
                  onPress={() => pon({ dividir: [...(dividir as ParteUI[]), { k: ++llave, categoria: '', monto: '', nota: '' }] })} />}
                <View style={{ flex: 1 }} />
                <Texto tono="suave">Total: <Text style={{ fontWeight: '700', color: t.texto }}>{money(montoTotal)}</Text></Texto>
              </View>
            </View>
          )}
        </Tarjeta>
      )}

      <Tarjeta estilo={{ gap: 4 }}>
        <Etiqueta>Fecha</Etiqueta>
        <CampoFecha valor={f.fecha} onCambio={(fecha) => pon({ fecha })} />
        <Etiqueta>Resumen corto — ¿qué fue?</Etiqueta>
        <TextInput value={f.nota} onChangeText={(nota) => pon({ nota })} placeholder="ej. almuerzo, mercado, cambio de aceite…"
          placeholderTextColor={t.tenue} selectionColor={t.a1} cursorColor={t.a1} returnKeyType="done"
          style={{ backgroundColor: t.relleno2, color: t.texto, fontSize: 16, borderRadius: IOS ? 12 : 10, paddingHorizontal: 14, paddingVertical: 12,
            borderWidth: IOS ? 0 : 1, borderColor: t.borde }} />
      </Tarjeta>

      <Boton texto={vaEnEfectivo ? 'Contar billetes y guardar' : 'Guardar movimiento'} onPress={guardar} ocupado={ocupado} />
      {msg && <Mensaje tono={msg.tono} texto={msg.t} />}
      <HojaBilletes d={d} pedido={hoja} onListo={(r) => cerrarHoja(r)} onCancelar={() => cerrarHoja(null)} />
    </>
  );
}

const campo = (t: ReturnType<typeof useTema>) => ({
  backgroundColor: t.relleno2, color: t.texto, fontSize: 16, borderRadius: IOS ? 12 : 10, paddingHorizontal: 12, paddingVertical: 10, flex: 1,
  borderWidth: IOS ? 0 : 1, borderColor: t.borde,
}) as const;

function Cabeza({ titulo, boton, onPress }: { titulo: string; boton: string; onPress: () => void }) {
  const t = useTema();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <Text style={{ flex: 1, color: t.texto, fontSize: 16, fontWeight: '700' }}>{titulo}</Text>
      <Pressable onPress={() => { Haptics.selectionAsync(); onPress(); }} hitSlop={8}>
        <Text style={{ color: t.acentoTexto, fontSize: 14, fontWeight: '600' }}>{boton}</Text>
      </Pressable>
    </View>
  );
}

function Quitar({ onPress, desactivado }: { onPress: () => void; desactivado?: boolean }) {
  const t = useTema();
  return (
    <Pressable onPress={() => { Haptics.selectionAsync(); onPress(); }} disabled={desactivado} hitSlop={6}
      android_ripple={{ color: hexA(t.baja, 0.2), borderless: true }}
      style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: t.relleno2, opacity: desactivado ? 0.3 : 1 }}>
      <Text style={{ color: t.baja, fontSize: 16, fontWeight: '700' }}>✕</Text>
    </Pressable>
  );
}

/** Compra a cuotas con la tarjeta (igual que en la web: tasa o valor de la cuota, la otra se calcula). */
function CuotasCampo({ monto, c, onCambio }: { monto: number; c: Cuotas; onCambio: (c: Cuotas) => void }) {
  const t = useApp().tema;
  const r = calcularCuotas(monto, c);
  const OP = [1, 2, 3, 6, 12, 24, 36];
  const campo = { backgroundColor: t.relleno2, color: t.texto, fontSize: 16, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, flex: 1 } as const;
  return (
    <>
      <Etiqueta>¿A cuántas cuotas?</Etiqueta>
      <Fichas>{OP.map((n) => <Ficha key={n} texto={String(n)} on={c.n === n} onPress={() => onCambio({ ...c, n })} />)}</Fichas>
      {c.n <= 1 ? <Texto tono="suave" tam={13}>A 1 cuota no hay intereses.</Texto> : (
        <>
          <Texto tono="suave" tam={13}>Escribe una de las dos; la otra se calcula sola.</Texto>
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 6 }}>
            <View style={{ flex: 1 }}>
              <Texto tono="suave2" tam={12}>Tasa mensual %</Texto>
              <TextInput style={campo} keyboardType="decimal-pad" placeholder="ej. 1,9" placeholderTextColor={t.tenue} inputAccessoryViewID={BARRA_LISTO}
                value={c.fuente === 'valor' ? (r.tasa != null ? pct(r.tasa, 4) : '') : c.tasa}
                onChangeText={(v) => onCambio({ ...c, fuente: 'tasa', tasa: v.replace('.', ',') })} />
            </View>
            <View style={{ flex: 1 }}>
              <Texto tono="suave2" tam={12}>Valor de cada cuota</Texto>
              <CampoPesos centavos valor={c.fuente === 'tasa' ? (r.cuota != null ? String(Math.round(r.cuota)) : '') : c.valor}
                onCambio={(v) => onCambio({ ...c, fuente: 'valor', valor: v })} estilo={campo} placeholder="ej. 88.000" />
            </View>
          </View>
          {r.ok && r.cuota != null && r.tasa != null ? (
            <View style={{ backgroundColor: t.relleno, borderRadius: 12, padding: 12, marginTop: 8, gap: 4 }}>
              <Texto tam={14}>Cada mes: <Text style={{ fontWeight: '700' }}>{money(r.cuota)}</Text> × {r.n}</Texto>
              <Texto tam={14} tono={r.tasa ? 'baja' : 'texto'}>Intereses: {r.tasa ? money(Math.max(r.cuota * r.n - monto, 0)) : 'sin intereses'}</Texto>
              <Texto tam={14}>Pagas en total: <Text style={{ fontWeight: '700' }}>{money(r.cuota * r.n)}</Text></Texto>
              <Texto tam={13} tono="suave">Tasa: {pct(r.tasa)}% mensual · ≈ {pct(tasaEA(r.tasa), 1)}% al año</Texto>
            </View>
          ) : !r.ok ? <Texto tono="suave" tam={13}>{r.err}</Texto> : null}
        </>
      )}
    </>
  );
}
