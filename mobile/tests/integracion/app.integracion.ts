/// <reference types="jest" />
/// <reference types="node" />
/**
 * La app contra una base COLBily de verdad (local): entra con los 2 pasos, lee como la web y
 * anota movimientos. Comprueba que lo guardado es EXACTAMENTE lo que guarda la web y que los
 * saldos (los calcula la base) cambian como deben.
 * Necesita: Postgres + Supabase Auth (:9999) + PostgREST (:3001) con sql/instalar.sql y un usuario con 2 pasos.
 */
import http from 'http';
import crypto from 'crypto';
import fs from 'fs';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { cargarDatos } from '../../src/data/cargar';
import { armar, guardarPlan, type Fila, type Formulario } from '../../src/data/anotar';
import { confirmar, crearBM, evaluar, tocar, type Pedido } from '../../src/core/billetes';
import type { Datos } from '../../src/data/tipos';
import { deudores } from '../../src/core/cuentas';
import { hoyISO } from '../../src/core/fechas';

const ANON = fs.readFileSync('/home/claude/stack/anon.key', 'utf8').trim();
const SECRETO = fs.readFileSync('/home/claude/stack/totp.secret', 'utf8').trim();
const PUERTO = 54321;

function totp(secret: string) {
  const ab = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = '';
  for (const c of secret.replace(/=+$/, '').toUpperCase()) bits += ab.indexOf(c).toString(2).padStart(5, '0');
  const key = Buffer.from(bits.match(/.{8}/g)!.map((b) => parseInt(b, 2)));
  const ctr = Buffer.alloc(8);
  ctr.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)));
  const h = crypto.createHmac('sha1', key).update(ctr).digest();
  const o = h[h.length - 1] & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, '0');
}

let srv: http.Server;
let sb: SupabaseClient;
beforeAll(async () => {
  // un "Supabase" local: /auth/v1 → Supabase Auth, /rest/v1 → PostgREST
  srv = http.createServer((req, res) => {
    const u = req.url || '';
    const [port, path] = u.startsWith('/auth/v1') ? [9999, u.slice(8)] : u.startsWith('/rest/v1') ? [3001, u.slice(8)] : [0, ''];
    if (!port) { res.writeHead(404).end(); return; }
    const p = http.request({ host: '127.0.0.1', port, path: path || '/', method: req.method, headers: req.headers }, (r) => {
      res.writeHead(r.statusCode || 500, r.headers); r.pipe(res);
    });
    req.pipe(p);
  });
  await new Promise<void>((ok) => srv.listen(PUERTO, ok));
  sb = createClient(`http://127.0.0.1:${PUERTO}`, ANON, { auth: { persistSession: false, autoRefreshToken: false } });
});
afterAll(async () => {
  await sb?.auth.signOut().catch(() => {});
  await new Promise((ok) => srv.close(ok));
});

const base = (): Formulario => ({
  tipo: 'gasto', kind: 'cta', selCta: ID.Bancolombia, selTc: ID['Tarjeta de crédito'], destino: ID.Nequi, selBol: '', selBolDest: '',
  categoria: null, monto: '', fecha: hoyISO(), nota: '', cuotas: { n: 1, fuente: null, tasa: '', valor: '' },
});

test('sin los 2 pasos la base no muestra nada; con el código, sí', async () => {
  const r = await sb.auth.signInWithPassword({ email: 'dueno@colbily.test', password: 'MiClaveSegura2026' });
  expect(r.error).toBeNull();
  const antes = await sb.from('cuentas').select('id');
  expect(antes.data ?? []).toHaveLength(0);
  const lf = await sb.auth.mfa.listFactors();
  const f = lf.data!.totp.find((x) => x.status === 'verified')!;
  const v = await sb.auth.mfa.challengeAndVerify({ factorId: f.id, code: totp(SECRETO) });
  expect(v.error).toBeNull();
  const aal = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
  expect(aal.data?.currentLevel).toBe('aal2');
});

