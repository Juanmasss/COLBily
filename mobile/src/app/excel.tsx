import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { useApp } from '@/estado/app';
import { describir, filtroVacio, paramsDe, type Filtro } from '@/core/buscar';
import { colorExcel, filtroX, gruposDe, nombreExcel, pesoTxt, pesoX, planoExcel, plataExcel, progresoExcel, subExcel, textoBloqueo, EXCEL_MIN } from '@/core/descarga';
import { crearExcel } from '@/core/excel';
import { hoyISO, MESES_N } from '@/core/fechas';
import { buscarMovs } from '@/data/movimientos';
import type { Mov } from '@/core/movs';
import { Boton, Mensaje, Pagina, Tarjeta, Texto } from '@/ui/base';
import { CamposFiltro } from '@/ui/buscador';
import { TextoB } from '@/ui/graficas';

/**
 * Descargar en Excel, como la web: el mismo filtro del buscador y el mismo excel.js.
 * El archivo se arma aquí mismo y se entrega con la hoja de compartir (Guardar en Archivos, WhatsApp, correo…);
 * después se borra del teléfono: no se guarda nada en la app ni en la base.
 */
const SIN_FILTRO = { p_texto: null, p_tipos: null, p_cuentas: null, p_categoria: null, p_origen: null, p_desde: null, p_hasta: null };
const generado = (x = new Date()) => {
  const h = x.getHours(), m = String(x.getMinutes()).padStart(2, '0');
  return `${x.getDate()} de ${MESES_N[x.getMonth()]} de ${x.getFullYear()}, ${h % 12 || 12}:${m} ${h < 12 ? 'a. m.' : 'p. m.'}`;
};

