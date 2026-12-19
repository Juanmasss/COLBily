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
import * as E from '../../src/core/editar';
import { filaEditada } from '../../src/core/editar';
import { paramsDe, filtroVacio } from '../../src/core/buscar';
import { filasDetalle, avisoBorrar } from '../../src/core/detalle';
import { partesDe, agrupar } from '../../src/core/movs';
import * as A from '../../src/core/admin';
import * as K from '../../src/core/cobros';
import * as KD from '../../src/data/cobros';
import * as P from '../../src/core/prestamos';
import * as PD from '../../src/data/prestamos';
import * as AD from '../../src/data/admin';
import * as X from '../../src/core/datos';
import * as XD from '../../src/data/datos';
import * as AV from '../../src/core/avisos';
import * as AVD from '../../src/data/avisos';
import * as DX from '../../src/core/descarga';
import * as CT from '../../src/core/categorias';
import * as CTD from '../../src/data/categorias';
import * as APD from '../../src/data/apariencia';
import { buscarMovs, borrarMov, guardarEdicion, partesPago, traerMov } from '../../src/data/movimientos';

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

/* ---------------- Movimientos: buscar, detalle, editar y borrar ---------------- */
const editar = async (d: Datos, id: string, cambio: (e: E.Edicion) => Partial<E.Edicion>, contarB = true) => {
  const x = (await traerMov(sb, id))!;
  let e = E.vistaEdicion(d, E.abrirEdicion(d, x)).e;
  e = E.vistaEdicion(d, { ...e, ...cambio(e) }).e;
  const n = filaEditada(d, e);
  expect(E.validarEdicion(d, e, n)).toBeNull();
  let { n: fila, pedido } = E.billetesEdicion(d, x, n, d.anclas);
  if (pedido) { expect(contarB).toBe(true); fila = { ...fila, ...contar(d, pedido) }; }
  const viejas = partesDe(x).map((p) => ({ categoria: p.categoria, monto: Number(p.monto), nota: p.nota || null }));
  const dp = (fila.tipo === 'gasto' || fila.tipo === 'ingreso') && e.dividir ? E.datosPartes(e.dividir) : null;
  const nuevas = dp && dp.ok ? dp.partes : [];
  await guardarEdicion(sb, x, fila, nuevas, viejas, E.firmaPartes(nuevas) !== E.firmaPartes(viejas) || (fila.tipo !== x.tipo && viejas.length > 0));
  return { x, fila, pedido };
};

test('buscar: los mismos filtros de la web (texto, categoría con su parte, cuentas)', async () => {
  const d = await cargarDatos(sb);
  const r = await buscarMovs(sb, paramsDe({ ...filtroVacio(), texto: 'MERCADO' }), 5, 0);
  expect(r.filas.map((x) => x.nota)).toContain('mercado');   // busca en la nota y en la categoría, sin tildes ni mayúsculas
  const [, c2] = d.categorias.filter((c) => c.tipo === 'gasto').map((c) => c.nombre);
  const rc = await buscarMovs(sb, paramsDe({ ...filtroVacio(), categoria: c2, texto: 'claro' }), null, 0);
  expect(rc.filas.map((x) => Number(x.monto_cat))).toEqual([30000.25]);
  const rg = await buscarMovs(sb, paramsDe({ ...filtroVacio(), texto: 'regalo' }), 5, 0);
  expect(rg.total).toBe(1);                                   // un pago con 3 carteras cuenta como uno
  expect(agrupar(rg.filas)).toHaveLength(1);
});

test('editar un gasto del banco: cambia monto y nota, y el saldo', async () => {
  let d = await cargarDatos(sb);
  const antes = d.cuentas.find((k) => k.id === ID.Bancolombia)!.saldo;
  const { data } = await sb.from('movimientos').select('id').eq('nota', 'almuerzo').single();
  const { fila, pedido } = await editar(d, data!.id, () => ({ monto: '25000', nota: 'almuerzo con Juanes' }));
  expect(pedido).toBeNull();
  igual((await traerMov(sb, data!.id)) as unknown as Record<string, unknown>, fila as unknown as Fila);
  d = await cargarDatos(sb);
  expect(d.cuentas.find((k) => k.id === ID.Bancolombia)!.saldo).toBe(antes + 5000.5);
});

