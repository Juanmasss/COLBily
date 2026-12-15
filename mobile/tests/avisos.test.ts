/// <reference types="jest" />
/// <reference types="node" />
/** Avisos: los textos contra la web, y el plan de notificaciones del teléfono (con los textos de avisos_revisar). */
import fs from 'fs';
import path from 'path';
import * as A from '../src/core/avisos';
import { fechaD } from '../src/core/fechas';
import * as K from '../src/core/cobros';
import type { Datos } from '../src/data/tipos';

const html = fs.readFileSync(path.join(__dirname, '..', '..', 'index.html'), 'utf8');
const entre = (a: string, b: string) => { const i = html.indexOf(a), j = html.indexOf(b, i); if (i < 0 || j < 0) throw new Error(a); return html.slice(i, j); };
const web = new Function('fechaD', 'cap', 'horaTxt', 'diaTxt', `
  const SEMANA=['lunes','martes','miércoles','jueves','viernes','sábado','domingo'];
  ${entre('const repTxt=', 'function filaAviso(')}
  return { repTxt, cuandoTxt };`)(fechaD, (s: string) => s.charAt(0).toUpperCase() + s.slice(1), K.horaTxt, K.diaTxt);

test('cuándo y cada cuánto, como la web', () => {
  for (const m of [null, 15, 30, 60, 120, 240, 1440]) expect(A.repTxt(m)).toBe(web.repTxt(m));
  const casos = [{ cada: 'dia', hora: '07:05' }, { cada: 'semana', dia: 3, hora: '21:00' }, { cada: 'mes', dia: 1, hora: '09:00' }, { cada: 'mes', dia: 15, hora: '12:30' },
    { cada: 'mes', dia: 31, hora: '00:00' }, { cada: 'una', fecha: '2027-01-05', hora: '18:45' }, { cada: 'una', fecha: null, hora: '09:00' }];
  for (const c of casos) expect(A.cuandoTxt(c as unknown as A.Aviso)).toBe(web.cuandoTxt(c));
  expect(A.lineasNota('Link: https://x.co\nhttps://pago.co/abc\n\nCrédito: 123-45')).toEqual([
    { texto: 'Link: https://x.co', url: false, copiar: 'https://x.co' }, { texto: 'https://pago.co/abc', url: true, copiar: 'https://pago.co/abc' },
    { texto: 'Crédito: 123-45', url: false, copiar: '123-45' }]);
});

const av = (x: Partial<A.Aviso>): A.Aviso => ({ id: x.tipo ?? 'r', tipo: 'recordatorio', titulo: 'X', nota: null, activo: true, cada: 'mes', dia: null, fecha: null, hora: '09:00:00', repetir_min: null, dias_antes: null, orden: 1, creado_en: '2026-01-01T00:00:00Z', ...x });
const d = {
  cuentas: [{ id: 'tc', nombre: 'Visa', tipo: 'tarjeta', borrada: false, dia_pago: 18, corte_anterior: 500000, total_pagar: 650000 },
    { id: 'tc2', nombre: 'Master', tipo: 'tarjeta', borrada: false, dia_pago: 5, corte_anterior: 0, total_pagar: 10 }],
  prestamos: [
    { id: 'p1', persona: 'Mamá', monto: 300000, fecha: '2026-10-20', cuotas: 3, cuota_valor: 100000, perdonado: 0, nota: 'JBL' },
    { id: 'p2', persona: 'Hannah ', monto: 30000, fecha: '2026-10-01', cuotas: null, cuota_valor: null, perdonado: 0 },
    { id: 'p3', persona: 'hannah', monto: 20000, fecha: '2026-11-30', cuotas: null, cuota_valor: null, perdonado: 0 },
  ],
  prestamoPagos: [{ id: 'q', prestamo_id: 'p1', monto: 100000, cuotas: 1, fecha: '2026-11-20' }],
} as unknown as Datos;
const ahora = new Date(2026, 11, 14, 10, 0);   // lunes 14 de diciembre, 10:00 a. m.
const sinNada: A.Extra = { C: null, anotadoHoy: false, listos: new Set() };
const txt = (P: A.Plan[]) => P.map((x) => `${x.cuando.getDate()}/${x.cuando.getMonth() + 1} ${x.cuando.getHours()}:${String(x.cuando.getMinutes()).padStart(2, '0')} ${x.titulo} | ${x.cuerpo}`);

