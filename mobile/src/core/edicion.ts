import * as Crypto from 'expo-crypto';

/**
 * COLBily personal o Business (como la web): con el código de activación, la app lleva el nombre y el logo de tu empresa.
 * El código no está escrito aquí: solo su huella (SHA-256), la misma de la web.
 */
export const MARCA = 'COLBily';
const BIZ_HUELLA = '5d4983ef7556eeade67cdef096f2886284ed6a521f77f6cdb8077596dba445b4';
export async function codigoBizOk(t: string) {
  try { return (await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, String(t).trim().toUpperCase())).toLowerCase() === BIZ_HUELLA; }
  catch { return false; }
}
