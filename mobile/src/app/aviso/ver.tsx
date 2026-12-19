import { useEffect, useState } from 'react';
import { Linking, Pressable, Text, View } from 'react-native';
import { router, Stack, useLocalSearchParams, type Href } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { useApp } from '@/estado/app';
import { cuandoFue, IR_DE, lineasNota, type Aviso, type Envio } from '@/core/avisos';
import { cargarAvisos, marcarListo, traerEnvio } from '@/data/avisos';
import { quitarDe } from '@/lib/notificaciones';
import { Boton, Mensaje, Pagina, Tarjeta, Texto } from '@/ui/base';

/**
 * Lo que sale al tocar una notificación (verAviso de la web): la nota con botones para copiar,
 * ✓ Listo (deja de repetirse, también en la web) y el atajo a donde toca ir.
 * Llega con ?envio= (uno de la base) o con ?aviso=&clave= (una notificación del teléfono).
 */
export default function VerAviso() {
  const q = useLocalSearchParams<{ envio?: string; aviso?: string; clave?: string; titulo?: string; cuerpo?: string }>();
  const { sb, recargar, tema: t } = useApp();
  const [e, setE] = useState<(Envio & { clave: string }) | null>(null);
  const [a, setA] = useState<Aviso | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [copiado, setCopiado] = useState<number | null>(null);
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    if (!sb) return;
    (async () => {
      const { avisos, envios } = await cargarAvisos(sb);
      let x: Envio | null = null;
      if (q.envio) x = envios.find((y) => y.id === q.envio) ?? await traerEnvio(sb, q.envio);
      else if (q.aviso && q.clave) x = envios.find((y) => y.aviso_id === q.aviso && y.clave === q.clave)
        ?? { id: '', aviso_id: q.aviso, clave: q.clave, titulo: q.titulo ?? 'Recordatorio', cuerpo: q.cuerpo ?? null, ultimo: new Date().toISOString(), veces: 1, listo_en: null };
      if (!x) { setMsg('Ese aviso ya no existe'); return; }
      setE({ ...x, clave: x.clave ?? q.clave ?? '' });
      setA(avisos.find((y) => y.id === x!.aviso_id) ?? null);
    })().catch((er) => setMsg((er as Error).message));
  }, [sb, q.envio, q.aviso, q.clave, q.titulo, q.cuerpo]);

  if (!e) return <Pagina conEncabezado>{msg ? <Mensaje tono="mal" texto={msg} /> : <Texto tono="suave">Cargando…</Texto>}</Pagina>;
  const rec = a?.tipo === 'recordatorio', L = rec ? lineasNota(a?.nota) : [], ir = a ? IR_DE[a.tipo] : undefined;
  const listo = async () => {
    if (!sb) return;
    setOcupado(true);
    try {
      const ts = await marcarListo(sb, { id: e.id || undefined, aviso_id: e.aviso_id, clave: e.clave, titulo: e.titulo, cuerpo: e.cuerpo });
      await quitarDe(e.aviso_id, e.clave);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setE({ ...e, listo_en: ts });
      recargar();
      router.back();
    } catch (er) { setMsg((er as Error).message); } finally { setOcupado(false); }
  };
  const copiar = async (i: number, txt: string) => { await Clipboard.setStringAsync(txt); Haptics.selectionAsync(); setCopiado(i); setTimeout(() => setCopiado(null), 1600); };

  return (
    <Pagina conEncabezado>
      <Stack.Screen options={{ title: rec ? 'Recordatorio' : 'Aviso' }} />
      <Texto peso="700" tam={19}>{e.titulo}</Texto>
      <Texto tono="suave" tam={13}>{cuandoFue(e.ultimo)}{(e.veces ?? 1) > 1 ? ` · te lo recordé ${e.veces} veces` : ''}{e.listo_en ? ' · ✓ ya está listo' : ''}</Texto>
      {!rec && !!e.cuerpo && <Tarjeta><Texto tam={15}>{e.cuerpo}</Texto></Tarjeta>}
      {rec && (
        <Tarjeta estilo={{ paddingVertical: 4 }}>
          {L.length ? L.map((l, i) => (
            <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderTopWidth: i ? 0.5 : 0, borderColor: t.linea }}>
              {l.url
                ? <Pressable style={{ flex: 1 }} onPress={() => Linking.openURL(l.texto)}><Text style={{ color: t.acentoTexto, fontSize: 14, textDecorationLine: 'underline' }} numberOfLines={2}>{l.texto}</Text></Pressable>
                : <Text style={{ flex: 1, color: t.texto, fontSize: 14 }} selectable>{l.texto}</Text>}
              <Pressable hitSlop={8} onPress={() => copiar(i, l.copiar)}><Text style={{ color: t.acentoTexto, fontSize: 13, fontWeight: '700' }}>{copiado === i ? '✓ Copiado' : 'Copiar'}</Text></Pressable>
            </View>
          )) : <Texto tono="suave" tam={13} estilo={{ paddingVertical: 10 }}>Este recordatorio no tiene nota.</Texto>}
        </Tarjeta>
      )}
      {msg && <Mensaje tono="mal" texto={msg} />}
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Boton tipo="tonal" texto="Cerrar" estilo={{ flex: 1 }} onPress={() => router.back()} />
        {!e.listo_en && <Boton texto={a?.repetir_min ? '✓ Listo, no recordar más' : '✓ Listo'} estilo={{ flex: 1.4 }} ocupado={ocupado} onPress={listo} />}
      </View>
      {ir && <Boton tipo="tonal" texto={ir[0]} onPress={() => { router.back(); router.navigate(ir[1] as Href); }} />}
    </Pagina>
  );
}