test('editar en efectivo: pregunta los billetes otra vez con la billetera sin ese movimiento', async () => {
  let d = await cargarDatos(sb);
  const cI = d.categorias.find((c) => c.tipo === 'ingreso')!.nombre;
  const a = armar(d, { ...base(), tipo: 'ingreso', selCta: ID.Efectivo, categoria: cI, monto: '100000', nota: 'venta' }, () => crypto.randomUUID());
  if (!a.ok) throw new Error(a.err);
  await guardarPlan(sb, [{ ...a.filas[0], ...contar(d, a.pedidos[0]!) }], null);
  d = await cargarDatos(sb);
  expect(d.billeteras[ID.Efectivo]).toEqual({ 100000: 1 });
  const id = (await ultimos(1))[0].id;
  const r = await editar(d, id, () => ({ monto: '120000' }));
  expect(r.pedido).toMatchObject({ modo: 'ingreso', dir: 1, monto: 120000, base: { 100000: 0 }, sub: 'venta · editado' });
  d = await cargarDatos(sb);
  expect(d.billeteras[ID.Efectivo]).toEqual({ 100000: 1, 20000: 1 });
  expect(d.cuentas.find((k) => k.id === ID.Efectivo)!.saldo).toBe(120000);
  /* a otra cuenta: los billetes se borran y el efectivo vuelve a como estaba */
  const r2 = await editar(d, id, () => ({ cta: ID.Nequi }));
  expect(r2.fila).toMatchObject({ cuenta: ID.Nequi, billetes: null, monedas: 0, monedas_det: null });
  d = await cargarDatos(sb);
  expect(d.billeteras[ID.Efectivo] ?? {}).toEqual({});
});

test('editar las partes; si la base no las acepta, todo vuelve a como estaba', async () => {
  let d = await cargarDatos(sb);
  const { data } = await sb.from('movimiento_partes').select('movimiento_id').eq('nota', 'Claro').single();
  const id = data!.movimiento_id as string;
  const [c1, c2, c3] = d.categorias.filter((c) => c.tipo === 'gasto').map((c) => c.nombre);
  await editar(d, id, (e) => ({ dividir: [...e.dividir!, { k: 99, categoria: c3, monto: '7999.75', nota: 'extra' }] }));
  let x = (await traerMov(sb, id))!;
  expect(Number(x.monto)).toBe(50000);
  expect(partesDe(x).map((p) => [p.categoria, Number(p.monto), p.nota])).toEqual([[c1, 12000, null], [c2, 30000.25, 'Claro'], [c3, 7999.75, 'extra']]);
  /* una categoría de ingresos en un gasto (la pantalla no la deja escoger; aquí se fuerza): la base no la acepta y no se guarda nada */
  d = await cargarDatos(sb);
  const cI = d.categorias.find((c) => c.tipo === 'ingreso')!.nombre;
  const x0 = (await traerMov(sb, id))!;
  const viejas = partesDe(x0).map((p) => ({ categoria: p.categoria, monto: Number(p.monto), nota: p.nota || null }));
  const nuevas = viejas.map((p, i) => (i === 0 ? { ...p, categoria: cI, monto: 13000 } : p));
  const n = { ...filaEditada(d, E.vistaEdicion(d, E.abrirEdicion(d, x0)).e), nota: 'cambio', monto: 51000 };
  await expect(guardarEdicion(sb, x0, n, nuevas, viejas, true)).rejects.toThrow(/^No se guardó: .*no es de gastos/);
  x = (await traerMov(sb, id))!;
  expect(Number(x.monto)).toBe(50000);
  expect(x.nota).toBeNull();
  expect(partesDe(x)).toHaveLength(3);
});

test('detalle: las filas de la web (cuotas, carteras, billetes) y borrar un pago entero', async () => {
  const d = await cargarDatos(sb);
  const { data: tc } = await sb.from('movimientos').select('id').eq('cuenta', ID['Tarjeta de crédito']).eq('tipo', 'gasto').single();
  const fx = filasDetalle(d, (await traerMov(sb, tc!.id))!, null, null);
  expect(fx.find((f) => f.k === 'Cuotas')!.v).toMatch(/^12 de \$\d/);
  expect(fx.find((f) => f.k === 'De dónde salió')!.v).toBe('Lo anotaste tú');
  const { data: g } = await sb.from('movimientos').select('id,pago_grupo').eq('nota', 'regalo').limit(1);
  const grupo = (await partesPago(sb, g![0].pago_grupo))!;
  const x = grupo.find((r) => r.billetes)!;
  const fg = filasDetalle(d, x, grupo, null);
  expect(fg.find((f) => f.k === 'Pagado con 3 carteras')!.lineas!.map((l) => l.der)).toEqual(['$50.000', '$45.000', '$5.000']);
  expect(fg.find((f) => f.k === 'Pagaste con')!.billetes).toEqual({ b: { 50000: 1 }, m: {} });
  const ab = avisoBorrar(d, x, grupo, null);
  expect(ab).toEqual({ grupo: true, aviso: '¿Borrar este pago? Se borran sus 3 partes (Alcancía, Bancolombia, Nequi) y cada cartera vuelve a como estaba.' });
  await borrarMov(sb, x, true, false);
  expect((await sb.from('movimientos').select('id').eq('pago_grupo', g![0].pago_grupo)).data).toEqual([]);
});

