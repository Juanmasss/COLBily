/**
 * Excel de COLBily en la app: usa EL MISMO ../excel.js de la web (no es una copia).
 * excel.js arma el .xlsx a mano (XML + ZIP) y al final devuelve un Blob del navegador.
 * En React Native el Blob no acepta bytes, así que por un momento se cambia por uno que
 * solo junta las partes, y aquí se unen en un Uint8Array para guardarlo como archivo.
 * (Sin CompressionStream el ZIP sale sin comprimir: es un .xlsx válido, solo pesa más.)
 */
type Opciones = Record<string, unknown>;
type Partes = { partes: Uint8Array[]; type: string };

export async function crearExcel(opciones: Opciones): Promise<Uint8Array> {
  const g = globalThis as unknown as { ExcelFinanzas?: { crear: (o: Opciones) => Promise<unknown> }; window?: unknown; Blob: unknown };
  if (!g.window) g.window = globalThis;
  if (!g.ExcelFinanzas) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    require('../../../excel.js');
  }
  const BlobOriginal = g.Blob;
  class JuntarPartes {
    partes: Uint8Array[];
    type: string;
    constructor(p: (Uint8Array | ArrayBuffer)[], o?: { type?: string }) {
      this.partes = p.map((x) => (x instanceof Uint8Array ? x : new Uint8Array(x)));
      this.type = o?.type ?? '';
    }
  }
  g.Blob = JuntarPartes;
  let r: Partes;
  try {
    r = (await g.ExcelFinanzas!.crear(opciones)) as Partes;
  } finally {
    g.Blob = BlobOriginal;
  }
  const total = r.partes.reduce((a, b) => a + b.length, 0);
  const out = new Uint8Array(total);
  let i = 0;
  for (const p of r.partes) {
    out.set(p, i);
    i += p.length;
  }
  return out;
}
