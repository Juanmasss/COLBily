import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  ActivityIndicator, InputAccessoryView, Keyboard, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View,
  useWindowDimensions, type ScrollViewInstance, type StyleProp, type TextStyle, type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import { SymbolView, type AndroidSymbol } from 'expo-symbols';
import type { SFSymbol } from 'sf-symbols-typescript';
import * as Haptics from 'expo-haptics';
import { useIsFocused } from 'expo-router';
import { registrarPagina } from '@/estado/objetivos';
import { useReservaTuto } from '@/estado/tutorial';
import { useApp, useTema } from '@/estado/app';

/**
 * Piezas de interfaz de COLBily. Los colores salen de la paleta escogida.
 * - iPhone: Liquid Glass de Apple (vidrio nativo), SF Symbols, formas redondeadas de iOS.
 * - Android: superficies Material (tonos de la paleta, elevación suave), Material Symbols.
 */
export const IOS = Platform.OS === 'ios';
export const VIDRIO = IOS && isLiquidGlassAvailable();

/** El id de la barrita "Listo" sobre el teclado numérico del iPhone (ese teclado no trae cómo cerrarse). */
export const BARRA_LISTO = 'colbily-listo';

/**
 * Una pantalla con scroll. La franja de arriba (hora, batería) queda con el fondo de la app.
 * Con el teclado abierto, lo que estás escribiendo sube para que se vea:
 * - iPhone: lo hace el sistema (automaticallyAdjustKeyboardInsets) y el teclado numérico trae "Listo".
 * - Android: se deja espacio abajo del alto del teclado y se sube el campo hasta quedar a la vista.
 */
export function Pagina({ children, onRefrescar, refrescando = false, estilo, conEncabezado }: {
  children: ReactNode; onRefrescar?: () => void; refrescando?: boolean; estilo?: StyleProp<ViewStyle>;
  /** la pantalla tiene la barra de arriba nativa (detalle, editar): no se deja el espacio de la barra de estado */
  conEncabezado?: boolean;
}) {
  const t = useTema();
  const { sinCentavos } = useApp();
  /* ",00": solo la pantalla que se está viendo se repinta al momento; las otras, cuando se abren */
  const enfocada = useIsFocused();
  const [clave, setClave] = useState(sinCentavos);
  if (enfocada && clave !== sinCentavos) setClave(sinCentavos);
  const ins = useSafeAreaInsets();
  const { height: altoVentana } = useWindowDimensions();
  const ref = useRef<ScrollViewInstance>(null);
  const y = useRef(0);
  const [teclado, setTeclado] = useState(0);
  const reserva = useReservaTuto();
  /* el recorrido del tutorial puede correr esta página para mostrar lo que señala */
  useEffect(() => {
    if (!enfocada) return;
    return registrarPagina({
      mover: (dy) => ref.current?.scrollTo({ y: Math.max(0, y.current + dy), animated: true }),
      /* el nodo nativo de la página: para saber si lo que se señala está en ella o en otra pantalla de abajo */
      nodo: () => ref.current?.getNativeScrollRef?.() ?? ref.current,
    });
  }, [enfocada]);

  useEffect(() => {
    if (IOS) return;
    const mostrar = Keyboard.addListener('keyboardDidShow', (e) => {
      const alto = e.endCoordinates.height;
      setTeclado(alto);
      // el campo que tiene el foco: si quedó tapado, se sube hasta quedar encima del botón de bajar el teclado
      const campo = TextInput.State.currentlyFocusedInput?.();
      if (!campo) return;
      setTimeout(() => campo.measureInWindow((_x, cy, _w, ch) => {
        const tapa = cy + ch + 64 - (altoVentana - alto);
        if (tapa > 0) ref.current?.scrollTo({ y: y.current + tapa, animated: true });
      }), 60);
    });
    const ocultar = Keyboard.addListener('keyboardDidHide', () => setTeclado(0));
    return () => { mostrar.remove(); ocultar.remove(); };
  }, [altoVentana]);

  /* la barra "Listo" encima del teclado numérico del iPhone. OJO: el componente nativo de React Native
     se queda pintado arriba de la pantalla (una franja gris de 44 pt) si se le pone color o tamaño:
     por eso va dentro de una caja de tamaño cero que no se ve ni recibe toques, y el color va adentro.
     La barra de verdad la pone iOS encima del teclado, fuera de esta caja. */
  const barra = IOS ? (
    <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, width: 0, height: 0, overflow: 'hidden', opacity: 0 }}>
      <InputAccessoryView nativeID={BARRA_LISTO}>
        <View style={{ flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: 12, paddingVertical: 6, backgroundColor: t.claro ? '#D1D3D9' : '#2C2C2E' }}>
          <Pressable onPress={() => Keyboard.dismiss()} hitSlop={10} style={{ paddingHorizontal: 12, paddingVertical: 6 }}>
            <Text style={{ color: t.claro ? '#007AFF' : t.a1, fontSize: 17, fontWeight: '600' }}>Listo</Text>
          </Pressable>
        </View>
      </InputAccessoryView>
    </View>
  ) : null;
  /* en iPhone, con la barra de arriba nativa, la lista tiene que ser lo primero de la pantalla:
     así iOS la pone debajo de la barra (si va dentro de otra vista, el contenido queda tapado) */
  const raiz = conEncabezado && IOS;
  const lista = (
    <ScrollView
      ref={ref}
      style={{ flex: 1, backgroundColor: raiz ? t.fondo : undefined }}
      contentInsetAdjustmentBehavior="automatic"
      automaticallyAdjustKeyboardInsets
      onScroll={(e) => { y.current = e.nativeEvent.contentOffset.y; }}
      scrollEventThrottle={32}
      contentContainerStyle={[{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: (IOS ? 24 : 32) + (teclado ? teclado + 52 : 0), gap: 12 }, estilo]}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode={IOS ? 'interactive' : 'on-drag'}
      refreshControl={onRefrescar ? <RefreshControl refreshing={refrescando} onRefresh={onRefrescar} tintColor={t.a1} colors={[t.a1]} progressBackgroundColor={t.tarjeta} /> : undefined}
    >
      {/* al tocar ",00" la página se vuelve a pintar entera: todos los montos cambian a la vez */}
      <Fragment key={clave ? 'sin' : 'con'}>{children}</Fragment>
      {reserva > 0 && <View style={{ height: reserva }} />}
      {raiz && barra}
    </ScrollView>
  );
  if (raiz) return lista;
  return (
    <View style={{ flex: 1, backgroundColor: t.fondo, paddingTop: conEncabezado ? 0 : ins.top }}>
      {lista}
      {barra}
    </View>
  );
}

