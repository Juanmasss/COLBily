import { Platform } from 'react-native';
import { NativeTabs } from 'expo-router/native-tabs';
import { useTema } from '@/estado/app';
import { hexA } from '@/ui/base';

/**
 * El pie de COLBily con las 4 pestañas de la web: Cartera, Anotar, Movimientos y Más.
 * Es la barra NATIVA de cada sistema: Liquid Glass en iPhone, Material en Android.
 */
export default function Pestanas() {
  const t = useTema();
  return (
    <NativeTabs
      tintColor={t.a1}
      iconColor={{ default: t.suave, selected: t.claro ? t.acentoTexto : t.a1 }}
      labelStyle={{ default: { color: t.suave }, selected: { color: t.claro ? t.acentoTexto : t.texto } }}
      // en iPhone no se le pone fondo: así queda el vidrio (Liquid Glass) de Apple
      backgroundColor={Platform.OS === 'android' ? t.fondo2 : undefined}
      indicatorColor={hexA(t.a1, 0.28)}
      rippleColor={hexA(t.a1, 0.2)}
      labelVisibilityMode="labeled"
      minimizeBehavior="onScrollDown"
    >
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Icon sf={{ default: 'wallet.bifold', selected: 'wallet.bifold.fill' }} md="account_balance_wallet" />
        <NativeTabs.Trigger.Label>Cartera</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="anotar">
        <NativeTabs.Trigger.Icon sf={{ default: 'plus.circle', selected: 'plus.circle.fill' }} md="add_circle" />
        <NativeTabs.Trigger.Label>Anotar</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="movimientos">
        <NativeTabs.Trigger.Icon sf={{ default: 'list.bullet.rectangle', selected: 'list.bullet.rectangle.fill' }} md="receipt_long" />
        <NativeTabs.Trigger.Label>Movimientos</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="mas">
        <NativeTabs.Trigger.Icon sf={{ default: 'square.grid.2x2', selected: 'square.grid.2x2.fill' }} md="apps" />
        <NativeTabs.Trigger.Label>Más</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
