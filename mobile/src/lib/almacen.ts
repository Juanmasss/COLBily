import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import * as Crypto from 'expo-crypto';
import aesjs from 'aes-js';

/**
 * Dónde guarda Supabase la sesión en el teléfono, CIFRADA.
 *
 * El almacenamiento seguro (Keychain en iPhone, Keystore en Android) solo acepta valores pequeños
 * (~2 KB) y la sesión de Supabase pesa más. Por eso (como recomienda Supabase):
 *   - Se crea una llave AES-256 al azar y se guarda en el almacenamiento seguro.
 *   - La sesión se cifra con esa llave y el texto cifrado va en AsyncStorage.
 * Sin la llave del Keychain/Keystore, lo que hay en AsyncStorage no sirve de nada.
 */
const hex = aesjs.utils.hex;
const utf8 = aesjs.utils.utf8;

async function cifrar(clave: string, valor: string): Promise<string> {
  const llave = Crypto.getRandomBytes(256 / 8);
  const ctr = new aesjs.ModeOfOperation.ctr(llave, new aesjs.Counter(1));
  const cifrado = ctr.encrypt(utf8.toBytes(valor));
  await SecureStore.setItemAsync(clave, hex.fromBytes(llave));
  return hex.fromBytes(cifrado);
}

async function descifrar(clave: string, valor: string): Promise<string | null> {
  const llaveHex = await SecureStore.getItemAsync(clave);
  if (!llaveHex) return null;
  const ctr = new aesjs.ModeOfOperation.ctr(hex.toBytes(llaveHex), new aesjs.Counter(1));
  return utf8.fromBytes(ctr.decrypt(hex.toBytes(valor)));
}

// SecureStore solo acepta letras, números y . - _ en el nombre
const nombreSeguro = (k: string) => 'llave.' + k.replace(/[^A-Za-z0-9._-]/g, '_');

export const AlmacenCifrado = {
  async getItem(clave: string): Promise<string | null> {
    const cifrado = await AsyncStorage.getItem(clave);
    if (!cifrado) return null;
    try {
      return await descifrar(nombreSeguro(clave), cifrado);
    } catch {
      return null;
    }
  },
  async setItem(clave: string, valor: string): Promise<void> {
    await AsyncStorage.setItem(clave, await cifrar(nombreSeguro(clave), valor));
  },
  async removeItem(clave: string): Promise<void> {
    await AsyncStorage.removeItem(clave);
    await SecureStore.deleteItemAsync(nombreSeguro(clave));
  },
};
