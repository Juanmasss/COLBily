import { useEffect } from 'react';
import { Platform } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import * as SystemUI from 'expo-system-ui';
import { AppProvider, useApp } from '@/estado/app';

SplashScreen.preventAutoHideAsync().catch(() => {});
/* lo que se edita se abre como hoja en iPhone; en Android, como pantalla */
const hoja = Platform.OS === 'ios' ? 'modal' : 'card';

/**
 * La raíz: sin sesión con los 2 pasos solo existe la pantalla de entrar (igual que la web).
 * Con sesión: las pestañas (Cartera, Anotar, Movimientos, Más) y las pantallas que se abren encima.
 */
function Raiz() {
  const { fase, tema: t } = useApp();
  const adentro = fase === 'adentro';

  useEffect(() => {
    if (fase !== 'iniciando') SplashScreen.hideAsync().catch(() => {});
  }, [fase]);
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(t.fondo).catch(() => {});
  }, [t.fondo]);

  if (fase === 'iniciando') return null;
  return (
    <>
      <StatusBar style={t.claro ? 'dark' : 'light'} />
      <Stack screenOptions={{
        headerShown: false, contentStyle: { backgroundColor: t.fondo },
        headerStyle: { backgroundColor: t.fondo }, headerTintColor: t.acentoTexto, headerTitleStyle: { color: t.texto },
        headerBackTitle: 'Atrás',
      }}>
        <Stack.Protected guard={adentro}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="ajustes" options={{ headerShown: true, title: 'Ajustes', headerLargeTitle: true, headerTransparent: false }} />
          <Stack.Screen name="pruebas" options={{ headerShown: false }} />
          <Stack.Screen name="movimiento/[id]" options={{ headerShown: true, title: 'Movimiento' }} />
          <Stack.Screen name="editar/[id]" options={{ headerShown: true, title: 'Editar movimiento', presentation: hoja }} />
          <Stack.Screen name="cuentas" options={{ headerShown: true, title: 'Cuentas y tarjetas' }} />
          <Stack.Screen name="cuenta/[id]" options={{ headerShown: true, title: 'Cuenta', presentation: hoja }} />
          <Stack.Screen name="billetera/[id]" options={{ headerShown: true, title: 'Billetera' }} />
          <Stack.Screen name="bolsillo/[id]" options={{ headerShown: true, title: 'Bolsillo', presentation: hoja }} />
          <Stack.Screen name="pasar" options={{ headerShown: true, title: 'Pasar plata', presentation: hoja }} />
          <Stack.Screen name="cuadrar" options={{ headerShown: true, title: 'Cuadrar saldos' }} />
          <Stack.Screen name="cobros" options={{ headerShown: true, title: 'Cobros' }} />
          <Stack.Screen name="cobro/pagar" options={{ headerShown: true, title: 'Marcar pagado', presentation: hoja }} />
          <Stack.Screen name="cobro/persona" options={{ headerShown: true, title: 'Persona', presentation: hoja }} />
          <Stack.Screen name="cobro/grupo" options={{ headerShown: true, title: 'Grupo', presentation: hoja }} />
          <Stack.Screen name="cobro/lista" options={{ headerShown: true, title: 'Lista', presentation: hoja }} />
          <Stack.Screen name="prestamos" options={{ headerShown: true, title: 'Préstamos' }} />
          <Stack.Screen name="prestamo/nuevo" options={{ headerShown: true, title: 'Prestar plata', presentation: hoja }} />
          <Stack.Screen name="prestamo/pago" options={{ headerShown: true, title: 'Te pagó', presentation: hoja }} />
          <Stack.Screen name="prestamo/[id]" options={{ headerShown: true, title: 'Préstamo' }} />
        </Stack.Protected>
        <Stack.Protected guard={!adentro}>
          <Stack.Screen name="entrar" />
        </Stack.Protected>
      </Stack>
    </>
  );
}

export default function Layout() {
  return (
    <AppProvider>
      <Raiz />
    </AppProvider>
  );
}
