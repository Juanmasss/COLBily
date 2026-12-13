import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { C } from '@/theme/colores';

export default function Layout() {
  return (
    <>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.fondo } }} />
    </>
  );
}