export default function Excel() {
  const { det: detP } = useLocalSearchParams<{ det?: string }>();
  const det = detP !== '0';
  const { sb, datos: d, tema: t } = useApp();
  const [F, setF] = useState<Filtro>(() => ({ ...filtroVacio(), fmodo: 'mes' }));
  const [total, setTotal] = useState<number | null>(null);
  const [todos, setTodos] = useState<number | null>(null);
  const [ocupado, setOcupado] = useState<'' | 'filtro' | 'todos'>('');
  const [msg, setMsg] = useState<{ t: string; tono: 'bien' | 'mal' } | null>(null);
  const [anios, setAnios] = useState<number[]>([new Date().getFullYear()]);
  const pide = useRef(0);
  const pon = (x: Partial<Filtro>) => { setMsg(null); setF((v) => ({ ...v, ...x })); };
  const FX = filtroX(F, det);

  useEffect(() => {
    if (!sb) return;
    buscarMovs(sb, SIN_FILTRO, 0, 0).then((r) => setTodos(r.total)).catch(() => {});
    sb.from('movimientos').select('fecha').order('fecha').limit(1).then(({ data }) => {
      const y = new Date().getFullYear(), p = data && data[0] ? Math.min(Number(String(data[0].fecha).slice(0, 4)), y) : y;
      const L: number[] = []; for (let a = y; a >= p; a--) L.push(a); setAnios(L);
    });
  }, [sb]);
  /* contar lo que entra con el filtro (un momento después de cambiarlo) */
  const clave = JSON.stringify(paramsDe(FX));
  useEffect(() => {
    if (!sb) return;
    const yo = ++pide.current;
    const tm = setTimeout(() => {
      buscarMovs(sb, JSON.parse(clave), 0, 0).then((r) => { if (yo === pide.current) setTotal(r.total); }).catch(() => { if (yo === pide.current) setTotal(-1); });
    }, 300);
    return () => clearTimeout(tm);
  }, [sb, clave]);

  if (!d) return <Pagina conEncabezado><Texto tono="suave">Cargando…</Texto></Pagina>;
  const p = progresoExcel(d);
  const desc = describir(d, FX, 'Todas las fechas');

  const descargar = async (deTodos: boolean) => {
    if (!sb || ocupado) return;
    setOcupado(deTodos ? 'todos' : 'filtro'); setMsg(null);
    let archivo: File | null = null;
    try {
      const prm = deTodos ? SIN_FILTRO : paramsDe(FX);
      const [r, pm] = await Promise.all([buscarMovs(sb, prm, null, 0), sb.rpc('plata_por_mes')]);
      const filas = (r.filas || []) as Mov[];
      if (!filas.length) { setMsg({ t: 'No hay movimientos con esos filtros', tono: 'mal' }); return; }
      const G = gruposDe(d, filas);
      const ap = d.apariencia, app = ap?.edicion === 'business' ? ap?.app_nombre || 'COLBily' : 'COLBily';
      const bytes = await crearExcel({
        detalles: det, app, filtro: deTodos ? 'todos los movimientos' : describir(d, FX, 'todas las fechas'),
        desde: prm.p_desde, hasta: prm.p_hasta, hoy: hoyISO(), generado: generado(), ...colorExcel(t.id),
        cuentas: d.cuentas.map((k) => k.nombre), filas: filas.flatMap((x) => planoExcel(d, x, det, G)),
        plata: plataExcel((!pm.error && pm.data) || [], prm.p_desde, prm.p_hasta),
      });
      const nombre = nombreExcel(F, deTodos, det);
      archivo = new File(Paths.cache, nombre);
      if (archivo.exists) archivo.delete();
      archivo.create();
      await archivo.write(bytes);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setMsg({ t: `✓ Listo: ${nombre} (${pesoTxt(bytes.length)}). Escoge dónde guardarlo o a quién mandarlo.`, tono: 'bien' });
      await Sharing.shareAsync(archivo.uri, { mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', dialogTitle: nombre, UTI: 'org.openxmlformats.spreadsheetml.sheet' });
    } catch (e) {
      console.error(e);
      setMsg({ t: 'No se pudo armar el Excel. Revisa la conexión e intenta otra vez.', tono: 'mal' });
    } finally {
      /* no queda copia en el teléfono */
      try { if (archivo?.exists) archivo.delete(); } catch { /* ya no estaba */ }
      setOcupado('');
    }
  };

  const titulo = <Stack.Screen options={{ title: det ? 'Descargar con detalles' : 'Descargar sin detalles' }} />;
  if (!p.ok) {
    return (
      <Pagina conEncabezado>
        {titulo}
        <Tarjeta estilo={{ gap: 10 }}>
          <Texto peso="700">🔒 Tu Excel se desbloquea cuando lleves un tiempo anotando: {EXCEL_MIN.movs} movimientos y {EXCEL_MIN.dias} días desde el primero.</Texto>
          <View style={{ height: 8, borderRadius: 4, backgroundColor: t.relleno2, overflow: 'hidden' }}>
            <View style={{ width: `${p.pct}%`, height: 8, borderRadius: 4, backgroundColor: t.a1 }} />
          </View>
          <TextoB txt={textoBloqueo(p)} tam={13} />
        </Tarjeta>
        <Boton tipo="tonal" texto="Volver" onPress={() => router.back()} />
      </Pagina>
    );
  }
  return (
    <Pagina conEncabezado>
      {titulo}
      <Texto tono="suave">{subExcel(det)}</Texto>
      <Tarjeta estilo={{ gap: 4 }}>
        <CamposFiltro d={d} F={F} pon={pon} anios={anios} sinDetalle={!det} />
        <Texto tono="suave" tam={12} estilo={{ marginTop: 10 }}>Nada es obligatorio: lo que dejes vacío no filtra. En tipo y cuenta puedes marcar varios.</Texto>
      </Tarjeta>
      <Tarjeta estilo={{ gap: 4 }}>
        <Texto peso="700" tam={14}>{desc}</Texto>
        <Texto tono="suave" tam={13}>{total == null ? 'Contando…' : total < 0 ? 'No se pudo contar. Revisa la conexión.'
          : total === 0 ? 'No hay movimientos con esos filtros.' : `${total} movimiento${total === 1 ? '' : 's'} · el archivo pesa ≈ ${pesoX(total, det)}`}</Texto>
      </Tarjeta>
      {msg && <Mensaje tono={msg.tono} texto={msg.t} />}
      <Boton texto={ocupado === 'filtro' ? 'Armando el Excel…' : '⬇ Descargar'} ocupado={ocupado === 'filtro'} desactivado={!!ocupado || !(total && total > 0)} onPress={() => descargar(false)} />
      <Tarjeta estilo={{ gap: 10, marginTop: 6 }}>
        <TextoB tam={13} txt={`⚠️ **Descargar todos** trae todos tus movimientos, sin filtros${todos != null ? ` (hoy son ${todos}, ≈ ${pesoX(todos, det)})` : ''}. Puede ser un archivo muy grande: depende de cuántos movimientos tengas anotados, y tarda más en armarse.`} />
        <Boton tipo="tonal" texto={ocupado === 'todos' ? 'Armando el Excel…' : todos != null ? `⬇ Descargar todos (${todos})` : '⬇ Descargar todos'}
          ocupado={ocupado === 'todos'} desactivado={!!ocupado || todos === 0} onPress={() => descargar(true)} />
      </Tarjeta>
      <Texto tono="suave" tam={12}>🔒 El Excel se arma aquí mismo y solo queda donde tú lo guardes o lo mandes. No se guarda en la app ni en la base.</Texto>
    </Pagina>
  );
}
