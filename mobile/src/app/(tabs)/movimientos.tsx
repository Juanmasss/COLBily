import { useCallback, useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { useApp } from '@/estado/app';
import { cap, finMes, iniMes, MESES_N } from '@/core/fechas';
import { money } from '@/core/pesos';
import { agrupar, filaMov, type Mov } from '@/core/movs';
import { Boton, Encabezado, Mensaje, Pagina, Tarjeta, Texto } from '@/ui/base';

/**
 * Movimientos: por ahora, los de cada mes (la misma consulta de la web: buscar_movimientos).
 * El buscador, el detalle y editar llegan en el paso de Movimientos.
 */
const NOMTP: Record<string, string> = { gasto: 'Gastos', ingreso: 'Ingresos', pago_tc: 'Pagos TC', traslado: 'Traslados' };

export default function Movimientos() {
  const { sb, datos: d, tema: t } = useApp();
  const hoy = new Date();
  const [mes, setMes] = useState({ y: hoy.getFullYear(), m: hoy.getMonth() });
  const [r, setR] = useState<{ filas: Mov[]; total: number; sumas: Record<string, number> } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  const pedir = useCallback(async () => {
    if (!sb) return;
    setCargando(true);
    const { data, error: e } = await sb.rpc('buscar_movimientos', { p_desde: iniMes(mes.y, mes.m), p_hasta: finMes(mes.y, mes.m), p_limite: null, p_offset: 0 });
    setCargando(false);
    if (e) return setError('No se pudieron cargar los movimientos');
    setError(null);
    setR(data as { filas: Mov[]; total: number; sumas: Record<string, number> });
  }, [sb, mes]);

  // se vuelven a pedir al cambiar de mes y cada vez que llegan datos nuevos (ej. al anotar)
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- pide los movimientos a la base (externo)
    pedir();
  }, [pedir, d?.cargadoEn]);

  const mover = (n: number) => setMes(({ y, m }) => { const x = new Date(y, m + n, 1); return { y: x.getFullYear(), m: x.getMonth() }; });
  const esEste = mes.y === hoy.getFullYear() && mes.m === hoy.getMonth();
  const G = r ? agrupar(r.filas) : [];

  return (
    <Pagina onRefrescar={pedir} refrescando={cargando && !!r}>
      <Encabezado titulo="Movimientos" sub={`${cap(MESES_N[mes.m])} ${mes.y}${r ? ` · ${r.total} movimiento${r.total === 1 ? '' : 's'}` : ''}`} />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Boton tipo="tonal" texto="‹ Anterior" onPress={() => mover(-1)} estilo={{ flex: 1, minHeight: 42 }} />
        <Boton tipo="tonal" texto="Siguiente ›" onPress={() => mover(1)} desactivado={esEste} estilo={{ flex: 1, minHeight: 42 }} />
      </View>
      {r && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {['gasto', 'ingreso', 'pago_tc', 'traslado'].filter((k) => Number(r.sumas?.[k])).map((k) => (
            <View key={k} style={{ backgroundColor: t.relleno2, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 6 }}>
              <Text style={{ color: t.suave, fontSize: 13 }}>{NOMTP[k]} <Text style={{ fontWeight: '700', color: k === 'ingreso' ? t.sube : k === 'traslado' ? t.texto : t.baja }}>{money(Number(r.sumas[k]))}</Text></Text>
            </View>
          ))}
        </View>
      )}
      {error && <Mensaje tono="mal" texto={error} />}
      {d && r && (
        <Tarjeta estilo={{ paddingVertical: 4, paddingHorizontal: 0 }}>
          {G.length === 0 ? <Texto tono="suave" estilo={{ padding: 16 }}>Todavía no hay movimientos este mes</Texto> : G.map((x, i) => {
            const f = filaMov(d, x);
            return (
              <View key={x.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12,
                borderTopWidth: i ? 0.5 : 0, borderColor: t.linea }}>
                <Text style={{ fontSize: 22, width: 30, textAlign: 'center' }}>{f.ico}</Text>
                <View style={{ flex: 1 }}>
                  <Texto peso="600" lineas={1}>{f.titulo}</Texto>
                  <Texto tono="suave" tam={12} lineas={2}>{f.sub}</Texto>
                </View>
                <Text style={{ color: f.entra ? t.sube : t.baja, fontWeight: '700', fontSize: 15, fontVariant: ['tabular-nums'] }}>{f.monto}</Text>
              </View>
            );
          })}
        </Tarjeta>
      )}
      <Texto tono="tenue" tam={12} estilo={{ textAlign: 'center' }}>El buscador, el detalle y editar llegan en el paso de Movimientos.</Texto>
    </Pagina>
  );
}