const ID: Record<string, string> = {};
test('crea las cuentas como la web (guardar_cuenta) y carga lo mismo que la web', async () => {
  for (const [n, tipo, extra] of [
    ['Efectivo', 'efectivo', { p_billetes: { 50000: 2 } }], ['Bancolombia', 'virtual', { p_saldo: 1000000 }],
    ['Nequi', 'virtual', { p_saldo: 0 }], ['Tarjeta de crédito', 'tarjeta', { p_dia_corte: 15 }],
  ] as const) {
    const r = await sb.rpc('guardar_cuenta', { p_id: null, p_nombre: n, p_tipo: tipo, p_color: null, p_dia_corte: null, ...extra });
    expect(r.error).toBeNull();
    ID[n] = r.data as string;
  }
  const d = await cargarDatos(sb);
  expect(d.cuentas.map((k) => k.nombre)).toEqual(['Efectivo', 'Bancolombia', 'Nequi', 'Tarjeta de crédito']);
  expect(d.cuentas.find((k) => k.nombre === 'Efectivo')!.saldo).toBe(100000);
  expect(d.billeteras[ID.Efectivo]).toEqual({ 50000: 2 });
  expect(d.categorias.length).toBeGreaterThan(5);
  expect(d.apariencia.tema).toBe('principal');
  expect(d.version).toBe(5);
  expect(d.mes).toEqual({ total: 0, ultimo: null });
});

test('anotar: cada tipo guarda la fila de la web y la base mueve los saldos', async () => {
  let d = await cargarDatos(sb);
  const s = (n: string) => d.cuentas.find((k) => k.nombre === n)!;
  const cat = d.categorias.find((c) => c.tipo === 'gasto')!.nombre;
  const catI = d.categorias.find((c) => c.tipo === 'ingreso')!.nombre;
  expect(s('Bancolombia').saldo).toBe(1000000);

  const casos: { f: Partial<Formulario>; espera: () => void }[] = [
    { f: { tipo: 'gasto', categoria: cat, monto: '30000.5', nota: 'almuerzo' }, espera: () => expect(s('Bancolombia').saldo).toBe(969999.5) },
    { f: { tipo: 'ingreso', categoria: catI, monto: '50000.5' }, espera: () => expect(s('Bancolombia').saldo).toBe(1020000) },
    { f: { tipo: 'traslado', monto: '20000' }, espera: () => { expect(s('Bancolombia').saldo).toBe(1000000); expect(s('Nequi').saldo).toBe(20000); } },
    { f: { tipo: 'gasto', kind: 'tc', categoria: cat, monto: '1200000', cuotas: { n: 12, fuente: 'tasa', tasa: '1,9', valor: '' } },
      espera: () => expect(s('Tarjeta de crédito').total_pagar + s('Tarjeta de crédito').cuotas_futuras).toBeGreaterThan(1200000) },
    { f: { tipo: 'pago_tc', monto: '100000' }, espera: () => expect(s('Bancolombia').saldo).toBe(900000) },
  ];
  for (const c of casos) {
    const a = armar(d, { ...base(), ...c.f }, () => crypto.randomUUID());
    expect(a.ok).toBe(true);
    if (!a.ok) continue;
    expect(a.pedidos).toEqual([null]);
    await guardarPlan(sb, a.filas, a.partes);
    // lo guardado es exactamente la fila armada
    const { data } = await sb.from('movimientos').select('*').order('created_at', { ascending: false }).limit(1);
    igual(data![0], a.filas[0]);
    d = await cargarDatos(sb);
    c.espera();
  }
  expect(d.mes?.total).toBe(5);
});

const igual = (guardado: Record<string, unknown>, fila: Fila) => {
  for (const [k, v] of Object.entries(fila))
    expect([k, typeof v === 'number' ? Number(guardado[k]) : v && typeof v === 'object' ? JSON.parse(JSON.stringify(guardado[k])) : guardado[k]])
      .toEqual([k, v && typeof v === 'object' ? JSON.parse(JSON.stringify(v)) : v]);
};
/* lo que haría la persona en la hoja de billetes: acepta lo que se propone, o toca + / − */
const contar = (d: Datos, p: Pedido, toques: [Parameters<typeof tocar>[1], number, 1 | -1][] = []) => {
  let b = crearBM(d, p);
  for (const [lado, den, k] of toques) b = tocar(b, lado, den, k);
  const v = evaluar(b, (x) => x);
  expect(v.ok).toBe(true);
  return confirmar(b, v);
};
const ultimos = async (n: number) => (await sb.from('movimientos').select('*').order('created_at', { ascending: false }).limit(n)).data!;

