import { useEffect, useMemo, useState } from 'react';
import { Animated, Easing, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { Boton, Caja, Nota, Pantalla, Titulo } from '@/components/ui';
import { moneyK } from '@/core/pesos';
import { C } from '@/theme/colores';

/**
 * Prueba 4: gráficas con react-native-svg (vectoriales, nítidas en cualquier pantalla).
 * El Redmi Note 9 es el teléfono menos potente: si aquí va fluido, va fluido en todos.
 */
const AnimRect = Animated.createAnimatedComponent(Rect);
const MESES = ['jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

function datos(n: number, semilla: number) {
  let x = semilla;
  return Array.from({ length: n }, () => { x = (x * 9301 + 49297) % 233280; return 300000 + (x / 233280) * 1700000; });
}

export default function PruebaGrafica() {
  const { width } = useWindowDimensions();
  const W = width - 72, H = 200;
  const [semilla, setSemilla] = useState(7);
  const [puntos, setPuntos] = useState(60);
  const barras = useMemo(() => datos(6, semilla), [semilla]);
  const linea = useMemo(() => datos(puntos, semilla + 1), [puntos, semilla]);
  const max = Math.max(...barras);
  const [anim] = useState(() => new Animated.Value(0));
  const [ms, setMs] = useState<number | null>(null);

  useEffect(() => {
    const t0 = Date.now();
    anim.setValue(0);
    Animated.timing(anim, { toValue: 1, duration: 700, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start(() => setMs(Date.now() - t0));
  }, [semilla, anim]);

  const lmax = Math.max(...linea), lmin = Math.min(...linea);
  const d = linea.map((v, i) => `${i ? 'L' : 'M'}${(i / (linea.length - 1)) * W},${H - ((v - lmin) / (lmax - lmin || 1)) * (H - 10) - 5}`).join(' ');
  const bw = W / barras.length;

  return (
    <Pantalla titulo="Prueba: gráfica">
      <Caja>
        <Titulo>Gastos por mes (ejemplo)</Titulo>
        <Svg width={W} height={H + 4}>
          <Defs>
            <LinearGradient id="g" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={C.acento} stopOpacity={1} />
              <Stop offset="1" stopColor={C.cian} stopOpacity={0.6} />
            </LinearGradient>
          </Defs>
          {barras.map((v, i) => {
            const h = (v / max) * (H - 10);
            return (
              <AnimRect key={i} x={i * bw + bw * 0.18} width={bw * 0.64} rx={8} fill="url(#g)"
                y={anim.interpolate({ inputRange: [0, 1], outputRange: [H, H - h] })}
                height={anim.interpolate({ inputRange: [0, 1], outputRange: [0, h] })} />
            );
          })}
        </Svg>
        <View style={{ flexDirection: 'row' }}>
          {barras.map((v, i) => (
            <View key={i} style={{ width: bw, alignItems: 'center' }}>
              <Text style={{ color: C.texto, fontSize: 11, fontWeight: '700' }}>{moneyK(v)}</Text>
              <Text style={{ color: C.suave, fontSize: 11 }}>{MESES[i]}</Text>
            </View>
          ))}
        </View>
        <Boton tipo="borde" texto="Cambiar datos (animación)" onPress={() => setSemilla((x) => x + 3)} />
        {ms != null && <Nota>Animación: {ms} ms (ideal ≈ 700)</Nota>}
      </Caja>
      <Caja>
        <Titulo>Plata en el tiempo ({puntos} puntos)</Titulo>
        <Svg width={W} height={H}>
          <Path d={d} stroke={C.cian} strokeWidth={2} fill="none" />
        </Svg>
        <Boton tipo="borde" texto={puntos < 1000 ? 'Probar con 1.000 puntos' : 'Volver a 60 puntos'} onPress={() => setPuntos((p) => (p < 1000 ? 1000 : 60))} />
        <Nota>Desliza la pantalla y cambia los datos: debe sentirse fluido.</Nota>
      </Caja>
    </Pantalla>
  );
}
