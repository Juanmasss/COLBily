import { useState } from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { objetivo } from '@/estado/objetivos';
import { useApp } from '@/estado/app';
import { deudores, guardaMon, plataAct, sumaB, tarjAct } from '@/core/cuentas';
import { fcorte, fechaLarga, MESES_N, saludo } from '@/core/fechas';
import { money } from '@/core/pesos';
import { entraPlata, nombreMov, type Mov } from '@/core/movs';
import type { Cuenta, Datos } from '@/data/tipos';
import { Boton, Icono, Mensaje, Pagina, Tarjeta, Texto, hexA } from '@/ui/base';

/**
 * Cartera: lo mismo que la web. Arriba, grande, el total (la suma de las cuentas; la tarjeta no,
 * eso es lo que debes). Luego quién te debe, los recordatorios, cada cuenta y cada tarjeta.
 */
export default function Cartera() {
  const { datos: d, error, cargando, recargar, tema: t } = useApp();
  const ap = d?.apariencia;
  const biz = ap?.edicion === 'business';
  const nombreApp = biz ? ap?.app_nombre || 'COLBily' : 'COLBily';
  const logo = biz && ap?.logo ? { uri: ap.logo } : require('@/assets/images/logo.png');

  return (
    <Pagina onRefrescar={recargar} refrescando={cargando && !!d}>
      {/* el saludo, como en la web */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 4 }}>
        <Image source={logo} style={{ width: 52, height: 52, borderRadius: 14 }} />
        <View style={{ flex: 1 }}>
          <Texto tono="acento" tam={13} peso="700" estilo={{ letterSpacing: 0.6, textTransform: 'uppercase' }}>{nombreApp}</Texto>
          <Text style={{ color: t.texto, fontSize: 22, fontWeight: '700' }} numberOfLines={1}>
            {saludo()}{ap?.usuario_nombre ? <Text>, <Text style={{ fontWeight: '800' }}>{ap.usuario_nombre}</Text></Text> : null}
          </Text>
          <Texto tono="suave" tam={14}>{fechaLarga()}</Texto>
        </View>
        <Pressable onPress={() => router.push('/ajustes')} hitSlop={12} accessibilityLabel="Ajustes"
          style={{ width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: t.relleno2 }}>
          <Icono ios="gearshape.fill" android="settings" tam={21} color={t.suave2} />
        </Pressable>
      </View>

      {error && <Mensaje tono="mal" texto={error} />}
      {!d && !error && <Cargando />}
      {d && <Contenido d={d} />}
    </Pagina>
  );
}

function Cargando() {
  const t = useApp().tema;
  return (
    <>
      {[120, 80, 80].map((h, i) => (
        <View key={i} style={{ height: h, borderRadius: 22, backgroundColor: t.relleno2 }} />
      ))}
    </>
  );
}

