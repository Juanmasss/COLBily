import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import * as SystemUI from 'expo-system-ui';
import { AppProvider, useApp } from '@/estado/app';

SplashScreen.preventAutoHideAsync().catch(() => {});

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