test('recordatorios: cada mes con repetición hasta las 10 de la noche, cada semana, una vez, y los que ya están listos', () => {
  const r = av({ id: 'r1', titulo: 'Pagar la moto', nota: 'Link: https://x\nCrédito 123', dia: 14, hora: '20:30', repetir_min: 60 });
  expect(txt(A.planear(d, [r], sinNada, ahora))).toEqual(['14/12 20:30 Pagar la moto | Link: https://x', '14/12 21:30 Pagar la moto | Link: https://x', '14/1 20:30 Pagar la moto | Link: https://x', '14/1 21:30 Pagar la moto | Link: https://x']);
  expect(A.planear(d, [r], { ...sinNada, listos: new Set(['r1|2026-12-14']) }, ahora).map((x) => x.clave)).toEqual(['2027-01-14', '2027-01-14']);
  const s = av({ id: 'r2', cada: 'semana', dia: 1, hora: '08:00' });
  expect(txt(A.planear(d, [s], sinNada, ahora))).toEqual(['21/12 8:00 X | Toca para ver los detalles y marcarlo listo', '28/12 8:00 X | Toca para ver los detalles y marcarlo listo']);
  expect(A.planear(d, [av({ cada: 'una', fecha: '2026-12-31', hora: '23:00' }), av({ id: 'apagado', activo: false, cada: 'dia' })], sinNada, ahora).map((x) => x.clave)).toEqual(['2026-12-31']);
});
test('tarjeta, préstamos, resumen y anotar: los textos de la base', () => {
  const P = A.planear(d, [av({ tipo: 'tarjeta', dias_antes: 3, repetir_min: 1440 })], sinNada, ahora);
  expect(txt(P)).toEqual([
    '15/12 9:00 💳 Visa: faltan 3 días para pagar | Del corte: $500.000 · con lo de este mes: $650.000 · paga antes del 18 de diciembre',
    '16/12 9:00 💳 Visa: faltan 2 días para pagar | Del corte: $500.000 · con lo de este mes: $650.000 · paga antes del 18 de diciembre',
    '17/12 9:00 💳 Visa: mañana es el último día para pagar | Del corte: $500.000 · con lo de este mes: $650.000 · paga antes del 18 de diciembre',
    '18/12 9:00 💳 Visa: hoy es el último día para pagar | Del corte: $500.000 · con lo de este mes: $650.000 · paga antes del 18 de diciembre']);
  expect(P[0].clave).toBe('tc:tc:2026-12-18');
  expect(txt(A.planear(d, [av({ tipo: 'prestamos', dias_antes: 30, hora: '10:00:00' })], sinNada, ahora))).toEqual([
    '20/12 10:00 🤝 Mamá: cuota 2 de 3 | Recuérdale: $100.000 · JBL',
    '21/12 10:00 🤝 Hannah te debe $30.000 | Desde el 1 de octubre (81 días). Toca para ver los préstamos.',
    '28/12 10:00 🤝 Hannah te debe $30.000 | Desde el 1 de octubre (88 días). Toca para ver los préstamos.']);
  expect(txt(A.planear(d, [av({ tipo: 'resumen', hora: '20:00:00' })], sinNada, ahora))[0]).toBe('31/12 20:00 📊 Así te fue en diciembre | Toca para ver cuánto gastaste, cuánto entró y los intereses del mes.');
  const an = av({ tipo: 'anotar', hora: '21:00:00' });
  expect(A.planear(d, [an], sinNada, ahora).map((x) => x.clave).slice(0, 2)).toEqual(['anotar:2026-12-14', 'anotar:2026-12-15']);
  expect(A.planear(d, [an], { ...sinNada, anotadoHoy: true }, ahora)[0].clave).toBe('anotar:2026-12-15');
});
test('cobros: un aviso al día por lista con lo que falta, desde el día de cada uno', () => {
  const C: K.DatosCobros = {
    ok: true, v5: true,
    listas: [{ id: 'L1', nombre: 'Suscripciones', tipo: 'ingreso', categoria: null, icono: '📺', orden: 1 }, { id: 'L2', nombre: 'Deudas', tipo: 'gasto', categoria: null, icono: '🧾', orden: 2 }],
    grupos: [{ id: 'G', lista_id: 'L1', nombre: 'Día 15', dia: 15, orden: 1 }],
    personas: [{ id: 'a', nombre: 'Monki', lista_id: 'L1', grupo_id: null, dia_cobro: 1 }, { id: 'b', nombre: 'Isaac', lista_id: 'L1', grupo_id: 'G', dia_cobro: 1 },
      { id: 'c', nombre: 'Auto', lista_id: 'L1', dia_cobro: 1, auto_cuenta: 'banco' }, { id: 'e', nombre: 'Moto', lista_id: 'L2', dia_cobro: 16 }],
    servicios: [{ persona_id: 'a', servicio: 'S', monto: 8500 }, { persona_id: 'b', servicio: 'S', monto: 15400 }, { persona_id: 'c', servicio: 'S', monto: 1 }, { persona_id: 'e', servicio: 'C', monto: 450000 }],
    pagos: [],
  };
  const P = A.planear(d, [av({ tipo: 'cobros', hora: '09:00:00' })], { ...sinNada, C }, ahora);
  expect(txt(P).slice(0, 4)).toEqual([
    '15/12 9:00 💰 2 cobros pendientes · $23.900 | Suscripciones: Monki $8.500, Isaac $15.400',
    '16/12 9:00 💰 2 cobros pendientes · $23.900 | Suscripciones: Monki $8.500, Isaac $15.400',
    '16/12 9:00 📅 1 pago por hacer · $450.000 | Deudas: Moto $450.000',
    '17/12 9:00 💰 2 cobros pendientes · $23.900 | Suscripciones: Monki $8.500, Isaac $15.400']);
});