test('efectivo con billetes: pago con uno de 50 mil y me devuelven 20 mil', async () => {
  let d = await cargarDatos(sb);
  const cat = d.categorias.find((c) => c.tipo === 'gasto')!.nombre;
  const a = armar(d, { ...base(), selCta: ID.Efectivo, categoria: cat, monto: '30000', nota: 'mercado' }, () => crypto.randomUUID());
  if (!a.ok) throw new Error(a.err);
  const r = contar(d, a.pedidos[0]!);
  expect(r).toEqual({ billetes: { 50000: -1, 20000: 1 }, monedas: 0, monedas_det: null });
  const fila = { ...a.filas[0], ...r };
  expect(await guardarPlan(sb, [fila], null)).toBe('Movimiento guardado correctamente');
  igual((await ultimos(1))[0], fila);
  d = await cargarDatos(sb);
  expect(d.cuentas.find((k) => k.id === ID.Efectivo)!.saldo).toBe(70000);
  expect(d.billeteras[ID.Efectivo]).toEqual({ 50000: 1, 20000: 1 });
});

test('efectivo con monedas que se pierden: me devuelven 500 en monedas', async () => {
  let d = await cargarDatos(sb);
  const cat = d.categorias.find((c) => c.tipo === 'gasto')!.nombre;
  const a = armar(d, { ...base(), selCta: ID.Efectivo, categoria: cat, monto: '19500' }, () => crypto.randomUUID());
  if (!a.ok) throw new Error(a.err);
  const r = contar(d, a.pedidos[0]!);          // paga con el de 20 mil; los 500 son monedas
  expect(r).toEqual({ billetes: { 20000: -1 }, monedas: 500, monedas_det: null });
  await guardarPlan(sb, [{ ...a.filas[0], ...r }], null);
  d = await cargarDatos(sb);
  expect(d.cuentas.find((k) => k.id === ID.Efectivo)!.saldo).toBe(50000);
  expect(d.billeteras[ID.Efectivo]).toEqual({ 50000: 1 });
});

test('de un efectivo a otro: pasan los mismos billetes', async () => {
  const n = await sb.rpc('guardar_cuenta', { p_id: null, p_nombre: 'Alcancía', p_tipo: 'efectivo', p_color: null, p_dia_corte: null });
  expect(n.error).toBeNull();
  ID['Alcancía'] = n.data as string;
  let d = await cargarDatos(sb);
  const a = armar(d, { ...base(), tipo: 'traslado', selCta: ID.Efectivo, destino: ID['Alcancía'], monto: '50000' }, () => crypto.randomUUID());
  if (!a.ok) throw new Error(a.err);
  expect(a.pedidos[0]).toMatchObject({ exacto: true, destino: ID['Alcancía'] });
  const r = contar(d, a.pedidos[0]!);          // ya viene propuesto: el de 50 mil
  expect(r).toEqual({ billetes: { 50000: -1 }, monedas: 0, monedas_det: null });
  await guardarPlan(sb, [{ ...a.filas[0], ...r }], null);
  d = await cargarDatos(sb);
  expect(d.billeteras[ID.Efectivo] ?? {}).toEqual({});
  expect(d.billeteras[ID['Alcancía']]).toEqual({ 50000: 1 });
  expect(d.cuentas.find((k) => k.id === ID['Alcancía'])!.saldo).toBe(50000);
});