/** Título de una pestaña, como el de la web ("Anotar" y su explicación). */
export function Encabezado({ titulo, sub }: { titulo: string; sub?: string }) {
  const t = useTema();
  return (
    <View style={{ marginBottom: 4 }}>
      <Text style={{ color: t.texto, fontSize: IOS ? 34 : 30, fontWeight: IOS ? '800' : '700', letterSpacing: IOS ? 0.2 : 0 }}>{titulo}</Text>
      {sub ? <Text style={{ color: t.suave, fontSize: 15, marginTop: 2 }}>{sub}</Text> : null}
    </View>
  );
}

/** Tarjeta: vidrio de verdad en iPhone, superficie Material en Android. */
export function Tarjeta({ children, estilo, onPress, acento }: {
  children: ReactNode; estilo?: StyleProp<ViewStyle>; onPress?: () => void; acento?: string;
}) {
  const t = useTema();
  const borde = acento ? { borderLeftWidth: 0 } : null;
  const contenido = VIDRIO ? (
    <GlassView glassEffectStyle="regular" colorScheme={t.claro ? 'light' : 'dark'} tintColor={hexA(t.tarjeta, t.claro ? 0.55 : 0.45)}
      isInteractive={!!onPress} style={[s.tarjeta, { borderRadius: 26 }, borde, estilo]}>
      {children}
    </GlassView>
  ) : (
    <View style={[s.tarjeta, IOS
      ? { backgroundColor: t.tarjeta, borderRadius: 22, borderWidth: StyleSheet.hairlineWidth, borderColor: t.borde }
      : { backgroundColor: t.tarjeta, borderRadius: 20, elevation: 1, shadowColor: '#000' },
    borde, estilo]}>
      {children}
    </View>
  );
  if (!onPress) return contenido;
  return (
    <Pressable onPress={() => { Haptics.selectionAsync(); onPress(); }}
      android_ripple={{ color: hexA(t.a1, 0.18), borderless: false, foreground: true }}
      style={({ pressed }) => [{ borderRadius: IOS ? 26 : 20, overflow: IOS ? 'visible' : 'hidden' }, IOS && pressed && { transform: [{ scale: 0.98 }], opacity: 0.9 }]}>
      {contenido}
    </Pressable>
  );
}

/** Ícono nativo: SF Symbol en iPhone, Material Symbol en Android. */
export function Icono({ ios, android, tam = 22, color, estilo }: {
  ios: SFSymbol; android: AndroidSymbol; tam?: number; color?: string; estilo?: StyleProp<ViewStyle>;
}) {
  const t = useTema();
  return <SymbolView name={{ ios, android }} size={tam} tintColor={color ?? t.texto} style={estilo} />;
}