/* ---------------- Cuentas, bolsillos y cuadrar ---------------- */
test('cuentas: crear (con intereses, monedas y día de pago), ordenar, papelera y recuperar', async () => {
  let d = await cargarDatos(sb);
  await AD.contarMonedas(sb, true);
  d = await cargarDatos(sb);
  expect(d.contarMonedas).toBe(true);
  const plan = <T,>(r: T) => { if (!(r as { ok: boolean }).ok) throw new Error((r as unknown as { err: string }).err); return r as Extract<T, { ok: true }>; };
  const v = A.abrirCuenta(d, null, 'virtual');
  const idV = await AD.guardarCuenta(sb, plan(A.planCuenta(d, { ...v, nombre: 'Davibank', saldo: '250000.5', int: { ...v.int, on: true, tasa: '9,5', per: 'anio', liq: 'mensual' } })), null);
  const e = A.abrirCuenta(d, null, 'efectivo');
  const idE = await AD.guardarCuenta(sb, plan(A.planCuenta(d, { ...e, nombre: 'Caja menor', bill: { 20000: 2 }, mon: { on: true, cnt: { 500: 3 } } })), null);
  const t = A.abrirCuenta(d, null, 'tarjeta');
  const idT = await AD.guardarCuenta(sb, plan(A.planCuenta(d, { ...t, nombre: 'Nu', corte: '7', pago: 31 })), null);
  d = await cargarDatos(sb);
  const c = (id: string) => d.cuentas.find((k) => k.id === id)!;
  expect([c(idV).saldo, c(idV).interes_tasa, c(idV).interes_periodo, c(idV).interes_liquida]).toEqual([250000.5, 9.5, 'anio', 'mensual']);
  expect([c(idE).saldo, d.billeteras[idE], d.monederos[idE], c(idE).guarda_monedas]).toEqual([41500, { 20000: 2 }, { 500: 3 }, true]);
  expect([c(idT).tipo, c(idT).dia_corte, c(idT).dia_pago]).toEqual(['tarjeta', 7, 31]);
  /* renombrar: no toca los movimientos (guardan el id) */
  await AD.guardarCuenta(sb, plan(A.planCuenta(d, { ...A.abrirCuenta(d, idV), nombre: 'Davivienda' })), idV);
  /* ordenar */
  const ids = d.cuentas.filter((k) => !k.borrada && k.tipo !== 'tarjeta').map((k) => k.id).reverse();
  await AD.ordenarCuentas(sb, ids);
  d = await cargarDatos(sb);
  expect(d.cuentas.filter((k) => !k.borrada && k.tipo !== 'tarjeta').map((k) => k.id)).toEqual(ids);
  expect(c(idV).nombre).toBe('Davivienda');
  /* papelera y vuelta */
  await AD.borrarCuenta(sb, idE);
  d = await cargarDatos(sb);
  expect(c(idE).borrada).toBe(true);
  await AD.restaurarCuenta(sb, idE);
  d = await cargarDatos(sb);
  expect(c(idE).borrada).toBe(false);
  ID.Davivienda = idV; ID['Caja menor'] = idE;
});

