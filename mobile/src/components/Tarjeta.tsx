import { Platform, StyleSheet, View, type ViewProps } from 'react-native';
import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import { C } from '@/theme/colores';

/**
 * Tarjeta de COLBily. En iPhone con iOS 26+ usa Liquid Glass de verdad (vidrio nativo de Apple).
 * En Android y en iOS viejos es una tarjeta normal con los colores de COLBily.
 */
const VIDRIO = Platform.OS === 'ios' && isLiquidGlassAvailable();

export function Tarjeta({ style, children, ...rest }: ViewProps) {
  if (VIDRIO) {
    return (
      <GlassView glassEffectStyle="regular" colorScheme="dark" tintColor="rgba(16,46,41,0.35)" style={[s.base, style]} {...rest}>
        {children}
      </GlassView>
    );
  }
  return (
    <View style={[s.base, s.plana, style]} {...rest}>
      {children}
    </View>
  );
}

export const hayLiquidGlass = VIDRIO;

const s = StyleSheet.create({
  base: { borderRadius: 24, padding: 18, overflow: 'hidden' },
  plana: { backgroundColor: C.tarjeta, borderWidth: 1, borderColor: C.linea },
});
