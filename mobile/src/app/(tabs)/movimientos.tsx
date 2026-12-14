import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useApp } from '@/estado/app';
import { alternar, cuantosFiltros, describir, filtroVacio, paramsDe, type Filtro, type FModo } from '@/core/buscar';
import { catsAct, plataAct, tarjAct } from '@/core/cuentas';
import { cap, finMes, hoyISO, iniMes, MESES_N } from '@/core/fechas';
import { agrupar, nPagos, type TipoMov } from '@/core/movs';
import { buscarMovs, type Params, type Resultado } from '@/data/movimientos';
import type { Datos } from '@/data/tipos';
import { Boton, Encabezado, Etiqueta, Ficha, Fichas, IOS, Mensaje, Pagina, Tarjeta, Texto } from '@/ui/base';
import { CampoFecha, FechaOpcional } from '@/ui/fecha';
import { campo } from '@/ui/form';
import { FilaMovUI, Pildoras, Seccion } from '@/ui/movs';

/**
 * Movimientos, como la web: los de este mes (los últimos 5, o todos) y el buscador
 * (ningún filtro es obligatorio; resultados de 5 en 5 o todos). Tocar uno abre el detalle.
 */
const abrir = (id: string) => router.push({ pathname: '/movimiento/[id]', params: { id } });

export default function Movimientos() {
  const { sb, datos: d } = useApp();
  const [mes, setMes] = useState<(Resultado & { todos: boolean }) | null>(null);
  const [errMes, setErrMes] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);
  const [todos, setTodos] = useState(false);
  const pide = useRef(0);

  /* este mes (refrescarMes de la web) */
  const pedirMes = useCallback(async () => {
    if (!sb) return;
    const h = new Date(), yo = ++pide.current;
    setCargando(true);
    try {
      const r = await buscarMovs(sb, { p_desde: iniMes(h.getFullYear(), h.getMonth()), p_hasta: finMes(h.getFullYear(), h.getMonth()) }, todos ? null : 5, 0);
      if (yo !== pide.current) return;
      setMes({ ...r, todos }); setErrMes(null);
    } catch (e) { if (yo === pide.current) setErrMes((e as Error).message); }
    finally { if (yo === pide.current) setCargando(false); }
  }, [sb, todos]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- pide los movimientos a la base (externo)
    pedirMes();
  }, [pedirMes, d?.cargadoEn]);

  if (!d) return <Pagina><Encabezado titulo="Movimientos" /><Texto tono="suave">Cargando…</Texto></Pagina>;
  const nm = MESES_N[new Date().getMonth()];
  const G = mes ? agrupar(mes.filas) : [];
  return (
    <Pagina onRefrescar={pedirMes} refrescando={cargando && !!mes}>
      <Encabezado titulo="Movimientos" sub="Toca uno para ver el detalle o editarlo" />
      <Seccion titulo={`${cap(nm)} ${new Date().getFullYear()}`} cuenta={mes?.total ? `${mes.total} movimiento${mes.total === 1 ? '' : 's'}` : undefined} />
      {errMes && <Mensaje tono="mal" texto={errMes} />}
      <Tarjeta estilo={{ paddingVertical: 4, paddingHorizontal: 0 }}>
        <Pildoras sumas={mes?.sumas} />
        {!mes ? <Texto tono="suave" estilo={{ padding: 16 }}>Cargando…</Texto>
          : G.length === 0 ? <Texto tono="suave" estilo={{ padding: 16 }}>Todavía no hay movimientos este mes</Texto>
          : <View style={{ marginTop: 6 }}>{G.map((x, i) => <FilaMovUI key={x.pago_grupo || x.id} d={d} x={x} primera={i === 0} onPress={() => abrir(x.id)} />)}</View>}
        {mes && mes.total > 5 && (
          <Boton tipo="texto" texto={mes.todos ? 'Ver solo los últimos 5' : `Ver todos los de ${nm} (${mes.total})`} ocupado={cargando}
            onPress={() => setTodos((v) => !v)} />
        )}
      </Tarjeta>
      <Buscador d={d} />
    </Pagina>
  );
}