test('bolsillos: crear con plata, pasar entre ellos, papelera y recuperar', async () => {
  let d = await cargarDatos(sb);
  const c = ID.Davivienda;
  const ok = <T,>(r: T) => r as Extract<T, { ok: true }>;
  await AD.guardarBolsillo(sb, ok(A.planBolsillo(d, { id: null, cuenta: c, nombre: 'Viaje', icono: '✈️', monto: '100000' })));
  await AD.guardarBolsillo(sb, ok(A.planBolsillo(d, { id: null, cuenta: c, nombre: 'Casa', icono: '🏠', monto: '' })));
  d = await cargarDatos(sb);
  const [viaje, casa] = ['Viaje', 'Casa'].map((n) => d.bolsillos.find((b) => b.nombre === n && b.cuenta === c)!);
  expect([viaje.saldo, casa.saldo, A.billetera(d, c).sinDividir]).toEqual([100000, 0, 150000.5]);
  await AD.pasarPlata(sb, ok(A.planPasar(d, { c, desde: viaje.id, hacia: casa.id, monto: '40000' })));
  d = await cargarDatos(sb);
  expect(A.billetera(d, c).bolsillos.map((b) => [b.nombre, b.saldo])).toEqual([['Viaje', 60000], ['Casa', 40000]]);
  expect(A.planPasar(d, { c, desde: casa.id, hacia: viaje.id, monto: '40001' })).toEqual({ ok: false, err: 'No alcanza: 🏠 Casa tiene $40.000' });
  await AD.borrarBolsillo(sb, casa.id);
  d = await cargarDatos(sb);
  expect(A.billetera(d, c).sinDividir).toBe(190000.5);                     // la plata vuelve a sin dividir
  expect(d.cuentas.find((k) => k.id === c)!.saldo).toBe(250000.5);           // el saldo no cambia
  await AD.restaurarBolsillo(sb, casa.id);
  d = await cargarDatos(sb);
  expect(A.billetera(d, c).bolsillos.map((b) => b.nombre)).toEqual(['Viaje', 'Casa']);
});

