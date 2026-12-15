import { useState } from 'react';
import { Alert, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { useApp } from '@/estado/app';
import { clavePer, filaPrestamo, persAct, porPersona, resumenPrestamos } from '@/core/prestamos';
import { money } from '@/core/pesos';
import { asegurarPersona, borrarPersona } from '@/data/prestamos';
import type { Datos, Prestamo } from '@/data/tipos';
import { Boton, Ficha, Mensaje, Pagina, Tarjeta, Texto } from '@/ui/base';
import { campo } from '@/ui/form';

/**
 * Préstamos (la página de la web): quién te debe y cuánto, por persona. Prestar, ＋ Abono, Pagó todo
 * y el detalle de cada préstamo. Borrar un préstamo, un pago o una persona no borra movimientos.
 */
export default function Prestamos() {
  const { sb, datos: d, recargar, tema: t } = useApp();
  const [ver, setVer] = useState<string | null>(null);
  const [verPag, setVerPag] = useState<Record<string, boolean>>({});
  const [verPer, setVerPer] = useState(false);
  const [nueva, setNueva] = useState('');
  const [msg, setMsg] = useState<{ t: string; bien: boolean } | null>(null);
  if (!d) return <Pagina conEncabezado><Texto tono="suave">Cargando…</Texto></Pagina>;
  if (!d.prestamos) return <Pagina conEncabezado><Mensaje tono="normal" texto="Tu base necesita ponerse al día (actualizar.sql) para usar los préstamos." /></Pagina>;
  const R = resumenPrestamos(d), G = porPersona(d, ver), P = persAct(d);
  const prestar = () => router.push({ pathname: '/prestamo/nuevo', params: { persona: ver ? R.personas.find((x) => clavePer(x.nombre) === ver)?.nombre ?? '' : '' } });
  const agregar = async () => {
    if (!sb) return;
    const n = nueva.trim();
    if (!n) return setMsg({ t: 'Escribe el nombre', bien: false });
    if (P.some((x) => clavePer(x.nombre) === clavePer(n))) return setMsg({ t: 'Ya está', bien: false });
    try { await asegurarPersona(sb, d, n); setNueva(''); setMsg({ t: `${n} agregada ✓`, bien: true }); await recargar(); }
    catch (e) { setMsg({ t: 'No se pudo: ' + (e as Error).message, bien: false }); }
  };
  return (
    <Pagina conEncabezado onRefrescar={recargar}>
      <Texto tono="suave">A quién le prestaste y quién te debe</Texto>
      <Tarjeta estilo={{ gap: 6 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: '#F472B6' }} />
          <Texto tono="suave2" tam={13} peso="600">Te deben</Texto>
        </View>
        <Text adjustsFontSizeToFit numberOfLines={1} style={{ color: R.total > 0 ? t.texto : t.tenue, fontSize: 34, fontWeight: '800', fontVariant: ['tabular-nums'] }}>{money(R.total)}</Text>
        <Texto tono="suave" tam={13}>{R.det}</Texto>
        {R.personas.length > 0 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingTop: 4 }}>
            <Ficha texto="Todos" on={!ver} onPress={() => setVer(null)} />
            {R.personas.map((x) => <Ficha key={x.nombre} texto={`${x.nombre} · ${money(x.saldo)}`} on={ver === clavePer(x.nombre)} onPress={() => setVer(clavePer(x.nombre))} />)}
          </ScrollView>
        )}
      </Tarjeta>
      <Boton texto="＋ Prestar plata" onPress={prestar} />

      {G.length ? G.map((x) => (
        <Tarjeta key={x.k} estilo={{ gap: 4 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 4 }}>
            <View style={{ width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: `rgba(${x.color},.2)` }}>
              <Text style={{ color: `rgb(${x.color})`, fontWeight: '800', fontSize: 16 }}>{x.nombre.slice(0, 1).toUpperCase()}</Text>
            </View>
            <Texto peso="700" tam={17} estilo={{ flex: 1 }}>{x.nombre}</Texto>
            <Text style={{ color: x.saldo > 0 ? t.baja : t.sube, fontWeight: '700' }}>{x.saldo > 0 ? money(x.saldo) : 'al día ✓'}</Text>
          </View>
          {x.deben.map((p) => <FilaPr key={p.id} d={d} p={p} />)}
          {x.pagados.length > 0 && (
            <>
              <Pressable onPress={() => setVerPag((v) => ({ ...v, [x.k]: !(v[x.k] ?? !x.deben.length) }))} style={{ paddingVertical: 8 }}>
                <Text style={{ color: t.suave, fontSize: 14, fontWeight: '600' }}>Pagados ({x.pagados.length}) {(verPag[x.k] ?? !x.deben.length) ? '▴' : '▾'}</Text>
              </Pressable>
              {(verPag[x.k] ?? !x.deben.length) && x.pagados.map((p) => <FilaPr key={p.id} d={d} p={p} />)}
            </>
          )}
        </Tarjeta>
      )) : <Texto tono="suave">Todavía no has anotado préstamos. Toca ＋ Prestar plata.</Texto>}

      <Tarjeta estilo={{ gap: 8 }}>
        <Pressable onPress={() => setVerPer((v) => !v)} style={{ flexDirection: 'row' }}>
          <Text style={{ flex: 1, color: t.texto, fontSize: 16, fontWeight: '600' }}>Personas ({P.length})</Text>
          <Text style={{ color: t.suave }}>{verPer ? '▴' : '▾'}</Text>
        </Pressable>
        {verPer && (
          <>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {P.length ? P.map((x) => (
                <Pressable key={x.id} onPress={() => Alert.alert(`¿Borrar a ${x.nombre} de la lista?`, 'Sus préstamos y sus movimientos se quedan como están.', [
                  { text: 'Cancelar', style: 'cancel' }, { text: 'Borrar', style: 'destructive', onPress: async () => {
                    if (!sb) return; try { await borrarPersona(sb, x.id); await recargar(); } catch (e) { Alert.alert('No se pudo', (e as Error).message); }
                  } }])}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: t.a1Suave, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 7 }}>
                  <Text style={{ color: t.acentoTexto, fontSize: 14 }}>{x.nombre}</Text><Text style={{ color: t.suave, fontSize: 13 }}>✕</Text>
                </Pressable>
              )) : <Texto tono="suave" tam={13}>Todavía no hay personas: se agregan solas al prestar.</Texto>}
            </View>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TextInput value={nueva} onChangeText={(v) => { setNueva(v); setMsg(null); }} placeholder="Nueva persona" placeholderTextColor={t.tenue} maxLength={40}
                onSubmitEditing={agregar} returnKeyType="done" selectionColor={t.a1} cursorColor={t.a1} style={campo(t)} />
              <Boton tipo="tonal" texto="Agregar" onPress={agregar} />
            </View>
            {msg && <Mensaje tono={msg.bien ? 'bien' : 'mal'} texto={msg.t} />}
          </>
        )}
      </Tarjeta>
    </Pagina>
  );
}

