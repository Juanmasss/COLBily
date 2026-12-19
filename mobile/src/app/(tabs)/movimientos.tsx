import { useCallback, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { objetivo } from '@/estado/objetivos';
import { useApp } from '@/estado/app';
import { cap, finMes, iniMes, MESES_N } from '@/core/fechas';
import { agrupar } from '@/core/movs';
import { buscarMovs, type Resultado } from '@/data/movimientos';
import { Boton, Encabezado, Mensaje, Pagina, Tarjeta, Texto } from '@/ui/base';
import { Buscador } from '@/ui/buscador';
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
      <View ref={objetivo('mes-lista')} collapsable={false}>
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
      </View>
      <Buscador d={d} />
    </Pagina>
  );
}