test('cuadrar: queda mostrando exactamente lo que hay de verdad', async () => {
  let d = await cargarDatos(sb);
  const ini = A.cuadrarInicial(d);
  const ajb = { ...ini.ajb, [ID['Caja menor']]: { 50000: 1, 10000: 3 } };
  const ajm = { ...ini.ajm, [ID['Caja menor']]: { 1000: 1, 200: 2 } };
  const saldos = { ...ini.saldos, [ID.Bancolombia]: '777777.77', [ID.Nequi]: '' };
  const nequiAntes = d.cuentas.find((k) => k.id === ID.Nequi)!.saldo;
  await AD.cuadrar(sb, A.planCuadrar(d, ajb, ajm, saldos));
  d = await cargarDatos(sb);
  const s = (id: string) => d.cuentas.find((k) => k.id === id)!.saldo;
  expect(s(ID.Bancolombia)).toBe(777777.77);
  expect(s(ID.Nequi)).toBe(nequiAntes);                                       // vacío = no se tocó
  expect(s(ID['Caja menor'])).toBe(81400);                                    // billetes + monedas contados
  expect(d.billeteras[ID['Caja menor']]).toEqual({ 50000: 1, 10000: 3 });
  expect(d.monederos[ID['Caja menor']]).toEqual({ 1000: 1, 200: 2 });
  expect(A.billetera(d, ID['Caja menor']).aviso).toBeNull();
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

/* ---------------- Cobros ---------------- */
test('cobros: lista, grupo, persona, marcar pagado (banco y efectivo), varios meses, quitar y papelera', async () => {
  const lid = await KD.guardarLista(sb, { p_id: null, p_nombre: 'Suscripciones prueba', p_tipo: 'ingreso', p_categoria: null, p_icono: '📺' });
  let C = await KD.cargarCobros(sb);
  let d = await cargarDatos(sb);
  const l = K.listaDe(C, lid)!;
  expect(l).toMatchObject({ nombre: 'Suscripciones prueba', tipo: 'ingreso' });
  const g = K.planGrupo({ id: null, lista: lid!, nombre: '', dia: 5, miembros: [] });
  if (!g.ok) throw new Error(g.err);
  expect(g.args.p_nombre).toBe('Día 5 del mes');
  await KD.guardarGrupo(sb, g.args);
  C = await KD.cargarCobros(sb);
  const mk = K.mesKey(new Date());
  const nueva = (nombre: string, monto: string) => {
    const f = K.abrirPersona(d, C, null, K.listaDe(C, lid)!, mk);
    return K.planPersona(d, C, { ...f, nombre, svc: [{ k: 1, servicio: 'Spotify', monto }] }, hoyISO());
  };
  for (const [n, m] of [['Monki', '8500'], ['Hermano', '9000']] as const) {
    const pl = nueva(n, m); if (!pl.ok) throw new Error(pl.err);
    await KD.guardarPersona(sb, null, pl.rpc, pl.cambios, pl.auto);
  }
  C = await KD.cargarCobros(sb);
  const [monki, hermano] = ['Monki', 'Hermano'].map((n) => C.personas.find((p) => p.nombre === n && p.lista_id === lid)!);
  expect(K.grupoDe(C, monki)?.nombre).toBe('Día 1 del mes');        // la lista nueva trae su grupo del día 1, y va de primero
  expect(K.vistaCobros(d, C, K.listaDe(C, lid)!, mk).prog).toBe('0/2');
  /* Monki paga al banco */
  const f1 = K.abrirCobro(d, C, monki, [mk]);
  const p1 = K.planCobro(d, C, monki, [mk], { ...f1, cuenta: ID.Bancolombia });
  if (!p1.ok) throw new Error(p1.err);
  const antes = d.cuentas.find((k) => k.id === ID.Bancolombia)!.saldo;
  await KD.guardarCobro(sb, { ...p1.fila, billetes: null, monedas: 0, monedas_det: null }, p1.pagos);
  /* Hermano paga 3 meses en efectivo, con billetes */
  const meses = K.mesesMulti(C, hermano.id, mk, 3);
  const p2 = K.planCobro(d, C, hermano, meses, { ...K.abrirCobro(d, C, hermano, meses), cuenta: ID.Efectivo });
  if (!p2.ok) throw new Error(p2.err);
  expect(p2.total).toBe(27000);
  const din = contar(d, { modo: 'ingreso', dir: 1, monto: p2.total, caja: ID.Efectivo, exacto: false, destino: null, titulo: p2.titulo, sub: p2.sub });
  await KD.guardarCobro(sb, { ...p2.fila, ...din }, p2.pagos);
  C = await KD.cargarCobros(sb); d = await cargarDatos(sb);
  expect(d.cuentas.find((k) => k.id === ID.Bancolombia)!.saldo).toBe(antes + 8500);
  const v = K.vistaCobros(d, C, K.listaDe(C, lid)!, mk);
  expect(v.prog).toBe('2/2');
  expect(v.secciones.flatMap((s) => s.filas).find((f) => f.p.id === hermano.id)!.sub).toBe('Spotify · 3 meses juntos');
  const { data: mv } = await sb.from('movimientos').select('*').eq('nota', String(p2.fila.nota)).single();
  expect([Number(mv!.monto), mv!.categoria, mv!.billetes]).toEqual([27000, 'Otro ingreso', din.billetes ? JSON.parse(JSON.stringify(din.billetes)) : null]);
  /* quitar el de varios meses: se van los 3 meses y el movimiento */
  const { ex, aviso } = K.avisoQuitar(C, hermano, mk);
  expect(aviso).toMatch(/^Este pago cubrió 3 meses/);
  await KD.quitarCobro(sb, ex);
  C = await KD.cargarCobros(sb);
  expect(C.pagos.filter((x) => x.persona_id === hermano.id)).toEqual([]);
  expect((await sb.from('movimientos').select('id').eq('id', mv!.id)).data).toEqual([]);
  /* quitar a Monki de aquí en adelante: ya pagó este mes, así que se va el que sigue */
  const b = K.bajaDe(C, monki);
  expect(b.baja).toBe(K.mesSig(mk));
  await KD.quitarPersona(sb, monki.id, b.baja);
  /* papelera de la lista y vuelta */
  await KD.borrarLista(sb, lid!);
  C = await KD.cargarCobros(sb);
  expect(K.listasAct(C).some((x) => x.id === lid)).toBe(false);
  await KD.restaurarLista(sb, lid!);
  C = await KD.cargarCobros(sb);
  expect(K.listasAct(C).some((x) => x.id === lid)).toBe(true);
  expect(C.pagos.filter((x) => x.persona_id === monki.id)).toHaveLength(1);   // sus pagos siguen
});

/* ---------------- Préstamos ---------------- */
test('préstamos: prestar (banco, efectivo con billetes y deuda sin plata), abono, pago con regalo, quitar y borrar', async () => {
  let d = await cargarDatos(sb);
  const s = (id: string) => d.cuentas.find((k) => k.id === id)!.saldo;
  const banco0 = s(ID.Bancolombia);
  const hannah = () => P.deudoresD(d).find((x) => P.clavePer(x.nombre) === 'hannah') ?? { saldo: 0, n: 0 };
  const h0 = hannah();
  const v1 = P.validarPrestamo({ persona: 'Hannah', monto: '30000', fecha: hoyISO(), nota: 'almuerzo', de: ID.Bancolombia });
  if (!v1.ok) throw new Error(v1.err);
  await PD.guardarPrestamo(sb, d, { ...v1, cq: { cuotas: null, cuota_valor: null, tasa_mensual: null } });
  d = await cargarDatos(sb);
  const v2 = P.validarPrestamo({ persona: ' hannah ', monto: '20000', fecha: hoyISO(), nota: '', de: 'nada' });
  if (!v2.ok) throw new Error(v2.err);
  await PD.guardarPrestamo(sb, d, { ...v2, cq: { cuotas: null, cuota_valor: null, tasa_mensual: null } });
  d = await cargarDatos(sb);
  expect(s(ID.Bancolombia)).toBe(banco0 - 30000);
  expect(hannah()).toMatchObject({ saldo: h0.saldo + 50000, n: h0.n + 2 });
  expect(P.persAct(d).filter((x) => P.clavePer(x.nombre) === 'hannah')).toHaveLength(1);   // una sola persona, sin importar mayúsculas
  const { data: mvP } = await sb.from('movimientos').select('*').eq('nota', 'Préstamo a Hannah · almuerzo').single();
  expect([mvP!.tipo, mvP!.categoria, Number(mvP!.monto)]).toEqual(['gasto', 'Préstamos', 30000]);
  const pr = d.prestamos!.find((p) => p.nota === 'almuerzo')!;
  expect(pr.movimiento_id).toBe(mvP!.id);
  /* abono en efectivo: con billetes, categoría Abonos */
  let f = { ...P.abrirPago(d, pr, 'abono', hoyISO()), monto: '10000', a: ID.Efectivo };
  let val = P.validarPago(d, pr, f); if (!val.ok) throw new Error(val.err);
  const din = contar(d, { modo: 'ingreso', dir: 1, monto: val.monto, caja: ID.Efectivo, exacto: false, destino: null, titulo: val.titulo, sub: '' });
  await PD.guardarPago(sb, d, pr, val, din);
  d = await cargarDatos(sb);
  const { data: mvA } = await sb.from('movimientos').select('*').eq('categoria', 'Abonos').single();
  expect([mvA!.nota, Number(mvA!.monto), mvA!.billetes]).toEqual(['Abono de Hannah al préstamo: almuerzo · quedan $20.000', 10000, { 10000: 1 }]);
  /* pagó todo, con menos, y le regalo lo que falta */
  const pr2 = d.prestamos!.find((p) => p.id === pr.id)!;
  f = { ...P.abrirPago(d, pr2, 'pago', hoyISO()), monto: '15000', a: ID.Nequi, falta: 'regalo' };
  val = P.validarPago(d, pr2, f); if (!val.ok) throw new Error(val.err);
  expect(val.perdon).toBe(5000);
  await PD.guardarPago(sb, d, pr2, val);
  d = await cargarDatos(sb);
  const pr3 = d.prestamos!.find((p) => p.id === pr.id)!;
  expect([P.pSaldoD(d, pr3), Number(pr3.perdonado)]).toEqual([0, 5000]);
  expect((await sb.from('movimientos').select('categoria,nota').eq('nota', 'Hannah pagó el préstamo: almuerzo').single()).data).toEqual({ categoria: 'Préstamos que me pagan', nota: 'Hannah pagó el préstamo: almuerzo' });
  expect(hannah()).toMatchObject({ saldo: h0.saldo + 20000, n: h0.n + 1 });
  /* quitar un pago: vuelve a deber, el movimiento se queda */
  const det = P.detallePrestamo(d, pr3);
  expect(det.pagos.map((x) => x.texto.split(' · ').slice(1))).toEqual([['Efectivo', 'abono', 'quedaban $20.000'], ['Nequi', 'abono', 'quedaban $5.000']]);   // como la web: lo regalado no cuenta en «quedaban»
  await PD.quitarPago(sb, det.pagos[0].id);
  d = await cargarDatos(sb);
  expect(P.pSaldoD(d, d.prestamos!.find((p) => p.id === pr.id)!)).toBe(10000);   // 30.000 − 15.000 − 5.000 regalado
  expect((await sb.from('movimientos').select('id').eq('id', mvA!.id)).data).toHaveLength(1);
  /* borrar el préstamo: sus movimientos se quedan */
  await PD.borrarPrestamo(sb, pr.id);
  d = await cargarDatos(sb);
  expect(d.prestamos!.some((p) => p.id === pr.id)).toBe(false);
  expect((await sb.from('movimientos').select('id').eq('id', mvP!.id)).data).toHaveLength(1);
});

/* ---------------- Datos, Excel y avisos ---------------- */
test('datos: el mes y en el tiempo salen de la base y se arman sin errores', async () => {
  const d = await cargarDatos(sb);
  const h = new Date(), P: X.Periodo = { modo: 'mes', y: h.getFullYear(), m: h.getMonth() };
  const [a, b] = X.rango(P);
  const r = await XD.datosDe(sb, X.claveP(P), a, b, 'v1');
  const K = X.kpis(d, r, P, hoyISO());
  expect(K[0].k).toBe('Entró');
  expect(Number(r.resumen.movimientos)).toBeGreaterThan(0);
  expect(X.donaGasto(d, r, ['#111111', '#222222', '#333333', '#444444', '#555555', '#666666'], '#999999').reduce((s2, x) => s2 + x.total, 0)).toBe(Number(r.resumen.gastos) || X.donaGasto(d, r, ['#1'], '#9').reduce((s2, x) => s2 + x.total, 0));
  const E = await XD.cargarEvo(sb);
  const S = X.serieEvo(E, 'mes');
  expect(Array.isArray(E.meses) && Array.isArray(E.cats) && Array.isArray(E.ctas)).toBe(true);
  if (S.length) expect(X.tablaEvo(S)!.filas[0].largo).toMatch(/ de \d{4}$/); else expect(X.tablaEvo(S)).toBeNull();
  expect(await XD.primerAnio(sb)).toBeLessThanOrEqual(h.getFullYear());
});

test('excel: los movimientos de la base se pasan a filas del archivo (los divididos, una fila por categoría)', async () => {
  const d = await cargarDatos(sb);
  const r = await buscarMovs(sb, paramsDe(filtroVacio()), null, 0);
  const G = DX.gruposDe(d, r.filas);
  const con = r.filas.flatMap((x) => DX.planoExcel(d, x, true, G)), sin = r.filas.flatMap((x) => DX.planoExcel(d, x, false, G));
  expect(sin.length).toBe(r.filas.length);
  expect(con.length).toBeGreaterThan(sin.length);            // hay un dividido
  expect(con.every((f) => typeof f.cuenta === 'string' && !String(f.cuenta).startsWith('c_'))).toBe(true);
});

test('avisos: crear, prender y apagar, marcar listo (también para la web) y borrar sin tocar movimientos', async () => {
  const antes = (await sb.from('movimientos').select('id', { count: 'exact', head: true })).count;
  await AVD.guardarAviso(sb, null, { titulo: 'Pagar la moto', nota: 'Link: https://x', cada: 'mes', dia: 31, hora: '20:00', repetir_min: 60 }, 50);
  let { avisos } = await AVD.cargarAvisos(sb);
  const r = avisos.find((a) => a.titulo === 'Pagar la moto')!;
  expect(r).toMatchObject({ tipo: 'recordatorio', activo: true, dia: 31, repetir_min: 60 });
  expect(AV.subAviso(r, await cargarDatos(sb))).toBe('El último día de cada mes, 8:00 p. m. · se repite cada hora · con nota');
  await AVD.prender(sb, r.id, false);
  ({ avisos } = await AVD.cargarAvisos(sb));
  expect(avisos.find((a) => a.id === r.id)!.activo).toBe(false);
  /* listo desde el teléfono: queda en aviso_envios con su clave, así la web tampoco lo manda */
  await AVD.marcarListo(sb, { aviso_id: r.id, clave: '2026-12-31', titulo: 'Pagar la moto', cuerpo: 'Link: https://x' });
  expect((await AVD.listos(sb)).has(`${r.id}|2026-12-31`)).toBe(true);
  await AVD.marcarListo(sb, { aviso_id: r.id, clave: '2026-12-31', titulo: 'Pagar la moto', cuerpo: null });   // dos veces no falla
  await AVD.borrarAviso(sb, r.id);
  ({ avisos } = await AVD.cargarAvisos(sb));
  expect(avisos.some((a) => a.id === r.id)).toBe(false);
  expect((await sb.from('movimientos').select('id', { count: 'exact', head: true })).count).toBe(antes);
  /* el plan con los avisos de la app que trae la base */
  const d = await cargarDatos(sb);
  const P = AV.planear(d, avisos, { C: await KD.cargarCobros(sb), anotadoHoy: await AVD.anotadoHoy(sb), listos: new Set() });
  expect(P.length).toBeLessThanOrEqual(60);
  expect(P.every((x) => x.cuando > new Date())).toBe(true);
});

/* ---------------- Paso 7: categorías y ajustes ---------------- */
test('categorías: crear, renombrar (sus movimientos cambian de nombre), ordenar, papelera y recuperar sin tocar movimientos', async () => {
  const cuenta = async () => (await sb.from('movimientos').select('id', { count: 'exact', head: true })).count;
  const n0 = await cuenta();
  let L = await CTD.cargarCatsUso(sb, new Set());
  const merc = L.find((c) => c.nombre === 'Mercado')!;
  expect(merc.usos).toBeGreaterThan(0);
  await CTD.guardarCat(sb, null, 'Mascotas de prueba', 'gasto', '🐶');
  L = await CTD.cargarCatsUso(sb, new Set());
  const masc = L.find((c) => c.nombre === 'Mascotas de prueba')!;
  expect(masc).toMatchObject({ tipo: 'gasto', icono: '🐶', usos: 0, borrada: false });
  /* renombrar Mercado: sus movimientos pasan a llamarse Súper */
  await CTD.guardarCat(sb, merc.id, 'Súper', 'gasto', '🛒');
  const filasMerc = (await sb.from('movimientos').select('id').eq('categoria', 'Súper')).data!.length;
  expect(filasMerc).toBeGreaterThan(0);
  expect((await CTD.cargarCatsUso(sb, new Set())).find((c) => c.id === merc.id)).toMatchObject({ nombre: 'Súper', usos: merc.usos });
  expect((await sb.from('movimientos').select('id').eq('categoria', 'Mercado')).data).toEqual([]);
  /* subir Mascotas al primer puesto */
  let ids = CT.listaTipo(L, 'gasto').map((c) => c.id);
  ids = [masc.id, ...ids.filter((x) => x !== masc.id)];
  await CTD.ordenarCats(sb, ids);
  L = await CTD.cargarCatsUso(sb, new Set());
  expect(CT.listaTipo(L, 'gasto')[0].id).toBe(masc.id);
  /* papelera: Súper sigue en sus movimientos */
  await CTD.borrarCat(sb, merc.id);
  L = await CTD.cargarCatsUso(sb, new Set());
  expect(L.find((c) => c.id === merc.id)!.borrada).toBe(true);
  expect((await sb.from('movimientos').select('id').eq('categoria', 'Súper')).data!.length).toBe(filasMerc);
  await CTD.restaurarCat(sb, merc.id);
  L = await CTD.cargarCatsUso(sb, new Set());
  expect(L.find((c) => c.id === merc.id)!.borrada).toBe(false);
  expect(await cuenta()).toBe(n0);
  await CTD.guardarCat(sb, merc.id, 'Mercado', 'gasto', '🛒');      // se deja como estaba
});

test('ajustes: tu nombre, Business y el primer uso se guardan en config (como la web)', async () => {
  await APD.guardarConfig(sb, { usuario_nombre: 'Juanma' });
  expect((await cargarDatos(sb)).apariencia.usuario_nombre).toBe('Juanma');
  await APD.guardarConfig(sb, { edicion: 'business', app_nombre: 'Mi Empresa' });
  let d = await cargarDatos(sb);
  expect([d.apariencia.edicion, d.apariencia.app_nombre]).toEqual(['business', 'Mi Empresa']);
  await APD.guardarConfig(sb, { edicion: 'personal' });
  d = await cargarDatos(sb);
  expect([d.apariencia.edicion, d.apariencia.app_nombre]).toEqual(['personal', 'Mi Empresa']);   // el nombre queda guardado
  const ob = await APD.leerOnboarding(sb);
  expect(ob).not.toBeNull();
  await APD.guardarOnboarding(sb, { ...ob, setup: 'tour', tour: 3, hechos: ['cuenta'] });
  expect(await APD.leerOnboarding(sb)).toMatchObject({ setup: 'tour', tour: 3, hechos: ['cuenta'] });
  await APD.guardarOnboarding(sb, { ...ob });
});