test('dividido en varias categorías: guarda las partes (y si fallan, no queda nada a medias)', async () => {
  let d = await cargarDatos(sb);
  const [c1, c2] = d.categorias.filter((c) => c.tipo === 'gasto').map((c) => c.nombre);
  const cI = d.categorias.find((c) => c.tipo === 'ingreso')!.nombre;
  const antes = d.cuentas.find((k) => k.id === ID.Bancolombia)!.saldo;
  const f = { ...base(), categoria: c1, dividir: [{ categoria: c1, monto: '12000', nota: '' }, { categoria: c2, monto: '30000.25', nota: 'Claro' }] };
  const a = armar(d, f, () => crypto.randomUUID());
  if (!a.ok) throw new Error(a.err);
  expect(await guardarPlan(sb, a.filas, a.partes)).toBe('Movimiento guardado, dividido en 2 categorías');
  const m = (await ultimos(1))[0];
  igual(m, a.filas[0]);
  expect(m.categoria).toBe(c2);
  const { data: ps } = await sb.from('movimiento_partes').select('categoria,monto,nota').eq('movimiento_id', m.id).order('orden');
  expect(ps!.map((p) => ({ ...p, monto: Number(p.monto) }))).toEqual([{ categoria: c1, monto: 12000, nota: null }, { categoria: c2, monto: 30000.25, nota: 'Claro' }]);
  d = await cargarDatos(sb);
  expect(d.cuentas.find((k) => k.id === ID.Bancolombia)!.saldo).toBe(antes - 42000.25);

  // una parte con una categoría de ingresos: la base no la acepta y el movimiento se quita
  const total = (await sb.from('movimientos').select('id', { count: 'exact', head: true })).count;
  const b = armar(d, { ...f, dividir: [{ categoria: c1, monto: '1000', nota: '' }, { categoria: cI, monto: '2000', nota: '' }] }, () => crypto.randomUUID());
  if (!b.ok) throw new Error(b.err);
  await expect(guardarPlan(sb, b.filas, b.partes)).rejects.toThrow(/^No se guardó: .*no es de gastos/);
  expect((await sb.from('movimientos').select('id', { count: 'exact', head: true })).count).toBe(total);
});

test('pagado con varias carteras: un movimiento por cartera, el efectivo con sus billetes', async () => {
  let d = await cargarDatos(sb);
  const cat = d.categorias.find((c) => c.tipo === 'gasto')!.nombre;
  const s = (id: string) => d.cuentas.find((k) => k.id === id)!.saldo;
  const antes = { b: s(ID.Bancolombia), n: s(ID.Nequi), a: s(ID['Alcancía']) };
  const a = armar(d, { ...base(), categoria: cat, monto: '100000', nota: 'regalo',
    varias: [{ cuenta: ID['Alcancía'], monto: '50000' }, { cuenta: ID.Nequi, monto: '5000' }] }, () => crypto.randomUUID());
  if (!a.ok) throw new Error(a.err);
  expect(a.pedidos.map(Boolean)).toEqual([false, true, false]);
  const filas = a.filas.map((x) => ({ ...x }));
  Object.assign(filas[1], contar(d, a.pedidos[1]!));
  expect(filas[1]).toMatchObject({ billetes: { 50000: -1 }, monedas: 0, monedas_det: null });
  expect(await guardarPlan(sb, filas, null)).toBe('Movimiento guardado, pagado con 3 carteras');
  const g = await ultimos(3);
  expect(new Set(g.map((x) => x.pago_grupo)).size).toBe(1);
  expect(g.map((x) => Number(x.monto)).sort((x, y) => x - y)).toEqual([5000, 45000, 50000]);
  d = await cargarDatos(sb);
  expect([s(ID.Bancolombia), s(ID.Nequi), s(ID['Alcancía'])]).toEqual([antes.b - 45000, antes.n - 5000, antes.a - 50000]);
  expect(d.billeteras[ID['Alcancía']] ?? {}).toEqual({});
});

test('la paleta se guarda en la base (la web la lee de ahí)', async () => {
  expect((await sb.from('config').update({ tema: 'cyberpunk' }).eq('id', 1)).error).toBeNull();
  expect((await cargarDatos(sb)).apariencia.tema).toBe('cyberpunk');
  await sb.from('config').update({ tema: 'principal' }).eq('id', 1);
});

test('te deben: lo mismo que la web', async () => {
  await sb.from('prestamos').insert([{ persona: 'Hannah', monto: 30000 }, { persona: 'hannah ', monto: 10000 }, { persona: 'Sophia Artes', monto: 1325000 }]);
  const { data } = await sb.from('prestamos').select('id').eq('persona', 'Sophia Artes');
  await sb.from('prestamo_pagos').insert({ prestamo_id: data![0].id, monto: 500000 });
  expect(deudores(await cargarDatos(sb))).toEqual([
    { nombre: 'Sophia Artes', saldo: 825000, n: 1 },
    { nombre: 'Hannah', saldo: 40000, n: 2 },
  ]);
});
