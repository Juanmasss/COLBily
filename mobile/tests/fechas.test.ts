/// <reference types="jest" />
import { fechaCorta, fechaLarga, fcorte, finMes, iniMes, saludo, sumarDias } from '../src/core/fechas';

test('fechas como la web', () => {
  expect(iniMes(2026, 11)).toBe('2026-12-01');
  expect(finMes(2026, 1)).toBe('2026-02-28');
  expect(fcorte('2026-12-05')).toBe('5 dic');
  expect(fechaLarga(new Date(2026, 11, 14))).toBe('lunes, 14 de diciembre');
  expect(saludo(new Date(2026, 11, 14, 9))).toBe('Buenos días');
  expect(saludo(new Date(2026, 11, 14, 20))).toBe('Buenas noches');
  expect(sumarDias('2026-03-01', -1)).toBe('2026-02-28');
  expect(fechaCorta('2026-12-13', '2026-12-14')).toBe('Ayer');
  expect(fechaCorta('2026-12-08', '2026-12-14')).toBe('mar 8 dic');
});
