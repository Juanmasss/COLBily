import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Stack } from 'expo-router';
import { C } from '@/theme/colores';

/** Piezas simples de interfaz para las pantallas de prueba (luego vendrá el sistema de estilos completo). */
export function Pantalla({ titulo, children }: { titulo: string; children: ReactNode }) {
  const ins = useSafeAreaInsets();
  return (
    <>
      <Stack.Screen options={{ headerShown: true, title: titulo, headerBackTitle: 'Inicio', headerStyle: { backgroundColor: C.fondo }, headerTintColor: C.texto }} />
      <ScrollView style={{ flex: 1, backgroundColor: C.fondo }} contentContainerStyle={{ padding: 20, paddingBottom: ins.bottom + 40, gap: 14 }} keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
    </>
  );
}

export function Boton({ texto, onPress, tipo = 'lleno', ocupado = false, desactivado = false }: {
  texto: string; onPress: () => void; tipo?: 'lleno' | 'borde' | 'peligro'; ocupado?: boolean; desactivado?: boolean;
}) {
  const lleno = tipo === 'lleno';
  return (
    <Pressable
      disabled={ocupado || desactivado}
      onPress={onPress}
      style={({ pressed }) => [
        s.boton,
        lleno ? { backgroundColor: C.acento } : { borderWidth: 1.5, borderColor: tipo === 'peligro' ? C.baja : C.acento },
        (pressed || desactivado) && { opacity: 0.6 },
      ]}
    >
      {ocupado ? <ActivityIndicator color={lleno ? C.sobreAcento : C.acento} /> : (
        <Text style={[s.botonTx, { color: lleno ? C.sobreAcento : tipo === 'peligro' ? C.baja : C.acento }]}>{texto}</Text>
      )}
    </Pressable>
  );
}

export function Campo({ etiqueta, ...p }: TextInputProps & { etiqueta: string }) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={s.etiqueta}>{etiqueta}</Text>
      <TextInput placeholderTextColor={C.suave} style={s.campo} autoCapitalize="none" autoCorrect={false} {...p} />
    </View>
  );
}

export function Nota({ children, tono = 'normal' }: { children: ReactNode; tono?: 'normal' | 'bien' | 'mal' }) {
  const color = tono === 'bien' ? C.sube : tono === 'mal' ? C.baja : C.suave2;
  return <Text style={{ color, fontSize: 14, lineHeight: 20 }}>{children}</Text>;
}

export function Caja({ children }: { children: ReactNode }) {
  return <View style={s.caja}>{children}</View>;
}

export function Titulo({ children }: { children: ReactNode }) {
  return <Text style={s.titulo}>{children}</Text>;
}

const s = StyleSheet.create({
  boton: { borderRadius: 14, paddingVertical: 14, alignItems: 'center', justifyContent: 'center', minHeight: 50 },
  botonTx: { fontSize: 16, fontWeight: '700' },
  etiqueta: { color: C.suave2, fontSize: 13, fontWeight: '600' },
  campo: {
    backgroundColor: C.tarjeta, borderWidth: 1, borderColor: C.linea, borderRadius: 12,
    paddingHorizontal: 14, paddingVertical: 12, color: C.texto, fontSize: 16,
  },
  caja: { backgroundColor: C.tarjeta, borderWidth: 1, borderColor: C.linea, borderRadius: 18, padding: 16, gap: 10 },
  titulo: { color: C.texto, fontSize: 18, fontWeight: '800' },
});