export function Texto({ children, estilo, tono = 'texto', tam = 15, peso, lineas }: {
  children: ReactNode; estilo?: StyleProp<TextStyle>; tono?: 'texto' | 'suave' | 'suave2' | 'tenue' | 'sube' | 'baja' | 'aviso' | 'acento';
  tam?: number; peso?: TextStyle['fontWeight']; lineas?: number;
}) {
  const t = useTema();
  const color = tono === 'acento' ? t.acentoTexto : t[tono];
  return <Text numberOfLines={lineas} style={[{ color, fontSize: tam, fontWeight: peso }, estilo]}>{children}</Text>;
}

/** Botón principal (relleno con el acento de la paleta) o secundario. */
export function Boton({ texto, onPress, tipo = 'lleno', ocupado = false, desactivado = false, estilo }: {
  texto: string; onPress: () => void; tipo?: 'lleno' | 'tonal' | 'texto' | 'peligro';
  ocupado?: boolean; desactivado?: boolean; estilo?: StyleProp<ViewStyle>;
}) {
  const t = useTema();
  const fondo = tipo === 'lleno' ? t.a1 : tipo === 'tonal' ? t.a1Suave : 'transparent';
  const color = tipo === 'lleno' ? t.sobreAcento : tipo === 'peligro' ? t.baja : t.acentoTexto;
  return (
    <Pressable
      disabled={ocupado || desactivado}
      onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); onPress(); }}
      android_ripple={{ color: hexA(t.texto, 0.12) }}
      style={({ pressed }) => [
        { backgroundColor: fondo, borderRadius: IOS ? 16 : 24, minHeight: tipo === 'texto' ? 40 : 52, paddingHorizontal: 18,
          alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
        (desactivado) && { opacity: 0.45 },
        IOS && pressed && { opacity: 0.75 },
        estilo,
      ]}>
      {ocupado ? <ActivityIndicator color={color} /> : <Text style={{ color, fontSize: 16, fontWeight: IOS ? '600' : '500', letterSpacing: IOS ? 0 : 0.1 }}>{texto}</Text>}
    </Pressable>
  );
}

/** Una ficha para escoger (categorías, cuentas…). */
export function Ficha({ texto, on, onPress }: { texto: string; on: boolean; onPress: () => void }) {
  const t = useTema();
  return (
    <Pressable onPress={() => { Haptics.selectionAsync(); onPress(); }}
      android_ripple={{ color: hexA(t.a1, 0.2) }}
      style={{
        paddingHorizontal: 14, paddingVertical: 9, borderRadius: IOS ? 18 : 10, overflow: 'hidden',
        backgroundColor: on ? (IOS ? t.a1 : t.a1Suave) : t.relleno2,
        borderWidth: IOS ? 0 : 1, borderColor: on ? t.a1 : t.borde,
      }}>
      <Text style={{ color: on ? (IOS ? t.sobreAcento : t.acentoTexto) : t.texto, fontSize: 15, fontWeight: on ? '600' : '400' }}>{!IOS && on ? '✓ ' : ''}{texto}</Text>
    </Pressable>
  );
}

export function Fichas({ children }: { children: ReactNode }) {
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{children}</View>;
}

/** Etiqueta de un campo (como los <label> de la web). */
export function Etiqueta({ children }: { children: ReactNode }) {
  const t = useTema();
  return <Text style={{ color: t.suave2, fontSize: 13, fontWeight: '600', marginBottom: 8, marginTop: 4, textTransform: IOS ? 'none' : 'none' }}>{children}</Text>;
}

export function Mensaje({ texto, tono }: { texto: string; tono: 'bien' | 'mal' | 'normal' }) {
  const t = useTema();
  const c = tono === 'bien' ? t.sube : tono === 'mal' ? t.baja : t.suave2;
  const f = tono === 'bien' ? t.subeSuave : tono === 'mal' ? t.bajaSuave : t.relleno;
  return <View style={{ backgroundColor: f, borderRadius: 14, padding: 12 }}><Text style={{ color: c, fontSize: 14, lineHeight: 20 }}>{texto}</Text></View>;
}

/** "#29C795" + 0.3 → "rgba(41,199,149,0.3)" */
export function hexA(h: string, a: number) {
  const x = h.replace('#', '');
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(x.substr(i, 2), 16));
  return `rgba(${r},${g},${b},${a})`;
}

const s = StyleSheet.create({
  tarjeta: { padding: 16, overflow: 'hidden' },
});
