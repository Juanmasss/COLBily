import { useState } from 'react';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Boton, Caja, Nota, Pantalla, Titulo } from '@/components/ui';
import { crearExcel } from '@/core/excel';
import { leerConexion } from '@/lib/conexion';
import { cliente } from '@/lib/supabase';

/**
 * Prueba 3: armar el Excel con EL MISMO excel.js de la web y compartirlo
 * (hoja de compartir: Guardar en Archivos, WhatsApp, correo…).
 */
type Mov = { fecha: string; tipo: string; monto: number; cuenta: string; cuenta_origen: string | null; categoria: string; nota: string | null };

export default function PruebaExcel() {
  const [msg, setMsg] = useState<{ t: string; tono: 'normal' | 'bien' | 'mal' } | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const filasDeMuestra = () => [
    { fecha: '2026-12-01', tipo: 'ingreso', monto: 1019916.64, cuenta: 'Bancolombia', categoria: 'Salario', nota: 'Ejemplo' },
    { fecha: '2026-12-02', tipo: 'gasto', monto: 30000, cuenta: 'Efectivo', categoria: 'Comida', nota: '' },
    { fecha: '2026-12-03', tipo: 'gasto', monto: 8500, cuenta: 'Nequi', categoria: 'Suscripciones', nota: 'Netflix' },
  ];

  const generar = async () => {
    setOcupado(true); setMsg(null);
    try {
      let filas: Record<string, unknown>[] = filasDeMuestra();
      let origen = 'datos de ejemplo';
      // Si entraste en la prueba de Supabase, usa tus últimos movimientos reales (solo lectura)
      const c = await leerConexion();
      if (c) {
        const sb = cliente(c);
        const { data: ses } = await sb.auth.getSession();
        if (ses.session) {
          const [{ data: ctas }, { data: movs, error }] = await Promise.all([
            sb.from('cuentas').select('id,nombre'),
            sb.from('movimientos').select('fecha,tipo,monto,cuenta,cuenta_origen,categoria,nota').order('fecha', { ascending: false }).limit(300),
          ]);
          if (!error && movs?.length) {
            const nom = new Map((ctas ?? []).map((x: { id: string; nombre: string }) => [x.id, x.nombre]));
            filas = (movs as Mov[]).map((m) => ({
              fecha: m.fecha, tipo: m.tipo, monto: Number(m.monto) || 0, cuenta: nom.get(m.cuenta) ?? m.cuenta,
              desde: m.cuenta_origen ? nom.get(m.cuenta_origen) ?? m.cuenta_origen : '', categoria: m.categoria, nota: m.nota ?? '',
            }));
            origen = `tus últimos ${movs.length} movimientos`;
          }
        }
      }
      const t0 = Date.now();
      const bytes = await crearExcel({
        app: 'COLBily', filtro: 'prueba desde la app', hoy: new Date().toISOString().slice(0, 10),
        generado: new Date().toLocaleString('es-CO'), color: '#29C795', cuentas: [], filas, plata: [],
      });
      const archivo = new File(Paths.cache, `COLBily-prueba-${Date.now()}.xlsx`);
      // write() es asíncrono: hay que esperarlo antes de compartir (en iPhone se notaba; en Android tuvo suerte)
      await archivo.write(bytes);
      setMsg({ t: `✓ Excel con ${origen}: ${(bytes.length / 1024).toFixed(0)} KB en ${Date.now() - t0} ms.`, tono: 'bien' });
      await Sharing.shareAsync(archivo.uri, {
        mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        UTI: 'org.openxmlformats.spreadsheetml.sheet',
        dialogTitle: 'Guardar o enviar el Excel',
      });
    } catch (e) {
      setMsg({ t: 'No se pudo: ' + String((e as Error).message ?? e), tono: 'mal' });
    } finally { setOcupado(false); }
  };

  return (
    <Pantalla titulo="Prueba: Excel">
      <Caja>
        <Titulo>Exportar Excel</Titulo>
        <Nota>Usa el mismo generador de la web. Si ya entraste en la prueba de Supabase, lleva tus movimientos reales; si no, datos de ejemplo.</Nota>
        <Boton texto="Crear y compartir Excel" onPress={generar} ocupado={ocupado} />
        {msg && <Nota tono={msg.tono}>{msg.t}</Nota>}
      </Caja>
      <Nota>Prueba: «Guardar en Archivos» y ábrelo con Excel o Numbers. Debe tener las mismas hojas y gráficas que el de la web.</Nota>
    </Pantalla>
  );
}
