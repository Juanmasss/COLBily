import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View, type ScrollViewInstance } from 'react-native';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { objetivo } from '@/estado/objetivos';
import { useApp } from '@/estado/app';
import { tutorialEvento } from '@/estado/tutorial';
import { alternar, cuantosFiltros, describir, filtroVacio, paramsDe, type Filtro, type FModo } from '@/core/buscar';
import { catsAct, plataAct, tarjAct } from '@/core/cuentas';
import { cap, hoyISO, MESES_N } from '@/core/fechas';
import { agrupar, nPagos, type TipoMov } from '@/core/movs';
import { buscarMovs, type Params, type Resultado } from '@/data/movimientos';
import type { Datos } from '@/data/tipos';
import { Boton, Etiqueta, Ficha, Fichas, IOS, Mensaje, Tarjeta, Texto } from '@/ui/base';
import { CampoFecha, FechaOpcional } from '@/ui/fecha';
import { campo } from '@/ui/form';
import { FilaMovUI, Pildoras, Seccion } from '@/ui/movs';

/**
 * El buscador de movimientos (el de la web): lo usan Movimientos y Datos (al tocar una categoría o una cuenta).
 * Los campos del filtro (CamposFiltro) también los usa el Excel.
 */
const abrir = (id: string) => router.push({ pathname: '/movimiento/[id]', params: { id } });

export function Buscador({ d, inicial, auto, arriba }: { d: Datos; inicial?: Filtro; auto?: boolean; arriba?: boolean }) {
  const { sb } = useApp();
  const [F, setF] = useState<Filtro>(() => inicial ?? filtroVacio());
  const [B, setB] = useState<{ params: Params; desc: string; filas: Resultado['filas']; total: number; sumas: Resultado['sumas'] } | null>(null);
  const [ocupado, setOcupado] = useState<'' | 'buscar' | '5' | 'todos'>('');
  const [error, setError] = useState<string | null>(null);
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
  const buscar = () => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); tutorialEvento('buscar'); pedir(paramsDe(F), describir(d, F), 5, true, 'buscar', []); };
  /* al volver de editar o borrar, los resultados se refrescan (refrescarBusqueda) */
  const ultimo = useRef(d.cargadoEn);
  useEffect(() => {
    if (ultimo.current === d.cargadoEn) return;
    ultimo.current = d.cargadoEn;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- vuelve a pedir a la base (externo)
    if (B) pedir(B.params, B.desc, Math.max(nPagos(B.filas), 5), true, '', []);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo cuando llegan datos nuevos
  }, [d.cargadoEn]);

  /* desde Datos llega con el filtro puesto: busca de una vez */
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- pide a la base (externo) al abrir
    if (auto) pedir(paramsDe(F), describir(d, F), 5, true, 'buscar', []);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo al abrir
  }, []);

  const n = cuantosFiltros(F);
  const anios: number[] = [];
  for (let y = new Date().getFullYear(); y >= primerAnio; y--) anios.push(y);
  const nB = B ? nPagos(B.filas) : 0, falta = B ? B.total - nB : 0;

  const resultados = (
    <View ref={objetivo('resultados')} collapsable={false} style={{ gap: 10 }}>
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
    </View>
  );
  return (
    <>
      {arriba && resultados}
      <Seccion titulo={arriba ? 'Cambiar la búsqueda' : 'Buscar movimientos'} />
      <View ref={objetivo('buscador')} collapsable={false}>
      <Tarjeta estilo={{ gap: 4 }}>
        <CamposFiltro d={d} F={F} pon={pon} anios={anios} onBuscar={buscar} />
        <Texto tono="suave" tam={12} estilo={{ marginTop: 10 }}>Nada es obligatorio: lo que dejes vacío no filtra. En tipo y cuenta puedes marcar varios.</Texto>
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 8 }}>
          <Boton tipo="tonal" texto="Limpiar" estilo={{ flex: 1 }} onPress={() => { setF(filtroVacio()); setB(null); setError(null); pide.current++; }} />
          <Boton texto={n ? `Buscar (${n})` : 'Buscar todo'} estilo={{ flex: 1.4 }} ocupado={ocupado === 'buscar'} onPress={buscar} />
        </View>
      </Tarjeta>
      </View>

      {!arriba && resultados}
    </>
  );
}

/** Los campos del filtro (fecha, tipo, cuenta, categoría, descripción). sinDetalle: el Excel sin detalles no filtra por categoría ni descripción. */
export function CamposFiltro({ d, F, pon, anios, onBuscar, sinDetalle }: { d: Datos; F: Filtro; pon: (x: Partial<Filtro>) => void; anios: number[]; onBuscar?: () => void; sinDetalle?: boolean }) {
  const { tema: t } = useApp();
  const [verCats, setVerCats] = useState(false);
  const meses = useRef<ScrollViewInstance>(null), movido = useRef(false);
  const cuentas = [...plataAct(d), ...tarjAct(d), ...d.cuentas.filter((k) => k.borrada)];
  const ico = (k: Datos['cuentas'][number]) => (k.borrada ? '🗑' : k.tipo === 'tarjeta' ? '💳' : k.tipo === 'efectivo' ? '💵' : k.id === 'nequi' ? '📲' : '🏦');
  const act = catsAct(d), pap = d.categorias.filter((c) => c.borrada_en);
  const grupos: [string, typeof act][] = [['Gastos', act.filter((c) => c.tipo === 'gasto')], ['Ingresos', act.filter((c) => c.tipo === 'ingreso')], ['🗑 En la papelera', pap]];
  const catSel = d.categorias.find((c) => c.nombre === F.categoria);
  return (
    <>
        {!sinDetalle && <>
        <Etiqueta>Descripción</Etiqueta>
        <TextInput value={F.texto} onChangeText={(texto) => pon({ texto })} placeholder="ej. almuerzo, gasolina, Juanes…" placeholderTextColor={t.tenue}
          returnKeyType="search" onSubmitEditing={onBuscar} clearButtonMode="while-editing" autoCorrect={false}
          selectionColor={t.a1} cursorColor={t.a1} style={{ ...campo(t), flex: undefined, paddingVertical: 12 }} />

        </>}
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
              <ScrollView ref={meses} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                {/* el mes escogido se ve de una vez (diciembre queda al final de la fila) */}
                {MESES_N.map((m, i) => (
                  <View key={m} onLayout={(e) => { if (F.mes === i && !movido.current) { movido.current = true; meses.current?.scrollTo({ x: Math.max(0, e.nativeEvent.layout.x - 8), animated: false }); } }}>
                    <Ficha texto={cap(m)} on={F.mes === i} onPress={() => pon({ mes: i })} />
                  </View>
                ))}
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

        {!sinDetalle && <>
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

        </>}
    </>
  );
}
