/// <reference types="jest" />
/**
 * El Excel de la app se arma con el mismo excel.js de la web y debe ser un .xlsx válido (ZIP).
 */
import { crearExcel } from '../src/core/excel';

test('arma un .xlsx con el excel.js de la web', async () => {
  // En Node existe CompressionStream: se quita para probar el mismo camino que en el teléfono
  const g = globalThis as unknown as { CompressionStream?: unknown };
  const cs = g.CompressionStream;
  delete g.CompressionStream;
  try {
    const bytes = await crearExcel({
      app: 'COLBily', filtro: 'prueba', hoy: '2026-12-13', generado: 'hoy',
      cuentas: ['Efectivo', 'Bancolombia'],
      filas: [
        { fecha: '2026-12-01', tipo: 'ingreso', monto: 1019916.64, cuenta: 'Bancolombia', categoria: 'Salario', nota: 'n' },
        { fecha: '2026-12-02', tipo: 'gasto', monto: 30000, cuenta: 'Efectivo', categoria: 'Comida', nota: '' },
      ],
      plata: [],
    });
    expect(bytes[0]).toBe(0x50); // P
    expect(bytes[1]).toBe(0x4b); // K
    const texto = Buffer.from(bytes).toString('latin1');
    expect(texto).toContain('xl/workbook.xml');
    expect(texto).toContain('Bancolombia');
    expect(bytes.length).toBeGreaterThan(2000);
  } finally {
    g.CompressionStream = cs;
  }
});