function Contenido({ d }: { d: Datos }) {
  const t = useApp().tema;
  const pl = plataAct(d), tcs = tarjAct(d);
  const total = pl.reduce((a, k) => a + k.saldo, 0);
  const mon = pl.reduce((a, k) => a + (k.tipo === 'efectivo' && guardaMon(d, k.id) ? sumaB(d.monederos[k.id]) : 0), 0);
  const det = `${pl.length === 1 ? '1 cuenta' : `${pl.length} cuentas`}${tcs.length ? ' · sin lo que debes en la tarjeta' : ''}${mon ? ` · ${money(mon)} en monedas` : ''}`;
  const deben = d.prestamos ? deudores(d) : [];
  const totDeben = deben.reduce((a, x) => a + x.saldo, 0);

  return (
    <>
      {pl.length > 0 && (
        <Tarjeta estilo={{ paddingVertical: 20 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: t.c2 }} />
            <Texto tono="suave2" tam={14} peso="600">Total</Texto>
            <View style={{ flex: 1 }} />
            <BotonCentavos />
          </View>
          <Text adjustsFontSizeToFit numberOfLines={1} style={{ color: t.texto, fontSize: 44, fontWeight: '800', marginTop: 4, fontVariant: ['tabular-nums'] }}>
            {money(total)}
          </Text>
          <Texto tono="suave" tam={14}>{det}</Texto>
        </Tarjeta>
      )}

      {totDeben > 0 && (
        <Tarjeta onPress={() => router.push('/prestamos')}>
          <Fila icono="🤝" color="#F472B6" etiqueta="Te deben" valor={money(totDeben)}
            det={deben.slice(0, 4).map((x) => `${x.nombre} ${money(x.saldo)}`).join(' · ') + (deben.length > 4 ? ' · …' : '')} />
        </Tarjeta>
      )}

      {d.recordatorios.map((r) => (
        <Tarjeta key={r.id} onPress={() => router.push({ pathname: '/aviso/ver', params: { envio: r.id } })}>
          <Fila icono="🔔" color="#FB923C" etiqueta="Recordatorio" valor={r.titulo} chico det="Toca para verlo y marcarlo listo" />
        </Tarjeta>
      ))}

      {/* las cuentas, de a dos; si quedan impares, la última ocupa la fila */}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        {pl.map((k, i) => <CuentaCard key={k.id} k={k} d={d} primera={i === 0} ancho={pl.length % 2 === 1 && i === pl.length - 1} />)}
      </View>

      {tcs.map((k) => <TarjetaCredito key={k.id} k={k} />)}
      <View ref={objetivo('cartera-cuentas')} collapsable={false} style={{ alignSelf: 'flex-end' }}>
        <Boton tipo="texto" texto="＋ Cuentas y tarjetas ›" estilo={{ minHeight: 36, paddingHorizontal: 4 }} onPress={() => router.push('/cuentas')} />
      </View>

      <Tarjeta onPress={() => router.navigate('/movimientos')}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: hexA('#3B9EFF', 0.16) }}>
            <Icono ios="list.bullet.rectangle.fill" android="receipt_long" tam={20} color="#3B9EFF" />
          </View>
          <View style={{ flex: 1 }}>
            <Texto peso="700" tam={16}>Movimientos</Texto>
            <Texto tono="suave" tam={13} lineas={2}>{resumenMes(d)}</Texto>
          </View>
          <Icono ios="chevron.right" android="chevron_right" tam={16} color={t.tenue} />
        </View>
      </Tarjeta>
    </>
  );
}

function resumenMes(d: Datos) {
  const nm = MESES_N[new Date().getMonth()];
  const m = d.mes;
  if (!m) return 'No se pudieron cargar';
  if (!m.total || !m.ultimo) return `Nada anotado en ${nm} todavía`;
  const u = m.ultimo as unknown as Mov;
  return `${m.total} en ${nm} · último: ${u.nota || nombreMov(d, u)} ${entraPlata(u) ? '+' : '−'}${money(Number(u.monto)).replace('-', '')}`;
}

function Fila({ icono, color, etiqueta, valor, det, chico }: { icono: string; color: string; etiqueta: string; valor: string; det?: string; chico?: boolean }) {
  const t = useApp().tema;
  return (
    <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
      <View style={{ width: 42, height: 42, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: hexA(color, 0.16) }}>
        <Text style={{ fontSize: 20 }}>{icono}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: color }} />
          <Texto tono="suave2" tam={13} peso="600">{etiqueta}</Texto>
        </View>
        <Text adjustsFontSizeToFit numberOfLines={chico ? 2 : 1} style={{ color: t.texto, fontSize: chico ? 16 : 24, fontWeight: chico ? '600' : '800', marginTop: 2 }}>{valor}</Text>
        {det ? <Texto tono="suave" tam={13} lineas={2}>{det}</Texto> : null}
      </View>
    </View>
  );
}

function CuentaCard({ k, d, ancho, primera }: { k: Cuenta; d: Datos; ancho: boolean; primera?: boolean }) {
  const t = useApp().tema;
  const nb = d.bolsillos.filter((b) => b.cuenta === k.id && !b.borrada).length;
  return (
    <View ref={primera ? objetivo('cartera-cuenta') : undefined} collapsable={false} style={{ width: ancho ? '100%' : '47.5%', flexGrow: 1 }}>
      <Tarjeta estilo={{ minHeight: 96 }} onPress={() => router.push({ pathname: '/billetera/[id]', params: { id: k.id } })}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: k.color || t.a1 }} />
          <Texto tono="suave2" tam={13} peso="600" lineas={1} estilo={{ flex: 1 }}>{k.nombre}</Texto>
          <Texto tono="tenue" tam={12}>{nb ? `${nb} 👛` : 'ver ›'}</Texto>
        </View>
        <Text adjustsFontSizeToFit numberOfLines={1} minimumFontScale={0.5}
          style={{ color: k.saldo < 0 ? t.baja : t.texto, fontSize: 24, fontWeight: '800', marginTop: 10, fontVariant: ['tabular-nums'] }}>
          {money(k.saldo)}
        </Text>
      </Tarjeta>
    </View>
  );
}

