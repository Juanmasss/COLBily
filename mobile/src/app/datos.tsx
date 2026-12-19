import { useEffect, useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { SegmentedControl } from '@expo/ui/community/segmented-control';
import { objetivo } from '@/estado/objetivos';
import { useApp } from '@/estado/app';
import { filtroVacio, type Filtro } from '@/core/buscar';
import {
  barrasCats, cambiarModo, catsEvo, claveP, cuentasEvo, donaCuentas, donaGasto, DOW, dow, ejeSaldo, etiquetaP, fechaTip, flujoAnio, flujoMes,
  kpis, MES3, moverP, navP, notaEvo, rango, saldo, serieEvo, tablaEvo, type DP, type Evo, type Modo, type Periodo,
} from '@/core/datos';
import { cap, hoyISO, MESES_N } from '@/core/fechas';
import { money } from '@/core/pesos';
import { cargarEvo, datosDe, primerAnio } from '@/data/datos';
import type { Datos } from '@/data/tipos';
import { Boton, IOS, Mensaje, Pagina, Tarjeta, Texto } from '@/ui/base';
import { pedirBusqueda } from '@/estado/busqueda';
import { Barras, BarrasH, Dona, Leyenda, Lineas, TextoB, Vacio } from '@/ui/graficas';
import { FilaMovUI, Seccion } from '@/ui/movs';
import type { Mov } from '@/core/movs';

/**
 * Datos, como la web: el mes o el año (cifras, círculo del gasto, categorías, día a día, cómo se movió la plata,
 * con qué pagas, ingresos, día de la semana y los gastos más grandes) y "En el tiempo", que se carga cuando lo pides.
 * Tocar una categoría o una cuenta busca esos movimientos.
 */
export default function DatosPag() {
  const { sb, datos: d, tema: t } = useApp();
  const hoy = new Date();
  const [P, setP] = useState<Periodo>({ modo: 'mes', y: hoy.getFullYear(), m: hoy.getMonth() });
  const [r, setR] = useState<{ clave: string; dp: DP } | null>(null);
  const [error, setError] = useState(false);
  const [pa, setPa] = useState(hoy.getFullYear());
  const [E, setE] = useState<Evo | null>(null);
  const [evoModo, setEvoModo] = useState<Modo>('mes');
  const [evoCarga, setEvoCarga] = useState<'' | 'cargando' | 'error'>('');
  const ver = String(d?.cargadoEn ?? '');

  useEffect(() => { if (sb) primerAnio(sb).then(setPa); }, [sb]);
  useEffect(() => {
    if (!sb) return;
    let vivo = true;
    const [a, b] = rango(P), clave = claveP(P);
    datosDe(sb, clave, a, b, ver).then((dp) => { if (vivo) { setR({ clave, dp }); setError(false); } }).catch(() => { if (vivo) setError(true); });
    return () => { vivo = false; };
  }, [sb, P, ver]);
  /* si los datos cambiaron (se anotó algo) y ya se había abierto "En el tiempo", se vuelve a pedir */
  useEffect(() => {
    if (!sb || !E) return;
    cargarEvo(sb).then(setE).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo cuando cambian los datos
  }, [ver]);

  if (!d) return <Pagina conEncabezado><Texto tono="suave">Cargando…</Texto></Pagina>;
  const nav = navP(P, pa, hoy);
  const listo = r && r.clave === claveP(P) ? r.dp : null;
  const buscarDesde = ({ categoria = null, tipos = null, cuentas = null }: { categoria?: string | null; tipos?: Filtro['tipos'] | null; cuentas?: string[] | null }) => {
    /* una categoría que ya no existe (o "Sin categoría") no se puede escoger en el filtro: se busca por texto */
    let texto = '';
    if (categoria && !d.categorias.some((c) => c.nombre === categoria)) { if (categoria !== 'Sin categoría') texto = categoria; tipos = ['gasto']; categoria = null; }
    const F: Filtro = { ...filtroVacio(), texto, categoria: categoria || '', tipos: tipos || [], cuentas: cuentas || [],
      ...(P.modo === 'mes' ? { fmodo: 'mes' as const, mes: P.m, anio: P.y } : { fmodo: 'anio' as const, anio: P.y }) };
    pedirBusqueda(F);
    router.push('/buscar');
  };
  const abrirEvo = async () => {
    if (!sb) return;
    setEvoCarga('cargando');
    try { setE(await cargarEvo(sb)); setEvoCarga(''); } catch { setEvoCarga('error'); }
  };

  return (
    <Pagina conEncabezado>
      <Texto tono="suave">Gráficas de tu plata · incluye lo de los extractos</Texto>
      <Tarjeta estilo={{ gap: 12 }}>
        <SegmentedControl values={['Mes', 'Año']} selectedIndex={P.modo === 'mes' ? 0 : 1}
          onChange={(e) => { Haptics.selectionAsync(); setP(cambiarModo(P, e.nativeEvent.selectedSegmentIndex ? 'anio' : 'mes', hoy)); }}
          tintColor={IOS ? undefined : t.a1Suave} appearance={t.claro ? 'light' : 'dark'} style={{ height: IOS ? 32 : 44 }} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Flecha txt="‹" on={nav.prev} onPress={() => setP(moverP(P, -1))} />
          <Text style={{ flex: 1, textAlign: 'center', color: t.texto, fontSize: 18, fontWeight: '700' }}>{etiquetaP(P)}</Text>
          <Flecha txt="›" on={nav.next} onPress={() => setP(moverP(P, 1))} />
        </View>
      </Tarjeta>

      {error && !listo ? <Mensaje tono="mal" texto="No se pudieron cargar los datos. Revisa la conexión." />
        : !listo ? <Tarjeta><Texto tono="suave">Cargando…</Texto></Tarjeta>
          : <View ref={objetivo('datos')} collapsable={false} style={{ gap: 10 }}><VistaPeriodo d={d} dp={listo} P={P} buscar={buscarDesde} /></View>}

      <Seccion titulo="En el tiempo" />
      {!E ? (
        <Tarjeta estilo={{ gap: 12 }}>
          <Texto tono="suave" tam={14}>Cómo ha cambiado tu plata mes a mes y año a año. Se carga solo cuando lo pides, para que la página abra rápido.</Texto>
          <Boton tipo="tonal" texto={evoCarga === 'cargando' ? 'Cargando…' : evoCarga === 'error' ? 'No cargó · intenta otra vez' : '📈 Ver en el tiempo'}
            ocupado={evoCarga === 'cargando'} onPress={abrirEvo} />
        </Tarjeta>
      ) : <EnElTiempo d={d} E={E} modo={evoModo} setModo={setEvoModo} />}
    </Pagina>
  );
}

function Flecha({ txt, on, onPress }: { txt: string; on: boolean; onPress: () => void }) {
  const { tema: t } = useApp();
  return (
    <Pressable disabled={!on} onPress={() => { Haptics.selectionAsync(); onPress(); }} hitSlop={6}
      style={{ width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: t.relleno2, opacity: on ? 1 : 0.35 }}>
      <Text style={{ color: t.texto, fontSize: 22, fontWeight: '600', marginTop: -2 }}>{txt}</Text>
    </Pressable>
  );
}

/* ---------------- el mes o el año ---------------- */
function VistaPeriodo({ d, dp, P, buscar }: { d: Datos; dp: DP; P: Periodo; buscar: (o: { categoria?: string | null; tipos?: Filtro['tipos'] | null; cuentas?: string[] | null }) => void }) {
  const { tema: t } = useApp();
  const h = hoyISO(), PAL = t.series, GRIS = t.suave;
  const K = kpis(d, dp, P, h);
  const dg = useMemo(() => donaGasto(d, dp, PAL, GRIS), [d, dp, PAL, GRIS]);
  const dc = useMemo(() => donaCuentas(d, dp, PAL, GRIS), [d, dp, PAL, GRIS]);
  const [selG, setSelG] = useState<number | null>(null);
  const [selC, setSelC] = useState<number | null>(null);
  const totG = dg.reduce((a, x) => a + x.total, 0), totC = dc.reduce((a, x) => a + x.total, 0);
  const cats = barrasCats(d, dp.gasto_categorias), ings = barrasCats(d, dp.ingreso_categorias);
  const fm = P.modo === 'mes' ? flujoMes(dp, P, h) : null, fa = P.modo === 'anio' ? flujoAnio(dp) : null;
  const sd = saldo(dp, h), dw = dow(dp);
  const top = dp.top_gastos as unknown as Mov[];
  const tono = (x: string) => (x === 'sube' ? t.sube : x === 'baja' ? t.baja : t.texto);

  return (
    <>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {K.map((k) => (
          <Tarjeta key={k.k} estilo={{ flexBasis: k.ancho ? '100%' : '46%', flexGrow: 1, gap: 2, paddingVertical: 12 }}>
            <Text style={{ color: t.suave, fontSize: 12 }}>{k.k}</Text>
            <Text numberOfLines={1} adjustsFontSizeToFit style={{ color: tono(k.tono), fontSize: 19, fontWeight: '800' }}>{k.v}</Text>
            <Text numberOfLines={2} style={{ color: t.suave, fontSize: 11.5 }}>{k.det}</Text>
          </Tarjeta>
        ))}
      </View>

      <Seccion titulo="Distribución del gasto" />
      <Tarjeta>
        {totG ? <>
          <Dona items={dg} centroLab="Gastaste" sel={selG} onSel={setSelG} />
          <Leyenda items={dg} total={totG} sel={selG} onTap={(i) => (dg[i].otras ? buscar({ tipos: ['gasto'] }) : buscar({ categoria: dg[i].nombre }))} />
        </> : <Vacio txt="Sin gastos en este periodo" />}
      </Tarjeta>

      <Seccion titulo="Gastos por categoría" />
      <Tarjeta>{cats.length ? <BarrasH filas={cats} c1={t.c1} c2={t.c2} onTap={(i) => buscar({ categoria: cats[i].nombre })} /> : <Vacio txt="Nada en este periodo" />}</Tarjeta>

      <Seccion titulo={P.modo === 'mes' ? 'Gasto día a día' : 'Entró vs. salió, mes a mes'} />
      <Tarjeta estilo={{ gap: 8 }}>
        {fm && (fm.vacio ? <Vacio txt={fm.vacio} /> : (
          <Barras labels={fm.labels} maxLabs={10} series={[{ nombre: 'Gastaste', datos: fm.data, color: t.c1, colores: fm.data.map((v) => (v === fm.mx ? t.c1 : hexA2(t.c1, 0.55))) }]}
            tip={(i) => ({ titulo: `${fm.labels[i]} de ${MESES_N[P.m]}`, lineas: [{ txt: money(fm.data[i]) }] })} />
        ))}
        {fa && (fa.vacio ? <Vacio txt={fa.vacio} /> : (
          <Barras labels={MES3} series={[{ nombre: 'Entró', datos: fa.ent, color: t.sube }, { nombre: 'Salió', datos: fa.sal, color: t.baja }]} maxLabs={12}
            ejeLab={(i) => MES3[i].slice(0, 1).toUpperCase()}
            tip={(i) => ({ titulo: cap(MESES_N[i]), lineas: [{ color: t.sube, txt: `Entró: ${money(fa.ent[i])}` }, { color: t.baja, txt: `Salió: ${money(fa.sal[i])}` }] })} />
        ))}
        {!!(fm?.nota || fa?.nota) && <TextoB txt={(fm?.nota || fa?.nota)!} />}
      </Tarjeta>

      <Seccion titulo="Cómo se movió tu plata" />
      <Tarjeta estilo={{ gap: 8 }}>
        {sd.vacio ? <Vacio txt={sd.vacio} /> : <>
          <Lineas labels={sd.fechas} ejeLab={(i) => (P.modo === 'anio' || i % Math.max(1, Math.ceil(sd.fechas.length / 8)) === 0 ? ejeSaldo(sd.fechas[i], P.modo) : null)}
            series={[{ nombre: 'Plata', datos: sd.vals, color: t.c2, area: true, puntos: (i) => (i === sd.iMn ? t.baja : i === sd.iMx ? t.c2 : null) }]}
            tip={(i) => ({ titulo: fechaTip(sd.fechas[i]), lineas: [{ txt: money(sd.vals[i]) }] })} />
          <TextoB txt={sd.nota} />
        </>}
      </Tarjeta>

      <Seccion titulo="¿Con qué pagas?" />
      <Tarjeta>
        {totC ? <>
          <Dona items={dc} centroLab="Gastos" tam={160} sel={selC} onSel={setSelC} />
          <Leyenda items={dc} total={totC} sel={selC} onTap={(i) => buscar({ tipos: ['gasto'], cuentas: [dc[i].nombre] })} />
        </> : <Vacio txt="Sin gastos en este periodo" />}
      </Tarjeta>

      <Seccion titulo="Ingresos por categoría" />
      <Tarjeta>{ings.length ? <BarrasH filas={ings} c1={t.sube} c2={t.c2} onTap={(i) => buscar({ categoria: ings[i].nombre })} /> : <Vacio txt="Nada en este periodo" />}</Tarjeta>

      <Seccion titulo="Qué día de la semana gastas más" />
      <Tarjeta>
        {dw.vacio ? <Vacio txt={dw.vacio} /> : (
          <Barras labels={DOW} alto={170} series={[{ nombre: 'Gastos', datos: dw.data, color: PAL[0], colores: dw.data.map((v) => (v === dw.mx ? PAL[0] : hexA2(PAL[0], 0.38))) }]}
            tip={(i) => ({ titulo: cap(DOW[i]), lineas: [{ txt: `${money(dw.data[i])} · ${dw.veces[i]} gastos` }] })} />
        )}
      </Tarjeta>

      <Seccion titulo="Los gastos más grandes" />
      <Tarjeta estilo={{ paddingVertical: 4, paddingHorizontal: 0 }}>
        {top.length ? top.map((x, i) => <FilaMovUI key={x.id} d={d} x={{ ...x, tipo: 'gasto' }} primera={i === 0} onPress={() => router.push({ pathname: '/movimiento/[id]', params: { id: x.id } })} />)
          : <Texto tono="suave" estilo={{ padding: 16 }}>Sin gastos en este periodo</Texto>}
      </Tarjeta>
    </>
  );
}
const hexA2 = (h: string, a: number) => { const n = parseInt(h.slice(1, 7), 16); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`; };

/* ---------------- en el tiempo ---------------- */
function EnElTiempo({ d, E, modo, setModo }: { d: Datos; E: Evo; modo: Modo; setModo: (m: Modo) => void }) {
  const { tema: t } = useApp();
  const anual = modo === 'anio', PAL = t.series, GRIS = t.suave;
  const S = useMemo(() => serieEvo(E, modo), [E, modo]);
  const labels = S.map((x) => x.lab);
  const tit = (i: number) => cap(S[i].largo);
  const ctas = cuentasEvo(d, E, S, anual, PAL, GRIS), cats = catsEvo(d, E, S, anual, PAL, GRIS), tabla = tablaEvo(S);
  const lineasTip = (series: { nombre: string; datos: (number | null)[]; color: string }[]) => (i: number) =>
    ({ titulo: tit(i), lineas: series.filter((s) => s.datos[i] != null && (s.datos[i] !== 0)).map((s) => ({ color: s.color, txt: `${s.nombre}: ${money(s.datos[i] as number)}` })) });
  if (!S.length) return <Tarjeta><Texto tono="suave">Aún no hay movimientos</Texto></Tarjeta>;
  return (
    <>
      <SegmentedControl values={['Mes a mes', 'Por año']} selectedIndex={anual ? 1 : 0}
        onChange={(e) => { Haptics.selectionAsync(); setModo(e.nativeEvent.selectedSegmentIndex ? 'anio' : 'mes'); }}
        tintColor={IOS ? undefined : t.a1Suave} appearance={t.claro ? 'light' : 'dark'} style={{ height: IOS ? 32 : 44 }} />

      <Seccion titulo="Evolución del balance" />
      <Tarjeta estilo={{ gap: 8 }}>
        <Lineas labels={labels} banda={{ max: S.map((x) => x.plata_max), min: S.map((x) => x.plata_min), color: t.c1 }}
          series={[{ nombre: 'Cierre', datos: S.map((x) => x.plata_fin), color: t.c2, puntos: () => t.c2 }]}
          tip={(i) => ({ titulo: tit(i), lineas: [{ color: t.c2, txt: `Cierre: ${money(S[i].plata_fin)}` }, { txt: `Máximo: ${money(S[i].plata_max)}` }, { txt: `Mínimo: ${money(S[i].plata_min)}` }] })} />
        <TextoB txt={notaEvo(S, anual)} />
      </Tarjeta>

      <Seccion titulo="Entró vs. salió" />
      <Tarjeta>
        <Barras labels={labels} series={[{ nombre: 'Entró', datos: S.map((x) => x.entradas), color: t.sube }, { nombre: 'Salió', datos: S.map((x) => x.salidas), color: t.baja }]}
          tip={(i) => ({ titulo: tit(i), lineas: [{ color: t.sube, txt: `Entró: ${money(S[i].entradas)}` }, { color: t.baja, txt: `Salió: ${money(S[i].salidas)}` }] })} />
      </Tarjeta>

      <Seccion titulo="Lo que te quedó (neto)" />
      <Tarjeta>
        <Barras labels={labels} alto={170} series={[{ nombre: 'Neto', datos: S.map((x) => x.neto), color: t.sube, colores: S.map((x) => (x.neto < 0 ? t.baja : t.sube)) }]}
          tip={(i) => ({ titulo: tit(i), lineas: [{ txt: `Neto: ${money(S[i].neto)}` }] })} />
      </Tarjeta>

      <Seccion titulo="Plata por cuenta al cierre" />
      <Tarjeta>
        {ctas.length ? <Lineas labels={labels} series={ctas} tip={lineasTip(ctas)} /> : <Vacio txt="Todavía no hay datos" />}
      </Tarjeta>

      <Seccion titulo="Categorías en el tiempo" />
      <Tarjeta>
        {cats.length ? <Barras labels={labels} alto={240} apiladas series={cats} tip={lineasTip(cats)} /> : <Vacio txt="Todavía no hay gastos" />}
      </Tarjeta>

      <Seccion titulo={anual ? 'Plata por año' : 'Plata por mes'} />
      {tabla && (
        <Tarjeta estilo={{ gap: 4 }}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10, paddingBottom: 10, borderBottomWidth: 0.5, borderColor: t.linea }}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: t.suave, fontSize: 12 }}>Lo máximo que he tenido</Text>
              <Text style={{ color: t.texto, fontSize: 24, fontWeight: '800' }}>{tabla.pico}</Text>
            </View>
            <Text style={{ color: t.suave, fontSize: 12 }}>{tabla.picoDia}</Text>
          </View>
          {tabla.filas.map((x, i) => (
            <View key={i} style={{ paddingVertical: 10, gap: 6, borderTopWidth: i ? 0.5 : 0, borderColor: t.linea }}>
              <Text style={{ color: t.texto, fontSize: 15, fontWeight: '700' }}>{cap(x.largo)}</Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {([['Entró', x.entradas, t.sube], ['Salió', x.salidas, t.baja], ['Neto', x.neto, x.neto < 0 ? t.baja : t.sube]] as const).map(([k, v, c]) => (
                  <View key={k} style={{ flex: 1 }}>
                    <Text style={{ color: t.suave, fontSize: 11 }}>{k}</Text>
                    <Text numberOfLines={1} adjustsFontSizeToFit style={{ color: c, fontSize: 14, fontWeight: '700' }}>{money(v)}</Text>
                  </View>
                ))}
              </View>
              <TextoB txt={x.sub} tam={12} />
            </View>
          ))}
        </Tarjeta>
      )}
    </>
  );
}
