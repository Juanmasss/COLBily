import { useEffect } from 'react';
import { Platform } from 'react-native';
import { router, Stack } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import * as SystemUI from 'expo-system-ui';
import { AppProvider, useApp } from '@/estado/app';
import { reprogramar } from '@/lib/notificaciones';
import { empezarTutorial } from '@/estado/tutorial';
import { PASOS, SETUP } from '@/core/tutorial';
import { leerOnboarding } from '@/data/apariencia';
import { Tutorial } from '@/ui/tutorial';
import { BotonTeclado } from '@/ui/teclado';

SplashScreen.preventAutoHideAsync().catch(() => {});
/* lo que se edita se abre como hoja en iPhone; en Android, como pantalla */
const hoja = Platform.OS === 'ios' ? 'modal' : 'card';

/**
 * La raíz: sin sesión con los 2 pasos solo existe la pantalla de entrar (igual que la web).
 * Con sesión: las pestañas (Cartera, Anotar, Movimientos, Más) y las pantallas que se abren encima.
 */
/** los avisos del teléfono: se vuelven a programar cuando cambian los datos, y tocar uno abre lo que toca */
function useAvisos(adentro: boolean) {
  const { sb, datos: d } = useApp();
  const ver = d?.cargadoEn;
  useEffect(() => {
    if (!adentro || !sb || !d) return;
    const tm = setTimeout(() => { reprogramar(sb, d); }, 3000);
    return () => clearTimeout(tm);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo cuando llegan datos nuevos
  }, [adentro, sb, ver]);
  const resp = Notifications.useLastNotificationResponse();
  useEffect(() => {
    if (!adentro || !resp) return;
    const x = resp.notification.request.content.data as { colbily?: string; tipo?: string; aviso_id?: string; clave?: string; titulo?: string; cuerpo?: string };
    if (x?.colbily !== 'aviso' || !x.tipo) return;
    Notifications.clearLastNotificationResponseAsync?.().catch(() => {});
    /* como en la web: se abre el aviso (con Listo y el botón para ir a donde toca) */
    router.push({ pathname: '/aviso/ver', params: { aviso: x.aviso_id, clave: x.clave, titulo: x.titulo, cuerpo: x.cuerpo } });
  }, [adentro, resp]);
}

/** el primer uso (como retomar() de la web): si la base dice que no has terminado, sigue donde ibas */
function usePrimerUso(adentro: boolean) {
  const { sb, datos: d } = useApp();
  const listo = !!d;
  useEffect(() => {
    if (!adentro || !sb || !listo) return;
    let vivo = true;
    leerOnboarding(sb).then((ob) => {
      if (!vivo || !ob || ob.terminado) return;
      const s = ob.setup ?? '';
      if (s === 'tour' || s === 'listo') empezarTutorial({ repaso: false, i: Math.min(ob.tour ?? 0, PASOS.length - 1) });
      else router.push({ pathname: '/bienvenida', params: { paso: s === 'estilo' ? 'color' : (SETUP as readonly string[]).includes(s) ? s : 'bienvenida' } });
    });
    return () => { vivo = false; };
  }, [adentro, sb, listo]);
}

function Raiz() {
  const { fase, tema: t } = useApp();
  const adentro = fase === 'adentro';
  useAvisos(adentro);
  usePrimerUso(adentro);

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
          <Stack.Screen name="datos" options={{ headerShown: true, title: 'Datos' }} />
          <Stack.Screen name="excel" options={{ headerShown: true, title: 'Descargar en Excel', presentation: hoja }} />
          <Stack.Screen name="avisos" options={{ headerShown: true, title: 'Avisos' }} />
          <Stack.Screen name="aviso/[id]" options={{ headerShown: true, title: 'Recordatorio', presentation: hoja }} />
          <Stack.Screen name="aviso/ver" options={{ headerShown: true, title: 'Recordatorio', presentation: hoja }} />
          <Stack.Screen name="categorias" options={{ headerShown: true, title: 'Categorías' }} />
          <Stack.Screen name="categoria/[id]" options={{ headerShown: true, title: 'Categoría', presentation: hoja }} />
          <Stack.Screen name="ayuda" options={{ headerShown: true, title: 'Cómo funciona la app' }} />
          <Stack.Screen name="bienvenida" options={{ headerShown: false, presentation: Platform.OS === 'ios' ? 'fullScreenModal' : 'card', gestureEnabled: false }} />
          <Stack.Screen name="buscar" options={{ headerShown: true, title: 'Movimientos', presentation: hoja }} />
        </Stack.Protected>
        <Stack.Protected guard={!adentro}>
          <Stack.Screen name="entrar" />
        </Stack.Protected>
      </Stack>
      {adentro && <Tutorial />}
      <BotonTeclado />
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