function Col({ titulo, valor, color, pie }: { titulo: string; valor: number; color: string; pie: string }) {
  return (
    <View style={{ flex: 1 }}>
      <Texto tono="suave" tam={12}>{titulo}</Texto>
      <Text adjustsFontSizeToFit numberOfLines={1} style={{ color, fontSize: 16, fontWeight: '800', marginTop: 2, fontVariant: ['tabular-nums'] }}>{money(valor)}</Text>
      <Texto tono="tenue" tam={11}>{pie}</Texto>
    </View>
  );
}

function TarjetaCredito({ k }: { k: Cuenta }) {
  const t = useApp().tema;
  return (
    <Tarjeta>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 12 }}>
        <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: k.color || t.a2 }} />
        <Texto tono="suave2" tam={13} peso="600" estilo={{ flex: 1 }}>{k.nombre}</Texto>
        <Texto tono="tenue" tam={12}>corta el {k.dia_corte}</Texto>
      </View>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Col titulo="Corte anterior" valor={k.corte_anterior} color={t.baja} pie={k.corte_desde ? `cortó ${fcorte(k.corte_desde)}` : ''} />
        <Col titulo="Corte actual" valor={k.corte_actual} color={t.acentoTexto} pie={k.corte_hasta ? `corta ${fcorte(k.corte_hasta)}` : ''} />
        <Col titulo="Total a pagar" valor={k.total_pagar} color={t.aviso} pie="los dos cortes" />
      </View>
      {k.cuotas_futuras ? (
        <Texto tono="suave" tam={13} estilo={{ marginTop: 10 }}>
          Cuotas de cortes que vienen: <Text style={{ fontWeight: '700', color: t.texto }}>{money(k.cuotas_futuras)}</Text> · deuda total con la tarjeta:{' '}
          <Text style={{ fontWeight: '700', color: t.texto }}>{money(k.total_pagar + k.cuotas_futuras)}</Text>
        </Texto>
      ) : null}
    </Tarjeta>
  );
}

/** ",00": muestra u oculta los centavos en todos los montos (solo al mostrarlos; nada se redondea ni se guarda distinto).
 *  Cambia de cara al instante y el repintado de los montos va justo después (en Android el repintado
 *  durante el toque dejaba el efecto de presionado pegado). */
function BotonCentavos() {
  const { tema: t, sinCentavos, cambiarCentavos } = useApp();
  const [ya, setYa] = useState<boolean | null>(null);
  const oculto = ya ?? sinCentavos;
  return (
    <Pressable hitSlop={10}
      onPress={() => { Haptics.selectionAsync(); setYa(!oculto); setTimeout(cambiarCentavos, 60); }}
      accessibilityRole="switch" accessibilityState={{ checked: !oculto }}
      accessibilityLabel={oculto ? 'Mostrar los centavos' : 'Ocultar los centavos'}
      style={({ pressed }) => ({ minWidth: 50, height: 30, paddingHorizontal: 10, borderRadius: 15, alignItems: 'center', justifyContent: 'center',
        backgroundColor: oculto ? 'transparent' : t.a1Suave, borderWidth: 1, borderColor: oculto ? t.borde : t.a1Linea,
        opacity: pressed ? 0.55 : 1, transform: [{ scale: pressed ? 0.94 : 1 }] })}>
      <Text style={{ color: oculto ? t.tenue : t.acentoTexto, fontSize: 14, fontWeight: '700', fontVariant: ['tabular-nums'],
        textDecorationLine: oculto ? 'line-through' : 'none' }}>,00</Text>
    </Pressable>
  );
}
