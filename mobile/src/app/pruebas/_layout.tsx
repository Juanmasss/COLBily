import { Stack } from 'expo-router';
import { useTema } from '@/estado/app';

/** Las pantallas de prueba de la fase 1 (se quedan en Más › Pruebas mientras migramos). */
export default function Layout() {
  const t = useTema();
  return (
    <Stack screenOptions={{
      headerShown: true, headerBackTitle: 'Atrás', contentStyle: { backgroundColor: t.fondo },
      headerStyle: { backgroundColor: t.fondo }, headerTintColor: t.acentoTexto, headerTitleStyle: { color: t.texto },
    }}>
      <Stack.Screen name="bienvenida" options={{ title: 'Pruebas' }} />
    </Stack>
  );
}
