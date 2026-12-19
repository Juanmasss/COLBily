import { useEffect, useState } from 'react';
import { Linking, Text, View } from 'react-native';
import { router } from 'expo-router';
import { objetivo } from '@/estado/objetivos';
import { useApp, useTema } from '@/estado/app';
import { deudores, plataAct, tarjAct } from '@/core/cuentas';
import { cap, finMes, iniMes, MESES_N } from '@/core/fechas';
import { money, moneyK } from '@/core/pesos';
import { datosDe } from '@/data/datos';
import { encendidas } from '@/lib/notificaciones';
import { resumenCats } from '@/core/categorias';
import { Boton, Encabezado, Icono, Pagina, Tarjeta, Texto, hexA } from '@/ui/base';

/** lo que dice Datos en Más (pintarNavDatos de la web): lo que llevas gastado este mes */
function useResumenDatos() {
  const { sb, datos: d } = useApp();
  const [txt, setTxt] = useState('');
  const ver = String(d?.cargadoEn ?? '');
  useEffect(() => {
    if (!sb) return;
    const h = new Date(), y = h.getFullYear(), m = h.getMonth(), nm = MESES_N[m];
    datosDe(sb, `m${y}-${m}`, iniMes(y, m), finMes(y, m), ver).then((r) => {
      const g = Number(r.resumen.gastos), top = r.gasto_categorias[0];
      setTxt(g ? `${cap(nm)}: gastaste ${moneyK(g)}${top ? ` · más en ${top.categoria}` : ''}` : `Gráficas de ${nm} y en el tiempo`);
    }).catch(() => {});
  }, [sb, ver]);
  return txt || 'Gráficas del mes y en el tiempo';
}

/** "Activados en este teléfono" o "Apagados" (como nav-avisos de la web) */
function useAvisosTxt() {
  const { datos: d } = useApp();
  const [on, setOn] = useState<boolean | null>(null);
  const ver = d?.cargadoEn;
  useEffect(() => { encendidas().then(setOn); }, [ver]);
  return on == null ? 'Recordatorios y avisos al teléfono' : `${on ? 'Activados' : 'Apagados'} en este teléfono · recordatorios y avisos`;
}

/** Más: lo que ya está en la app y lo que todavía se hace en la web mientras migramos. */
export default function Mas() {
  const { datos: d, salir, conexion, tema: t } = useApp();
  const deben = d?.prestamos ? deudores(d) : [];
  const tot = deben.reduce((a, x) => a + x.saldo, 0);
  const resumen = useResumenDatos();
  const avisosTxt = useAvisosTxt();
  return (
    <Pagina>
      <Encabezado titulo="Más" sub="Datos, cobros, préstamos, categorías, ayuda y cuadrar" />
      <View ref={objetivo('mas-datos')} collapsable={false}>
      <Item ico="chart.pie.fill" md="pie_chart" color="#8B5CF6" titulo="Datos" sub={resumen} onPress={() => router.push('/datos')} />
      </View>
      <Item ico="paintpalette.fill" md="palette" color="#EC4899" titulo="Ajustes" sub={`Colores: ${t.nombre} · monedas · Excel`} onPress={() => router.push('/ajustes')} />
      <Item ico="creditcard.fill" md="credit_card" color="#22D3EE" titulo="Cuentas y tarjetas"
        sub={d ? `${plataAct(d).length} cuenta${plataAct(d).length === 1 ? '' : 's'} · ${tarjAct(d).length} tarjeta${tarjAct(d).length === 1 ? '' : 's'}${d.cuentas.some((k) => k.borrada) ? ` · ${d.cuentas.filter((k) => k.borrada).length} en la papelera` : ''}` : 'Crear, renombrar y papelera'}
        onPress={() => router.push('/cuentas')} />
      <View ref={objetivo('mas-cobros')} collapsable={false}>
      <Item ico="dollarsign.circle.fill" md="payments" color="#34D399" titulo="Cobros" sub="Lo que te pagan y lo que pagas cada mes" onPress={() => router.push('/cobros')} />
      </View>
      <Item ico="person.2.fill" md="handshake" color="#F472B6" titulo="Préstamos" onPress={() => router.push('/prestamos')}
        sub={!d?.prestamos ? 'Tu base necesita ponerse al día' : tot > 0 ? `Te deben ${money(tot)} · ${deben.length} ${deben.length === 1 ? 'persona' : 'personas'}` : 'Nadie te debe · prestar y cobrar'} />
      <Item ico="bell.fill" md="notifications" color="#FB923C" titulo="Avisos" sub={avisosTxt} onPress={() => router.push('/avisos')} />
      <View ref={objetivo('mas-cats')} collapsable={false}>
      <Item ico="tag.fill" md="sell" color="#FBBF24" titulo="Categorías" sub={d ? resumenCats(d.categorias) : 'Crear, editar y borrar'} onPress={() => router.push('/categorias')} />
      </View>
      <Item ico="book.fill" md="menu_book" color="#3B9EFF" titulo="Cómo funciona la app" sub="Todo explicado paso a paso, con buscador" onPress={() => router.push('/ayuda')} />
      <View ref={objetivo('mas-cuadrar')} collapsable={false}>
      <Item ico="scalemass.fill" md="balance" color="#A3E635" titulo="Cuadrar saldos" sub="Cuando lo que dice el banco o lo que tienes en la mano no da" onPress={() => router.push('/cuadrar')} />
      </View>
      <Texto tono="suave2" tam={13} peso="700" estilo={{ marginTop: 8 }}>PRUEBAS DE LA FASE 1</Texto>
      <Item ico="hammer.fill" md="build" color="#60A5FA" titulo="Pruebas" sub="Vibración, Face ID, notificación, Excel y gráfica" onPress={() => router.push('/pruebas/bienvenida')} />
      <View style={{ height: 8 }} />
      <Boton tipo="tonal" texto="Abrir colbily.com" onPress={() => Linking.openURL('https://colbily.com')} />
      <Boton tipo="peligro" texto="Cerrar sesión" onPress={salir} />
      <Text style={{ color: t.tenue, fontSize: 12, textAlign: 'center' }}>Conectado a {conexion?.url.replace('https://', '')}{d?.version ? ` · base COLBily ${d.version}` : ''}</Text>
    </Pagina>
  );
}

function Item({ ico, md, color, titulo, sub, onPress }: { ico: Parameters<typeof Icono>[0]['ios']; md: Parameters<typeof Icono>[0]['android']; color: string; titulo: string; sub: string; onPress?: () => void }) {
  const t = useTema();
  return (
    <Tarjeta onPress={onPress}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, opacity: onPress ? 1 : 0.55 }}>
        <View style={{ width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: hexA(color, 0.16) }}>
          <Icono ios={ico} android={md} tam={20} color={color} />
        </View>
        <View style={{ flex: 1 }}>
          <Texto peso="700" tam={16}>{titulo}</Texto>
          <Texto tono="suave" tam={13} lineas={2}>{sub}</Texto>
        </View>
        {onPress ? <Icono ios="chevron.right" android="chevron_right" tam={16} color={t.tenue} /> : null}
      </View>
    </Tarjeta>
  );
}
