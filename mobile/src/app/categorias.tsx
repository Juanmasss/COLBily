import { useCallback, useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { SegmentedControl } from '@expo/ui/community/segmented-control';
import { objetivo } from '@/estado/objetivos';
import { useApp } from '@/estado/app';
import { listaTipo, mover, PROTEGIDAS, usosTxt, type CatUso } from '@/core/categorias';
import { cargarCatsUso, ordenarCats, restaurarCat } from '@/data/categorias';
import { Boton, IOS, Mensaje, Pagina, Tarjeta, Texto } from '@/ui/base';
import { Seccion } from '@/ui/movs';

/**
 * Categorías (page-cats de la web): las de gasto o de ingreso, subir y bajar, editar, nueva, y la papelera.
 * Lo que va a la papelera deja de salir para anotar, pero sus movimientos siguen con esa categoría.
 */

export default function Categorias() {
  const { sb, datos: d, recargar, tema: t } = useApp();
  const [tipo, setTipo] = useState<'gasto' | 'ingreso'>('gasto');
  const [L, setL] = useState<CatUso[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState('');
  const cargar = useCallback(async () => {
    if (!sb || !d) return;
    try { setL(await cargarCatsUso(sb, new Set(d.categorias.filter((c) => c.borrada_en).map((c) => c.id)))); setError(null); }
    catch (e) { setError((e as Error).message); }
  }, [sb, d]);
  useFocusEffect(useCallback(() => { cargar(); }, [cargar]));
  const verTipo = setTipo;

  const subirBajar = async (id: string, paso: number) => {
    if (!sb || !L) return;
    const ids = mover(L, tipo, id, paso); if (!ids) return;
    Haptics.selectionAsync();
    setL(L.map((c) => (ids.includes(c.id) ? { ...c, orden: ids.indexOf(c.id) + 1 } : c)).sort((a, b) => a.tipo.localeCompare(b.tipo) || a.orden - b.orden));
    try { await ordenarCats(sb, ids); await recargar(); } catch { Alert.alert('No se pudo guardar el orden'); cargar(); }
  };
  const recuperar = async (c: CatUso) => {
    if (!sb) return;
    setOcupado(c.id);
    try { await restaurarCat(sb, c.id); verTipo(c.tipo); await recargar(); await cargar(); }
    catch (e) { Alert.alert('No se pudo recuperar', (e as Error).message); } finally { setOcupado(''); }
  };
  const T = L ? listaTipo(L, tipo) : [], P = (L ?? []).filter((c) => c.borrada);

  return (
    <Pagina conEncabezado onRefrescar={cargar}>
      <Texto tono="suave">Crea, edita, ordena y borra</Texto>
      <SegmentedControl values={['Gastos', 'Ingresos']} selectedIndex={tipo === 'gasto' ? 0 : 1}
        onChange={(e) => { Haptics.selectionAsync(); verTipo(e.nativeEvent.selectedSegmentIndex ? 'ingreso' : 'gasto'); }}
        tintColor={IOS ? undefined : t.a1Suave} appearance={t.claro ? 'light' : 'dark'} style={{ height: IOS ? 32 : 44 }} />
      {error && <Mensaje tono="mal" texto={error} />}
      <Tarjeta estilo={{ paddingVertical: 2 }}>
        {!L ? <Texto tono="suave" estilo={{ paddingVertical: 12 }}>Cargando…</Texto> : T.length ? T.map((c, i) => (
          <View key={c.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderTopWidth: i ? 0.5 : 0, borderColor: t.linea }}>
            <Text style={{ fontSize: 22, width: 30, textAlign: 'center' }}>{c.icono}</Text>
            <View style={{ flex: 1 }}>
              <Text style={{ color: t.texto, fontSize: 15, fontWeight: '600' }} numberOfLines={1}>{c.nombre}{PROTEGIDAS.includes(c.nombre) ? ' 🔒' : ''}</Text>
              <Text style={{ color: t.suave, fontSize: 12 }}>{usosTxt(c.usos)}</Text>
            </View>
            <Mini txt="↑" on={i > 0} onPress={() => subirBajar(c.id, -1)} label="Subir" />
            <Mini txt="↓" on={i < T.length - 1} onPress={() => subirBajar(c.id, 1)} label="Bajar" />
            <Mini txt="✎" on onPress={() => router.push({ pathname: '/categoria/[id]', params: { id: c.id } })} label="Editar" acento />
          </View>
        )) : <Texto tono="suave" estilo={{ paddingVertical: 12 }}>No hay categorías</Texto>}
      </Tarjeta>
      <View ref={objetivo('cat-nueva')} collapsable={false}><Boton texto="+ Nueva categoría" onPress={() => router.push({ pathname: '/categoria/[id]', params: { id: 'nueva', tipo } })} /></View>
      <Seccion titulo="🗑 Papelera" cuenta={P.length ? String(P.length) : undefined} />
      <Tarjeta estilo={{ paddingVertical: 2 }}>
        {P.length ? P.map((c, i) => (
          <View key={c.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderTopWidth: i ? 0.5 : 0, borderColor: t.linea }}>
            <Text style={{ fontSize: 22, width: 30, textAlign: 'center', opacity: 0.7 }}>{c.icono}</Text>
            <View style={{ flex: 1 }}>
              <Text style={{ color: t.texto, fontSize: 15 }} numberOfLines={1}>{c.nombre}</Text>
              <Text style={{ color: t.suave, fontSize: 12 }}>{c.tipo === 'gasto' ? 'gasto' : 'ingreso'} · {usosTxt(c.usos)}</Text>
            </View>
            <Boton tipo="tonal" texto="↺ Recuperar" ocupado={ocupado === c.id} onPress={() => recuperar(c)} />
          </View>
        )) : <Texto tono="suave" estilo={{ paddingVertical: 12 }}>Vacía</Texto>}
      </Tarjeta>
      <Texto tono="suave" tam={12}>Lo que mandes a la papelera deja de salir para anotar, pero sus movimientos siguen con esa categoría (y la puedes buscar en Movimientos). Recupérala cuando quieras.</Texto>
      <Tarjeta estilo={{ backgroundColor: t.relleno }}>
        <Texto tam={13}>Si le cambias el nombre a una categoría que usas en el <Text style={{ fontWeight: '700' }}>atajo del iPhone</Text>, cámbiala también en la lista del atajo (paso 2.4), letra por letra. Los movimientos viejos se actualizan solos.</Texto>
      </Tarjeta>
    </Pagina>
  );
}

function Mini({ txt, on, onPress, label, acento }: { txt: string; on: boolean; onPress: () => void; label: string; acento?: boolean }) {
  const { tema: t } = useApp();
  return (
    <Pressable disabled={!on} onPress={onPress} accessibilityLabel={label} hitSlop={4}
      style={({ pressed }) => ({ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: acento ? t.a1Suave : t.relleno, opacity: !on ? 0.3 : pressed ? 0.6 : 1 })}>
      <Text style={{ color: acento ? t.acentoTexto : t.texto, fontSize: 16, fontWeight: '700' }}>{txt}</Text>
    </Pressable>
  );
}
