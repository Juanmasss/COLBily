import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { Boton, Caja, Nota, Pantalla, Titulo } from '@/components/ui';

/**
 * Prueba 2: notificación LOCAL (la programa la app; no necesita servidor ni push de Apple).
 * Es lo que la cuenta Apple gratis sí permite. Las de COLBily en iPhone funcionarán así.
 */
Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

export default function PruebaNotificacion() {
  const [permiso, setPermiso] = useState<string>('…');
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    Notifications.getPermissionsAsync().then((p) => setPermiso(p.status));
    if (Platform.OS === 'android') {
      Notifications.setNotificationChannelAsync('avisos', {
        name: 'Avisos de COLBily',
        // eslint-disable-next-line import/namespace -- el enum sí existe (export * en expo-notifications)
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 200, 100, 200],
      });
    }
  }, []);

  const programar = async (segundos: number) => {
    let p = await Notifications.getPermissionsAsync();
    if (p.status !== 'granted') p = await Notifications.requestPermissionsAsync();
    setPermiso(p.status);
    if (p.status !== 'granted') return setMsg('Sin permiso: actívalo en Ajustes del teléfono › COLBily › Notificaciones.');
    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'COLBily',
        body: segundos > 10 ? 'Faltan 3 días para pagar la tarjeta (prueba) 💳' : 'Notificación de prueba: funciona ✓',
        data: { prueba: true },
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: segundos, channelId: 'avisos' },
    });
    setMsg(`Programada para dentro de ${segundos} segundos. ${segundos > 10 ? 'Cierra la app o bloquea el teléfono.' : ''}`);
  };

  return (
    <Pantalla titulo="Prueba: notificación">
      <Caja>
        <Titulo>Notificación local</Titulo>
        <Nota>Permiso actual: {permiso}</Nota>
        <Boton texto="Avisarme en 5 segundos" onPress={() => programar(5)} />
        <Boton tipo="borde" texto="Avisarme en 30 s (con la app cerrada)" onPress={() => programar(30)} />
        {msg && <Nota>{msg}</Nota>}
      </Caja>
      <Nota>Si en el iPhone esta app se instaló con SideStore y la notificación llega, queda comprobado que las notificaciones locales funcionan con la cuenta Apple gratis.</Nota>
    </Pantalla>
  );
}
