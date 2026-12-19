import { useState } from 'react';
import { StyleSheet, Text, TextInput, View, type StyleProp, type TextStyle } from 'react-native';
import { pesoLimpio, pesoTexto } from '@/core/pesos';
import { useTema } from '@/estado/app';
import { BARRA_LISTO } from './base';

/**
 * Campo de pesos como el de la web: el punto de miles sale solo (3.000), y con `centavos`
 * se puede escribir la coma (1.019.916,64). Entrega el número limpio ("1019916.64").
 * En Android el teclado decimal trae punto: un punto recién escrito se toma como la coma.
 */
export function CampoPesos({ valor, onCambio, centavos, estilo, placeholder = '0', autoFocus, autoAncho }: {
  valor: string; onCambio: (n: string) => void; centavos: boolean; estilo?: StyleProp<TextStyle>; placeholder?: string; autoFocus?: boolean;
  /** el campo crece con el número (Android no lo hace solo): para el monto grande */
  autoAncho?: boolean;
}) {
  const [ancho, setAncho] = useState(0);
  const t = useTema();
  const [texto, setTexto] = useState(() => pesoTexto(valor, centavos));
  const [ultimo, setUltimo] = useState(valor);
  // si el número cambió desde afuera (ej. se borró al guardar), el texto se rehace
  if (valor !== ultimo) {
    setUltimo(valor);
    if (pesoLimpio(texto, centavos).n !== valor) setTexto(pesoTexto(valor, centavos));
  }
  const campo = (
    <TextInput
      value={texto}
      onChangeText={(v) => {
        const antes = texto;
        // lo que se acaba de escribir: un punto ahí es la coma de los centavos (no un punto de miles)
        if (centavos && !antes.includes(',')) {
          let a = 0, b = 0;
          while (a < antes.length && a < v.length && antes[a] === v[a]) a++;
          while (b < antes.length - a && b < v.length - a && antes[antes.length - 1 - b] === v[v.length - 1 - b]) b++;
          const nuevo = v.slice(a, v.length - b);
          if (nuevo.includes('.')) v = v.slice(0, a) + nuevo.replace('.', ',') + v.slice(v.length - b);
        }
        const r = pesoLimpio(v, centavos);
        setTexto(r.t);
        setUltimo(r.n);
        onCambio(r.n);
      }}
      keyboardType={centavos ? 'decimal-pad' : 'number-pad'}
      inputAccessoryViewID={BARRA_LISTO}
      placeholder={placeholder}
      placeholderTextColor={t.tenue}
      selectionColor={t.a1}
      cursorColor={t.a1}
      autoFocus={autoFocus}
      style={[{ color: t.texto, fontVariant: ['tabular-nums'] }, estilo, autoAncho && ancho ? { width: ancho + 20 } : null]}
    />
  );
  if (!autoAncho) return campo;
  // un texto invisible igual al del campo mide cuánto ocupa el número
  const plano = StyleSheet.flatten(estilo) || {};
  return (
    <View>
      <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width: 2000, flexDirection: 'row', opacity: 0 }}>
        <Text onLayout={(e) => setAncho(Math.ceil(e.nativeEvent.layout.width))} numberOfLines={1}
          style={{ fontSize: plano.fontSize, fontWeight: plano.fontWeight, letterSpacing: plano.letterSpacing, fontVariant: ['tabular-nums'] }}>
          {texto || placeholder}
        </Text>
      </View>
      {campo}
    </View>
  );
}
