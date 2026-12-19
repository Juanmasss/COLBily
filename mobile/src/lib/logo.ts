import { requireOptionalNativeModule } from 'expo';

/**
 * Escoger el logo de COLBily Business desde las fotos del teléfono: se recorta cuadrado desde el centro
 * y se achica a 256 px, como logoDesde() de la web (PNG si la imagen es PNG, si no JPEG que pesa menos).
 * Usa módulos nativos nuevos (expo-image-picker y expo-image-manipulator): si esta versión de la app
 * todavía no los trae, avisa en vez de cerrarse (llegan con la versión 1.0.0).
 */

export const FALTA_VERSION = 'Para subir el logo desde el teléfono hace falta la versión nueva de la app (llega con la 1.0.0). Mientras, súbelo desde la web: aquí sale igual.';

/** ¿esta versión de la app trae los módulos? (sin importarlos: importarlos sin el módulo nativo da error) */
export const hayFotos = () => !!requireOptionalNativeModule('ExponentImagePicker') && !!requireOptionalNativeModule('ExpoImageManipulator');

export async function escogerLogo(): Promise<string | null> {
  if (!hayFotos()) throw new Error(FALTA_VERSION);
  let IP: typeof import('expo-image-picker'), IM: typeof import('expo-image-manipulator');
  try { IP = await import('expo-image-picker'); IM = await import('expo-image-manipulator'); }
  catch { throw new Error(FALTA_VERSION); }
  let r;
  try { r = await IP.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 1 }); }
  catch (e) { throw new Error(/native module|Cannot find/i.test(String(e)) ? FALTA_VERSION : 'No se pudo abrir tus fotos.'); }
  if (r.canceled || !r.assets?.[0]) return null;
  const a = r.assets[0], lado = Math.min(a.width, a.height);
  if (!lado) throw new Error('No se pudo leer esa imagen');
  const png = /png/i.test(a.mimeType ?? a.uri);
  const out = await IM.manipulateAsync(a.uri,
    [...(a.width !== a.height ? [{ crop: { originX: (a.width - lado) / 2, originY: (a.height - lado) / 2, width: lado, height: lado } }] : []), { resize: { width: 256, height: 256 } }],
    { format: png ? IM.SaveFormat.PNG : IM.SaveFormat.JPEG, compress: 0.9, base64: true });
  if (!out.base64) throw new Error('No se pudo preparar la imagen');
  return `data:image/${png ? 'png' : 'jpeg'};base64,${out.base64}`;
}