function FilaPr({ d, p }: { d: Datos; p: Prestamo }) {
  const { tema: t } = useApp();
  const f = filaPrestamo(d, p);
  return (
    <View style={{ paddingVertical: 10, borderTopWidth: 0.5, borderColor: t.linea, gap: 6, opacity: f.ok ? 0.7 : 1 }}>
      <Pressable onPress={() => router.push({ pathname: '/prestamo/[id]', params: { id: p.id } })} style={{ gap: 3 }}>
        <Text style={{ color: t.texto, fontSize: 16, fontWeight: '700' }}>{f.ok ? '✓ ' : ''}{money(f.total)}{f.ok ? '' : <Text style={{ fontWeight: '400', color: t.suave }}> · debe {money(f.saldo)}</Text>}</Text>
        <Text style={{ color: t.suave, fontSize: 12 }}>{f.info}{f.linea ? '\n' + f.linea : ''}{f.pagado ? '\n' + f.pagado : ''}</Text>
        {f.barra != null && <View style={{ height: 5, borderRadius: 3, backgroundColor: t.relleno2, overflow: 'hidden' }}><View style={{ width: `${f.barra}%`, height: 5, backgroundColor: t.sube }} /></View>}
      </Pressable>
      {!f.ok && (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Boton tipo="tonal" texto="＋ Abono" estilo={{ flex: 1, minHeight: 38 }} onPress={() => router.push({ pathname: '/prestamo/pago', params: { id: p.id, modo: 'abono' } })} />
          <Boton tipo="tonal" texto="Pagó todo" estilo={{ flex: 1, minHeight: 38 }} onPress={() => router.push({ pathname: '/prestamo/pago', params: { id: p.id, modo: 'pago' } })} />
        </View>
      )}
    </View>
  );
}
