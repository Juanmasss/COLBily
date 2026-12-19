import { useEffect, useState } from 'react';
import { Keyboard, Platform, Pressable, useWindowDimensions, View, type KeyboardEvent } from 'react-native';
import { FullWindowOverlay } from 'react-native-screens';
import { GlassView } from 'expo-glass-effect';
import * as Haptics from 'expo-haptics';
import { useTema } from '@/estado/app';
import { hexA, Icono, VIDRIO } from '@/ui/base';

const IOS = Platform.OS === 'ios';

/**
 * Botón para bajar el teclado: sale justo encima del teclado, a la derecha, solo mientras está abierto
 * (el teclado de números del iPhone no trae tecla para cerrarlo). Vidrio con el símbolo del sistema en iPhone,
 * botón Material en Android. En iPhone va en la capa de encima (también sobre las hojas que se abren).
 */
export function BotonTeclado() {
  const t = useTema();
  const { width: W, height: H } = useWindowDimensions();
  const [tope, setTope] = useState<number | null>(null);   // dónde empieza el teclado (de arriba hacia abajo)
  useEffect(() => {
    const ver = (e: KeyboardEvent) => {
      const { screenY, height } = e.endCoordinates;
      const y = screenY > 0 && screenY < H ? screenY : H - height;
      setTope(height > 40 && y < H - 40 ? y : null);
    };
    const ocultar = () => setTope(null);
    const subs = IOS
      ? [Keyboard.addListener('keyboardWillShow', ver), Keyboard.addListener('keyboardWillChangeFrame', ver), Keyboard.addListener('keyboardWillHide', ocultar)]
      : [Keyboard.addListener('keyboardDidShow', ver), Keyboard.addListener('keyboardDidHide', ocultar)];
    return () => subs.forEach((x) => x.remove());
  }, [H]);
  if (tope == null) return null;

  const alto = IOS ? 40 : 44;
  const cuerpo = <Icono ios="keyboard.chevron.compact.down" android="keyboard_hide" tam={IOS ? 20 : 22} color={VIDRIO ? t.texto : t.acentoTexto} />;
  const capa = (
    <View collapsable={false} pointerEvents="box-none" style={{ position: 'absolute', left: 0, top: 0, width: W, height: H }}>
      <Pressable accessibilityRole="button" accessibilityLabel="Bajar el teclado" hitSlop={8}
        onPress={() => { Haptics.selectionAsync(); Keyboard.dismiss(); }}
        android_ripple={{ color: hexA(t.texto, 0.14), borderless: true }}
        style={({ pressed }) => ({ position: 'absolute', right: 10, top: tope - alto - 8, width: IOS ? 52 : alto, height: alto, borderRadius: alto / 2,
          opacity: pressed ? 0.7 : 1, transform: [{ scale: pressed && IOS ? 0.95 : 1 }] })}>
        {VIDRIO ? (
          <GlassView glassEffectStyle="regular" isInteractive colorScheme={t.claro ? 'light' : 'dark'} tintColor={hexA(t.tarjeta, 0.4)}
            style={{ flex: 1, borderRadius: alto / 2, alignItems: 'center', justifyContent: 'center' }}>{cuerpo}</GlassView>
        ) : (
          <View style={{ flex: 1, borderRadius: alto / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: t.hoja,
            borderWidth: 1, borderColor: hexA(t.a1, 0.55), elevation: 6, shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 8, shadowOffset: { width: 0, height: 3 } }}>{cuerpo}</View>
        )}
      </Pressable>
    </View>
  );
  return IOS ? <FullWindowOverlay>{capa}</FullWindowOverlay> : capa;
}
