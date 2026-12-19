import { useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { objetivo } from '@/estado/objetivos';
import { useApp } from '@/estado/app';
import { icoCta } from '@/core/admin';
import { plataAct, tarjAct } from '@/core/cuentas';
import { money } from '@/core/pesos';
import { ordenarCuentas, restaurarCuenta } from '@/data/admin';
import type { Cuenta } from '@/data/tipos';
import { Boton, Pagina, Tarjeta, Texto, hexA } from '@/ui/base';
import { Seccion } from '@/ui/movs';

/**
 * Cuentas y tarjetas (la página "ctas" de la web): crear, renombrar, ordenar y mandar a la papelera.
 * Renombrar cambia el nombre en todos los movimientos; la papelera no toca ninguno.
 */
export default function Cuentas() {
  const { sb, datos: d, recargar } = useApp();
  const [orden, setOrden] = useState<Record<string, string[]>>({});   // el orden nuevo mientras llega la base
  const [ocupado, setOcupado] = useState<string | null>(null);
  if (!d) return <Pagina conEncabezado><Texto tono="suave">Cargando…</Texto></Pagina>;
  const ordenar = (l: Cuenta[], clave: string) => {
    const o = orden[clave];
    return o ? o.map((id) => l.find((k) => k.id === id)!).filter(Boolean) : l;
  };
  const pl = ordenar(plataAct(d), 'pl'), tcs = ordenar(tarjAct(d), 'tc'), P = d.cuentas.filter((k) => k.borrada);
  const mover = async (l: Cuenta[], clave: string, i: number, k: number) => {
    const ids = l.map((x) => x.id), j = i + k;
    if (j < 0 || j >= ids.length || !sb) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    Haptics.selectionAsync();
    setOrden((o) => ({ ...o, [clave]: ids }));
    try { await ordenarCuentas(sb, ids); } catch (e) { Alert.alert('No se pudo', (e as Error).message); }
    await recargar();
    setOrden((o) => { const n = { ...o }; delete n[clave]; return n; });
  };
  const lista = (l: Cuenta[], clave: string, vacio: string) => (
    <Tarjeta estilo={{ paddingVertical: 4 }}>
      {l.length ? l.map((k, i) => <FilaCuenta key={k.id} k={k} primera={i === 0} arriba={i > 0} abajo={i < l.length - 1}
        onMover={(n) => mover(l, clave, i, n)} onEditar={() => router.push({ pathname: '/cuenta/[id]', params: { id: k.id } })} />)
        : <Texto tono="suave" estilo={{ paddingVertical: 12 }}>{vacio}</Texto>}
    </Tarjeta>
  );
  return (
    <Pagina conEncabezado>
      <Texto tono="suave">Crea, renombra, ordena y manda a la papelera</Texto>
      <Seccion titulo="Cuentas y billeteras" />
      {lista(pl, 'pl', 'No hay cuentas')}
      <View ref={objetivo('cta-nueva')} collapsable={false}><Boton tipo="tonal" texto="+ Nueva cuenta o billetera" onPress={() => router.push({ pathname: '/cuenta/[id]', params: { id: 'nueva', tipo: 'virtual' } })} /></View>
      <Seccion titulo="Tarjetas de crédito" />
      {lista(tcs, 'tc', 'No hay tarjetas')}
      <View ref={objetivo('tc-nueva')} collapsable={false}><Boton tipo="tonal" texto="+ Nueva tarjeta" onPress={() => router.push({ pathname: '/cuenta/[id]', params: { id: 'nueva', tipo: 'tarjeta' } })} /></View>
      <Seccion titulo="🗑 Papelera" cuenta={P.length ? String(P.length) : undefined} />
      <Tarjeta estilo={{ paddingVertical: 4 }}>
        {P.length ? P.map((k, i) => (
          <View key={k.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderTopWidth: i ? 0.5 : 0, borderColor: 'rgba(127,127,127,.25)' }}>
            <View style={{ width: 10, height: 34, borderRadius: 5, backgroundColor: k.color, opacity: 0.5 }} />
            <View style={{ flex: 1 }}>
              <Texto peso="600">{icoCta(k)} {k.nombre}</Texto>
              <Texto tono="suave" tam={12}>{k.tipo === 'tarjeta' ? 'tarjeta' : k.tipo === 'efectivo' ? 'en efectivo' : 'virtual'}{k.tipo === 'tarjeta' ? '' : ` · quedó con ${money(k.saldo)}`}</Texto>
            </View>
            <Boton tipo="tonal" texto="↺ Recuperar" estilo={{ minHeight: 38 }} ocupado={ocupado === k.id} onPress={async () => {
              if (!sb) return; setOcupado(k.id);
              try { await restaurarCuenta(sb, k.id); await recargar(); } catch (e) { Alert.alert('No se pudo', (e as Error).message); }
              finally { setOcupado(null); }
            }} />
          </View>
        )) : <Texto tono="suave" estilo={{ paddingVertical: 12 }}>Vacía</Texto>}
      </Tarjeta>
      <Texto tono="suave" tam={12}>Lo que está en la papelera no se puede usar ni sale en los saldos, pero sus movimientos siguen ahí con su nombre (y se pueden buscar). Recupérala cuando quieras.</Texto>
    </Pagina>
  );
}

function FilaCuenta({ k, primera, arriba, abajo, onMover, onEditar }: {
  k: Cuenta; primera: boolean; arriba: boolean; abajo: boolean; onMover: (n: 1 | -1) => void; onEditar: () => void;
}) {
  const { tema: t } = useApp();
  const sub = k.tipo === 'tarjeta' ? `corta el ${k.dia_corte} · total a pagar ${money(k.total_pagar)}` : `${k.tipo === 'efectivo' ? 'en efectivo' : 'virtual'} · ${money(k.saldo)}`;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderTopWidth: primera ? 0 : 0.5, borderColor: t.linea }}>
      <View style={{ width: 10, height: 34, borderRadius: 5, backgroundColor: k.color }} />
      <View style={{ flex: 1 }}>
        <Texto peso="600" lineas={1}>{icoCta(k)} {k.nombre}</Texto>
        <Texto tono="suave" tam={12} lineas={1}>{sub}</Texto>
      </View>
      <Chico txt="↑" on={arriba} onPress={() => onMover(-1)} label="Subir" />
      <Chico txt="↓" on={abajo} onPress={() => onMover(1)} label="Bajar" />
      <Chico txt="✎" on onPress={onEditar} label="Editar" acento />
    </View>
  );
}
function Chico({ txt, on, onPress, label, acento }: { txt: string; on: boolean; onPress: () => void; label: string; acento?: boolean }) {
  const { tema: t } = useApp();
  return (
    <Pressable onPress={onPress} disabled={!on} accessibilityLabel={label} hitSlop={4} android_ripple={{ color: hexA(t.a1, 0.2), borderless: true }}
      style={({ pressed }) => ({ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center',
        backgroundColor: acento ? t.a1Suave : t.relleno2, opacity: !on ? 0.3 : pressed ? 0.6 : 1 })}>
      <Text style={{ color: acento ? t.acentoTexto : t.texto, fontSize: 16, fontWeight: '700' }}>{txt}</Text>
    </Pressable>
  );
}