/* ---------------- el buscador ---------------- */
function Buscador({ d }: { d: Datos }) {
  const { sb, tema: t } = useApp();
  const [F, setF] = useState<Filtro>(() => filtroVacio());
  const [B, setB] = useState<{ params: Params; desc: string; filas: Resultado['filas']; total: number; sumas: Resultado['sumas'] } | null>(null);
  const [ocupado, setOcupado] = useState<'' | 'buscar' | '5' | 'todos'>('');
  const [error, setError] = useState<string | null>(null);
  const [verCats, setVerCats] = useState(false);
  const [primerAnio, setPrimerAnio] = useState(new Date().getFullYear());
  const pide = useRef(0);
  const pon = (x: Partial<Filtro>) => setF((v) => ({ ...v, ...x }));

  /* desde qué año hay movimientos (para escoger el año), como cargarPrimerAnio */
  useEffect(() => {
    if (!sb) return;
    sb.from('movimientos').select('fecha').order('fecha').limit(1).then(({ data }) => {
      if (data && data[0]) setPrimerAnio(Math.min(Number(String(data[0].fecha).slice(0, 4)), new Date().getFullYear()));
    });
  }, [sb]);

  /* limite = cuántos más (null = todos los que faltan); reemplazar = desde el principio */
  const pedir = async (params: Params, desc: string, limite: number | null, reemplazar: boolean, cual: typeof ocupado, previas: Resultado['filas']) => {
    if (!sb) return;
    const yo = ++pide.current;
    setOcupado(cual);
    try {
      const r = await buscarMovs(sb, params, limite, reemplazar ? 0 : nPagos(previas));
      if (yo !== pide.current) return;
      setB({ params, desc, filas: reemplazar ? r.filas : previas.concat(r.filas), total: r.total, sumas: r.sumas });
      setError(null);
    } catch { if (yo === pide.current) setError('No se pudo buscar'); }
    finally { if (yo === pide.current) setOcupado(''); }
  };
  const buscar = () => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); pedir(paramsDe(F), describir(d, F), 5, true, 'buscar', []); };
  /* al volver de editar o borrar, los resultados se refrescan (refrescarBusqueda) */
  const ultimo = useRef(d.cargadoEn);
  useEffect(() => {
    if (ultimo.current === d.cargadoEn) return;
    ultimo.current = d.cargadoEn;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- vuelve a pedir a la base (externo)
    if (B) pedir(B.params, B.desc, Math.max(nPagos(B.filas), 5), true, '', []);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo cuando llegan datos nuevos
  }, [d.cargadoEn]);

  const n = cuantosFiltros(F);
  const anios: number[] = [];
  for (let y = new Date().getFullYear(); y >= primerAnio; y--) anios.push(y);
  const cuentas = [...plataAct(d), ...tarjAct(d), ...d.cuentas.filter((k) => k.borrada)];
  const ico = (k: Datos['cuentas'][number]) => (k.borrada ? '🗑' : k.tipo === 'tarjeta' ? '💳' : k.tipo === 'efectivo' ? '💵' : k.id === 'nequi' ? '📲' : '🏦');
  const act = catsAct(d), pap = d.categorias.filter((c) => c.borrada_en);
  const grupos: [string, typeof act][] = [['Gastos', act.filter((c) => c.tipo === 'gasto')], ['Ingresos', act.filter((c) => c.tipo === 'ingreso')], ['🗑 En la papelera', pap]];
  const catSel = d.categorias.find((c) => c.nombre === F.categoria);
  const nB = B ? nPagos(B.filas) : 0, falta = B ? B.total - nB : 0;

  return (
    <>
      <Seccion titulo="Buscar movimientos" />
      <Tarjeta estilo={{ gap: 4 }}>
        <Etiqueta>Descripción</Etiqueta>
        <TextInput value={F.texto} onChangeText={(texto) => pon({ texto })} placeholder="ej. almuerzo, gasolina, Juanes…" placeholderTextColor={t.tenue}
          returnKeyType="search" onSubmitEditing={buscar} clearButtonMode="while-editing" autoCorrect={false}
          selectionColor={t.a1} cursorColor={t.a1} style={{ ...campo(t), flex: undefined, paddingVertical: 12 }} />

        <Etiqueta>Fecha</Etiqueta>
        <Fichas>
          {([['', 'Todas'], ['dia', 'Día'], ['mes', 'Mes'], ['anio', 'Año'], ['rango', 'Rango']] as [FModo, string][]).map(([m, txt]) => (
            <Ficha key={m} texto={txt} on={F.fmodo === m} onPress={() => pon({ fmodo: m, dia: m === 'dia' && !F.dia ? hoyISO() : F.dia })} />
          ))}
        </Fichas>
        {F.fmodo === 'dia' && <View style={{ marginTop: 8 }}><CampoFecha valor={F.dia || hoyISO()} onCambio={(dia) => pon({ dia })} /></View>}
        {(F.fmodo === 'mes' || F.fmodo === 'anio') && (
          <View style={{ gap: 8, marginTop: 8 }}>
            {F.fmodo === 'mes' && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                {MESES_N.map((m, i) => <Ficha key={m} texto={cap(m)} on={F.mes === i} onPress={() => pon({ mes: i })} />)}
              </ScrollView>
            )}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {anios.map((y) => <Ficha key={y} texto={String(y)} on={F.anio === y} onPress={() => pon({ anio: y })} />)}
            </ScrollView>
          </View>
        )}
        {F.fmodo === 'rango' && (
          <View style={{ gap: 8, marginTop: 8 }}>
            <Texto tono="suave2" tam={12} peso="600">Desde</Texto>
            <FechaOpcional valor={F.desde} onCambio={(desde) => pon({ desde })} vacio="El principio" />
            <Texto tono="suave2" tam={12} peso="600">Hasta</Texto>
            <FechaOpcional valor={F.hasta} onCambio={(hasta) => pon({ hasta })} vacio="Hoy" />
          </View>
        )}

        <Etiqueta>Tipo</Etiqueta>
        <Fichas>
          {([['gasto', 'Gasto'], ['ingreso', 'Ingreso'], ['pago_tc', '💳 Pago TC'], ['traslado', '🔁 Traslado']] as [TipoMov, string][]).map(([v, txt]) => (
            <Ficha key={v} texto={txt} on={F.tipos.includes(v)} onPress={() => pon({ tipos: alternar(F.tipos, v) })} />
          ))}
        </Fichas>

        <Etiqueta>Cuenta o tarjeta</Etiqueta>
        <Fichas>
          {cuentas.map((k) => <Ficha key={k.id} texto={`${ico(k)} ${k.nombre}`} on={F.cuentas.includes(k.id)} onPress={() => pon({ cuentas: alternar(F.cuentas, k.id) })} />)}
        </Fichas>

        <Etiqueta>Categoría</Etiqueta>
        <Pressable onPress={() => { Haptics.selectionAsync(); setVerCats((v) => !v); }}
          style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: t.relleno2, borderRadius: IOS ? 12 : 10, paddingHorizontal: 14, paddingVertical: 12,
            borderWidth: IOS ? 0 : 1, borderColor: t.borde }}>
          <Text style={{ flex: 1, color: t.texto, fontSize: 16 }}>{catSel ? `${catSel.icono} ${catSel.nombre}` : 'Todas las categorías'}</Text>
          <Text style={{ color: t.suave, fontSize: 16 }}>{verCats ? '▴' : '▾'}</Text>
        </Pressable>
        {verCats && (
          <View style={{ gap: 6, marginTop: 8 }}>
            <Fichas><Ficha texto="Todas las categorías" on={!F.categoria} onPress={() => { pon({ categoria: '' }); setVerCats(false); }} /></Fichas>
            {grupos.filter(([, l]) => l.length).map(([g, l]) => (
              <View key={g} style={{ gap: 6 }}>
                <Texto tono="suave2" tam={12} peso="700">{g.toUpperCase()}</Texto>
                <Fichas>{l.map((c) => <Ficha key={c.id} texto={`${c.icono} ${c.nombre}`} on={F.categoria === c.nombre} onPress={() => { pon({ categoria: c.nombre }); setVerCats(false); }} />)}</Fichas>
              </View>
            ))}
          </View>
        )}

        <Texto tono="suave" tam={12} estilo={{ marginTop: 10 }}>Nada es obligatorio: lo que dejes vacío no filtra. En tipo y cuenta puedes marcar varios.</Texto>
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 8 }}>
          <Boton tipo="tonal" texto="Limpiar" estilo={{ flex: 1 }} onPress={() => { setF(filtroVacio()); setB(null); setError(null); pide.current++; }} />
          <Boton texto={n ? `Buscar (${n})` : 'Buscar todo'} estilo={{ flex: 1.4 }} ocupado={ocupado === 'buscar'} onPress={buscar} />
        </View>
      </Tarjeta>

      {error && <Mensaje tono="mal" texto={error} />}
      {B && (
        <>
          <Seccion titulo="Resultados" cuenta={B.total ? `${nB < B.total ? `${nB} de ` : ''}${B.total}` : undefined} />
          <Tarjeta estilo={{ paddingVertical: 4, paddingHorizontal: 0 }}>
            <Texto tono="suave" tam={13} estilo={{ paddingHorizontal: 16, paddingTop: 12 }}>{B.desc}</Texto>
            <Pildoras sumas={B.sumas} />
            {nB ? <View style={{ marginTop: 6 }}>{agrupar(B.filas).map((x, i) => <FilaMovUI key={x.pago_grupo || x.id} d={d} x={x} primera={i === 0} onPress={() => abrir(x.id)} />)}</View>
              : <Texto tono="suave" estilo={{ padding: 16 }}>No hay movimientos con esos filtros</Texto>}
            {falta > 0 && (
              <View style={{ flexDirection: 'row', gap: 8, padding: 12 }}>
                <Boton tipo="tonal" texto={`Ver ${Math.min(5, falta)} más`} estilo={{ flex: 1, minHeight: 44 }} ocupado={ocupado === '5'}
                  onPress={() => pedir(B.params, B.desc, 5, false, '5', B.filas)} />
                <Boton tipo="tonal" texto={`Ver todos (${falta})`} estilo={{ flex: 1, minHeight: 44 }} ocupado={ocupado === 'todos'}
                  onPress={() => pedir(B.params, B.desc, null, false, 'todos', B.filas)} />
              </View>
            )}
          </Tarjeta>
        </>
      )}
    </>
  );
}
