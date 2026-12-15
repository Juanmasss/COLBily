import type { Datos } from '@/data/tipos';
import { catsAct, ctaNom, cuenta, plataAct, tarjAct } from './cuentas';
import { cap, fechaD, iso, listaMeses, MESES_N } from './fechas';
import { money } from './pesos';

/**
 * Cobros: listas de lo que te pagan (o de lo que pagas) cada mes. Lo mismo que la web
 * (index.html: svcEn, precioEn, pagoDe, personasEn, pintarCobros, toggleCobro, abrirMulti, abrirCobro,
 * guardarCobro, pintarHistorial, pintarAdmin, abrirPersona, m-guardar, abrirGrupo, abrirLista).
 */
export type Lista = { id: string; nombre: string; tipo: 'ingreso' | 'gasto'; categoria: string | null; icono: string; orden: number; borrada_en?: string | null };
export type Grupo = { id: string; lista_id: string; nombre: string; dia: number | null; orden: number; borrada_en?: string | null };
export type Persona = {
  id: string; nombre: string; lista_id?: string | null; grupo_id?: string | null; dia_cobro?: number | null; orden?: number | null;
  desde_mes?: string | null; baja_mes?: string | null; categoria?: string | null;
  auto_cuenta?: string | null; auto_hora?: string | null; auto_desde?: string | null;
};
export type Servicio = { id?: string; persona_id: string; servicio: string; monto: number; desde_mes?: string | null; hasta_mes?: string | null };
export type Pago = { id: string; persona_id: string; mes: string; monto: number; movimiento_id: string | null };
export type DatosCobros = { listas: Lista[]; grupos: Grupo[]; personas: Persona[]; servicios: Servicio[]; pagos: Pago[]; ok: boolean; v5: boolean };

export const LISTA_SUBS = '00000000-0000-4000-8000-000000000001';
const r2 = (n: number) => Math.round(n * 100) / 100;
export const mesKey = (f: Date) => iso(new Date(f.getFullYear(), f.getMonth(), 1));
export const mesSig = (mk: string, n = 1) => { const x = fechaD(mk); return iso(new Date(x.getFullYear(), x.getMonth() + n, 1)); };
export const mesNombre = (f: Date) => `${MESES_N[f.getMonth()]} ${f.getFullYear()}`;
export const svcEn = (C: DatosCobros, id: string, mk: string) =>
  C.servicios.filter((s) => s.persona_id === id && (s.desde_mes || '2000-01-01') <= mk && (!s.hasta_mes || s.hasta_mes > mk));
export const precioEn = (C: DatosCobros, id: string, mk: string) => svcEn(C, id, mk).reduce((a, s) => a + Number(s.monto), 0);
export const pagoDe = (C: DatosCobros, id: string, mk: string) => C.pagos.find((p) => p.persona_id === id && p.mes === mk);
export const activaEn = (p: Persona, mk: string) => (!p.desde_mes || p.desde_mes <= mk) && (!p.baja_mes || mk < p.baja_mes);
export const listasAct = (C: DatosCobros) => C.listas.filter((l) => !l.borrada_en).sort((a, b) => a.orden - b.orden || a.nombre.localeCompare(b.nombre));
export const listaDe = (C: DatosCobros, id: string | null | undefined) => C.listas.find((l) => l.id === id);
export const lidDe = (p: Persona) => p.lista_id || LISTA_SUBS;
export const listaP = (C: DatosCobros, p: Persona): Lista => listaDe(C, lidDe(p)) || { id: lidDe(p), nombre: 'Cobros', tipo: 'ingreso', categoria: 'Cobro suscripciones', icono: '💰', orden: 0 };
export const esPagoL = (l: Lista | null | undefined) => !!l && l.tipo === 'gasto';
export const gruposDe = (C: DatosCobros, lid: string) => C.grupos.filter((g) => g.lista_id === lid && !g.borrada_en).sort((a, b) => a.orden - b.orden || (a.dia || 99) - (b.dia || 99));
export const grupoDe = (C: DatosCobros, p: Persona) => { const g = C.grupos.find((x) => x.id === p.grupo_id); return g && !g.borrada_en && g.lista_id === lidDe(p) ? g : null; };
export const personasEn = (C: DatosCobros, mk: string, lid: string | null) =>
  C.personas.filter((p) => (lid == null || lidDe(p) === lid) && (activaEn(p, mk) || pagoDe(C, p.id, mk)));
export const pagosDelMov = (C: DatosCobros, mid: string | null) => (mid ? C.pagos.filter((p) => p.movimiento_id === mid) : []);
export const catDe = (C: DatosCobros, p: Persona) => { const l = listaP(C, p); return p.categoria || l.categoria || (esPagoL(l) ? 'Otro' : 'Otro ingreso'); };
export function listaActual(C: DatosCobros, cobl: string | null) {
  const L = listasAct(C); return L.find((x) => x.id === cobl) || L[0] || null;
}
export function textosLista(l: Lista | null) {
  return esPagoL(l)
    ? { sb: 'Lo que pago cada mes', nuevo: '+ Agregar pago', admin: 'Administrar pagos', hist: 'Historial de pagos', vacio: 'No hay pagos para este mes', hecho: 'pagados',
      svc: 'Qué incluye y cuánto', ph: 'Cuota', mov: 'gasto', quitar: 'Quitar este pago de aquí en adelante', nuevoT: 'Nuevo pago', sinSvc: 'sin monto' }
    : { sb: 'Lo que me pagan cada mes', nuevo: '+ Agregar persona', admin: 'Administrar personas', hist: 'Historial de cobros', vacio: 'No hay nadie para cobrar este mes', hecho: 'pagaron',
      svc: 'Servicios que paga', ph: 'Spotify', mov: 'ingreso', quitar: 'Quitar persona de aquí en adelante', nuevoT: 'Nueva persona', sinSvc: 'sin servicios' };
}

/* ---------------- días, horas y "marcar solo" (COLBily 5) ---------------- */
export const diasMes = (y: number, m: number) => new Date(y, m + 1, 0).getDate();
export const diaEn = (y: number, m: number, dd: number) => new Date(y, m, Math.min(Math.max(Number(dd) || 1, 1), diasMes(y, m)));
export const nombreDia = (dd: number) => (Number(dd) >= 31 ? 'Último día del mes' : `Día ${dd} del mes`);
export const diaTxt = (dd: number) => (Number(dd) >= 31 ? 'el último día de cada mes' : Number(dd) === 1 ? 'el primero de cada mes' : `el ${dd} de cada mes`);
export const horaTxt = (h: string | null | undefined) => {
  if (!h) return ''; const [H, M] = String(h).split(':').map(Number);
  return `${((H + 11) % 12) + 1}:${String(M || 0).padStart(2, '0')} ${H < 12 ? 'a. m.' : 'p. m.'}`;
};
export const autoDe = (d: Datos, p: Persona) => { const k = p.auto_cuenta ? cuenta(d, p.auto_cuenta) : undefined; return k && !k.borrada && p.auto_desde ? k.id : null; };
export const diaDe = (C: DatosCobros, p: Persona) => { const g = grupoDe(C, p); return (g && g.dia) || Number(p.dia_cobro) || 1; };
export function autoTxt(d: Datos, C: DatosCobros, p: Persona, mk: string) {
  const x = fechaD(mk), f = diaEn(x.getFullYear(), x.getMonth(), diaDe(C, p));
  return `el ${f.getDate()} a las ${horaTxt(String(p.auto_hora || '08:00').slice(0, 5))} en ${ctaNom(d, p.auto_cuenta)}`;
}

/* ---------------- la página ---------------- */
export type FilaCobro = { p: Persona; pagado: boolean; solo: boolean; monto: number; sub: string; auto: string; baja: boolean };
export function vistaCobros(d: Datos, C: DatosCobros, l: Lista | null, mk: string) {
  const T = textosLista(l), pago = esPagoL(l);
  if (!l) return { T, pago, secciones: [] as { titulo: string; grupo: Grupo | null; filas: FilaCobro[]; vacio: string | null }[], prog: '0/0', progMonto: '$0', frac: 0, vacio: 'No hay listas. Crea una con “＋ Nueva lista”.' };
  const lista = personasEn(C, mk, l.id), G = gruposDe(C, l.id), por: Record<string, Persona[]> = {};
  lista.forEach((p) => { const g = grupoDe(C, p), k = g ? g.id : '_'; (por[k] ??= []).push(p); });
  let pagados = 0, recaudado = 0, total = 0;
  const fila = (p: Persona): FilaCobro => {
    const pg = pagoDe(C, p.id, mk), t = pg ? Number(pg.monto) : precioEn(C, p.id, mk);
    total += t; if (pg) { pagados++; recaudado += Number(pg.monto); }
    let svcs = svcEn(C, p.id, mk).map((s) => s.servicio).join(' + ') || T.sinSvc;
    const juntos = pg ? pagosDelMov(C, pg.movimiento_id) : [];
    if (juntos.length > 1) svcs += ` · ${juntos.length} meses juntos`;
    if (p.baja_mes) svcs += ` · se va en ${MESES_N[fechaD(p.baja_mes).getMonth()]}`;
    const auto = !pg && !p.baja_mes && autoDe(d, p) ? `⚡ se marca solo ${autoTxt(d, C, p, mk)}` : '';
    return { p, pagado: !!pg, solo: !!pg && !pg.movimiento_id, monto: t, sub: svcs, auto, baja: !!p.baja_mes };
  };
  const ord = (a: Persona, b: Persona) => (a.orden || 0) - (b.orden || 0) || a.nombre.localeCompare(b.nombre);
  const secciones: { titulo: string; grupo: Grupo | null; filas: FilaCobro[]; vacio: string | null }[] = [];
  G.forEach((g) => {
    const ps = (por[g.id] || []).sort(ord);
    const algunos = C.personas.some((p) => p.grupo_id === g.id && !p.baja_mes);
    secciones.push({ titulo: g.nombre, grupo: g, filas: ps.map(fila),
      vacio: ps.length ? null : algunos ? 'Nadie de este grupo en este mes.' : 'Nadie en este grupo. Toca “✎ Editar grupo” para meter a alguien.' });
  });
  if (por._) secciones.push({ titulo: 'Sin grupo', grupo: null, filas: por._.sort(ord).map(fila), vacio: null });
  return { T, pago, secciones, prog: `${pagados}/${lista.length}`, progMonto: `${money(recaudado)} de ${money(total)}`, frac: total > 0 ? Math.min(1, recaudado / total) : 0, vacio: !lista.length && !G.length ? T.vacio : null };
}
/** cómo va cada lista este mes (pintarResumenCobros) */
export function resumenCobros(C: DatosCobros, hoy = new Date()) {
  const mk = mesKey(hoy);
  const r = listasAct(C).map((l) => {
    const ps = personasEn(C, mk, l.id); if (!ps.length) return null;
    const n = ps.filter((p) => pagoDe(C, p.id, mk)).length, falta = ps.filter((p) => !pagoDe(C, p.id, mk)).reduce((a, p) => a + precioEn(C, p.id, mk), 0);
    return { l, n, de: ps.length, falta };
  }).filter(Boolean) as { l: Lista; n: number; de: number; falta: number }[];
  if (!r.length) return 'Todavía no hay nadie';
  if (r.length === 1) { const x = r[0], T = textosLista(x.l); return `${x.n} de ${x.de} ${T.hecho} este mes${x.falta ? ` · faltan ${money(x.falta)}` : ' · todo al día'}`; }
  return r.map((x) => `${x.l.icono} ${x.n}/${x.de}`).join(' · ') + ' este mes';
}
export function historial(C: DatosCobros, l: Lista | null) {
  const ids = new Set(C.personas.filter((p) => l && lidDe(p) === l.id).map((p) => p.id));
  const P = C.pagos.filter((p) => ids.has(p.persona_id));
  const M: Record<string, { n: number; t: number }> = {};
  P.forEach((p) => { M[p.mes] ??= { n: 0, t: 0 }; M[p.mes].n++; M[p.mes].t += Number(p.monto); });
  return Object.keys(M).sort().reverse().map((k) => {
    const x = M[k], tot = Math.max(personasEn(C, k, l!.id).length, x.n, 1);
    return { mes: mesNombre(fechaD(k)), n: x.n, de: tot, pct: Math.min(Math.round((x.n / tot) * 100), 100), total: x.t };
  });
}
export function administrar(C: DatosCobros, l: Lista | null, mk: string) {
  return C.personas.filter((p) => l && lidDe(p) === l.id && !p.baja_mes).map((p) => {
    const m2 = p.desde_mes && p.desde_mes > mk ? p.desde_mes : mk, g = grupoDe(C, p);
    const svcs = (svcEn(C, p.id, m2).map((s) => `${s.servicio} ${money(Number(s.monto))}`).join(' · ') || textosLista(l).sinSvc) + (m2 !== mk ? ` · desde ${MESES_N[fechaD(m2).getMonth()]}` : '');
    return { p, sub: `${g ? g.nombre : 'sin grupo'} · ${svcs}`, monto: precioEn(C, p.id, m2) };
  });
}
export const papeleraListas = (C: DatosCobros) => C.listas.filter((x) => x.borrada_en).map((x) => {
  const n = C.personas.filter((p) => lidDe(p) === x.id && !p.baja_mes).length;
  return { l: x, sub: `${x.tipo === 'gasto' ? 'yo pago' : 'me pagan'} · ${n} ${x.tipo === 'gasto' ? 'pago' : 'persona'}${n === 1 ? '' : 's'}` };
});

/* ---------------- marcar pagado ---------------- */
/** quitar un pago (toggleCobro cuando ya estaba pagado): qué preguntar */
export function avisoQuitar(C: DatosCobros, p: Persona, mk: string) {
  const ex = pagoDe(C, p.id, mk)!, T = textosLista(listaP(C, p));
  if (!ex.movimiento_id) return { ex, aviso: null };
  const juntos = pagosDelMov(C, ex.movimiento_id);
  return { ex, aviso: juntos.length > 1
    ? `Este pago cubrió ${juntos.length} meses (${listaMeses(juntos.map((q) => q.mes))}) en un solo movimiento. ¿Quitar el pago de todos esos meses? También se borra el movimiento de ${T.mov}.`
    : `¿Quitar el pago? También se borra el movimiento de ${T.mov}.` };
}
/** ×2 ×3 ×6: los meses que faltan pagar desde el que se ve (abrirMulti) */
export function mesesMulti(C: DatosCobros, pid: string, base: string, n: number) {
  const meses: string[] = [];
  for (let i = 0; i < n; i++) { const mk = mesSig(base, i); if (!pagoDe(C, pid, mk)) meses.push(mk); }
  return meses;
}
export type FormCobro = { kind: 'cta' | 'tc'; cuenta: string | null; tc: string | null; bol: string; fecha: string };
export function abrirCobro(d: Datos, C: DatosCobros, p: Persona, meses: string[], hoy = new Date(), previo?: Partial<FormCobro>): FormCobro {
  const pl = plataAct(d), tcs = tarjAct(d), m0 = fechaD(meses[0]), g = grupoDe(C, p), dia = (g && g.dia) || p.dia_cobro || 1;
  const mismoMes = hoy.getFullYear() === m0.getFullYear() && hoy.getMonth() === m0.getMonth();
  const f = mismoMes || meses.length > 1 ? hoy : diaEn(m0.getFullYear(), m0.getMonth(), dia);
  return { kind: 'cta', bol: '', fecha: iso(f),
    cuenta: (pl.find((k) => k.id === previo?.cuenta) || pl[0])?.id ?? null, tc: (tcs.find((k) => k.id === previo?.tc) || tcs[0])?.id ?? null };
}
export function vistaCobro(d: Datos, C: DatosCobros, p: Persona, meses: string[]) {
  const l = listaP(C, p), pago = esPagoL(l), montos = meses.map((mk) => precioEn(C, p.id, mk)), total = montos.reduce((a, b) => a + b, 0);
  return {
    pago, montos, total, titulo: p.nombre,
    sub: meses.length > 1 ? `${meses.length} meses (${listaMeses(meses)}) · ${money(total)} en un solo ${pago ? 'gasto' : 'pago'}` : `${money(total)} · ${mesNombre(fechaD(meses[0]))} · ${l.nombre}`,
    labFecha: pago ? '¿Qué día lo pagaste?' : '¿Qué día te pagó?',
    boton: meses.length > 1 ? `Marcar ${meses.length} meses` : 'Marcar pagado',
    hint: pago ? '¿Pagaste otro valor (con intereses, un descuento…)? Márcalo pagado igual y después, en Movimientos, edita ese gasto y cámbiale el valor: el cobro, la persona y la lista no cambian.'
      : '¿No te pagaron esto exacto (te dieron menos, o de más)? Márcalo pagado igual y después, en Movimientos, edita ese ingreso y cámbiale el valor: el cobro, la persona y la lista no cambian.',
    conKind: pago && tarjAct(d).length > 0,
  };
}
/** el movimiento y los pagos que se guardan (guardarCobro) */
export function planCobro(d: Datos, C: DatosCobros, p: Persona, meses: string[], f: FormCobro) {
  const v = vistaCobro(d, C, p, meses);
  if (!f.fecha) return { ok: false as const, err: 'Escoge el día' };
  if (!(v.total > 0)) return { ok: false as const, err: 'No tiene monto en ese mes' };
  const conTC = v.pago && f.kind === 'tc' && tarjAct(d).length > 0, c = conTC ? f.tc : f.cuenta;
  if (!c) return { ok: false as const, err: v.pago ? 'Escoge de dónde salió' : 'Escoge a qué cuenta entró' };
  const fila: Record<string, unknown> = { cuenta: c, tipo: v.pago ? 'gasto' : 'ingreso', monto: v.total, categoria: catDe(C, p), nota: `${p.nombre} · ${listaMeses(meses)}`, fecha: f.fecha };
  if (f.bol && cuenta(d, c)?.tipo !== 'tarjeta') fila.bolsillo = f.bol;
  return { ok: true as const, cuenta: c, fila, pagos: meses.map((mk, i) => ({ persona_id: p.id, mes: mk, monto: v.montos[i] })),
    titulo: v.pago ? `Pagaste ${p.nombre}: ${money(v.total)}` : `${p.nombre} te pagó ${money(v.total)}`,
    sub: meses.length > 1 ? `${listaMeses(meses)} · ${ctaNom(d, c)}` : `${ctaNom(d, c)} · dime con qué fue`, total: v.total, pago: v.pago };
}

/* ---------------- persona (o pago) ---------------- */
export type SvcF = { k: number; servicio: string; monto: string };
export type FormPersona = {
  id: string | null; lista: string; desde: string; nombre: string; grupo: string; categoria: string; svc: SvcF[];
  dia: number; auto: boolean; cta: string | null; hora: string; autoDesde: string | null;
};
let llave = 0;
export function abrirPersona(d: Datos, C: DatosCobros, pid: string | null, l: Lista, mkVista: string): FormPersona {
  const p = pid ? C.personas.find((x) => x.id === pid) : undefined;
  const mk = p && p.desde_mes && p.desde_mes > mkVista ? p.desde_mes : mkVista;
  const G = gruposDe(C, l.id), gAct = p ? grupoDe(C, p) : G[0], ac = p ? autoDe(d, p) : null;
  return {
    id: p ? p.id : null, lista: l.id, desde: mk, nombre: p ? p.nombre : '', grupo: gAct ? gAct.id : '', categoria: p && p.categoria ? p.categoria : '',
    svc: p ? svcEn(C, p.id, mk).map((s) => ({ k: ++llave, servicio: s.servicio, monto: String(Number(s.monto)) })) : [{ k: ++llave, servicio: '', monto: '' }],
    dia: p ? Number(p.dia_cobro) || 1 : (gAct && gAct.dia) || 1, auto: !!ac, cta: ac ? p!.auto_cuenta! : null,
    hora: p && p.auto_hora ? String(p.auto_hora).slice(0, 5) : '08:00', autoDesde: ac ? p!.auto_desde! : null,
  };
}
export const nuevoSvc = (): SvcF => ({ k: ++llave, servicio: '', monto: '' });
export function vistaPersona(d: Datos, C: DatosCobros, f: FormPersona) {
  const l = listaDe(C, f.lista)!, T = textosLista(l), pago = esPagoL(l), p = f.id ? C.personas.find((x) => x.id === f.id) : undefined;
  const cats = catsAct(d).filter((c) => c.tipo === (pago ? 'gasto' : 'ingreso') && c.nombre !== 'Ajuste de cuadre');
  const catOps: [string, string][] = [['', `La de la lista: ${l.categoria || (pago ? 'Otro' : 'Otro ingreso')}`], ...cats.map((c): [string, string] => [c.nombre, `${c.icono} ${c.nombre}`])];
  if (p && p.categoria && !cats.some((c) => c.nombre === p.categoria)) catOps.push([p.categoria, `${d.categorias.find((c) => c.nombre === p.categoria)?.icono || '•'} ${p.categoria} 🗑`]);
  const g = C.grupos.find((x) => x.id === f.grupo), conDia = !!(g && g.dia), dia = conDia ? g!.dia! : f.dia;
  const ctas = [...plataAct(d).filter((k) => k.tipo === 'virtual'), ...(pago ? tarjAct(d) : [])];
  const hora = f.hora || '08:00';
  return {
    T, pago, titulo: p ? p.nombre : T.nuevoT,
    sub: p ? `Si cambias ${pago ? 'el monto' : 'servicios o montos'}, vale desde ${mesNombre(fechaD(f.desde))} en adelante. Los meses anteriores quedan como estaban.`
      : `En ${l.nombre} · aparece desde ${mesNombre(fechaD(f.desde))}`,
    placeholder: pago ? 'ej. Deuda moto' : 'ej. Isaac',
    grupos: [...gruposDe(C, l.id).map((x): [string, string] => [x.id, x.nombre]), ['', 'Sin grupo'] as [string, string]],
    catOps, conDia: C.ok ? !conDia : false, v5: C.v5,
    hintDia: g ? `El grupo “${g.nombre}” no tiene día: este es el de ${pago ? 'este pago' : 'este cobro'}. Del 1 al 31 (si el mes es más corto, el último).`
      : 'Del 1 al 31 (si el mes es más corto, el último). Es el día de los avisos y de “marcar solo”.',
    ctas, labCta: pago ? '¿De qué cuenta sale?' : '¿A qué cuenta entra?', diaAuto: cap(diaTxt(dia)),
    hintAuto: f.auto
      ? `${cap(diaTxt(dia))}, a las ${horaTxt(hora)}, queda ${pago ? 'pagado' : 'como que te pagaron'} y se anota el ${pago ? 'gasto' : 'ingreso'} en ${f.cta ? ctaNom(d, f.cta) : '—'}, aunque no abras la app. Si un mes fue distinto, edita o borra ese movimiento: no se vuelve a crear. El efectivo no se puede (pide billetes).`
      : `Si lo prendes, COLBily lo marca solo ${diaTxt(dia)}: la nómina, una cuota fija…`,
    quitar: p ? T.quitar : null,
  };
}
export function planPersona(d: Datos, C: DatosCobros, f: FormPersona, hoy: string) {
  const nombre = f.nombre.trim();
  if (!nombre) return { ok: false as const, err: 'Ponle un nombre' };
  const servicios = f.svc.filter((s) => String(s.servicio).trim()).map((s) => ({ servicio: String(s.servicio).trim(), monto: Number(s.monto) || 0 }));
  let cta = f.cta;
  if (C.v5 && f.auto) {
    const ops = vistaPersona(d, C, f).ctas;
    if (!ops.some((k) => k.id === cta)) cta = ops[0]?.id ?? null;
    const k = cta ? cuenta(d, cta) : undefined;
    if (!k || k.borrada) return { ok: false as const, err: 'Escoge la cuenta en la que se marca solo' };
    if (!f.hora) return { ok: false as const, err: 'Escoge a qué hora se marca' };
  }
  const grupo = f.grupo || null, g = C.grupos.find((x) => x.id === grupo);
  const rpc = C.ok
    ? { fn: 'guardar_item_cobro', args: { p_id: f.id, p_lista: f.lista, p_grupo: grupo, p_nombre: nombre, p_desde: f.desde, p_servicios: servicios, p_categoria: f.categoria || null } }
    : { fn: 'guardar_persona', args: { p_id: f.id, p_nombre: nombre, p_dia: (g && g.dia) || 1, p_desde: f.desde, p_servicios: servicios } };
  let cambios: Record<string, unknown> | null = null;
  if (C.v5) {
    cambios = {};
    if (!(g && g.dia)) cambios.dia_cobro = Number(f.dia) || 1;
    if (f.auto) Object.assign(cambios, { auto_cuenta: cta, auto_hora: f.hora || '08:00', auto_desde: f.autoDesde || hoy });
    else cambios.auto_cuenta = null;
  }
  return { ok: true as const, rpc, cambios, auto: C.v5 && f.auto };
}
/** quitar = deja de aparecer desde el primer mes (de este en adelante) que no tenga pago */
export function bajaDe(C: DatosCobros, p: Persona, hoy = new Date()) {
  let baja = mesKey(hoy);
  while (pagoDe(C, p.id, baja)) baja = mesSig(baja);
  return { baja, aviso: `¿Quitar a ${p.nombre}? Sigue apareciendo en los meses anteriores y en los que ya pagó, pero desde ${mesNombre(fechaD(baja))} ya no. Sus movimientos no se tocan.` };
}

/* ---------------- grupos y listas ---------------- */
export function planGrupo(f: { id: string | null; lista: string; nombre: string; dia: number | null; miembros: string[] }) {
  const dia = f.dia;
  if (dia != null && (dia < 1 || dia > 31)) return { ok: false as const, err: 'El día va del 1 al 31' };
  const nombre = f.nombre.trim() || (dia ? nombreDia(dia) : '');
  if (!nombre) return { ok: false as const, err: 'Ponle un nombre al grupo' };
  return { ok: true as const, args: { p_id: f.id, p_lista: f.lista, p_nombre: nombre, p_dia: dia, p_miembros: f.miembros } };
}
export const EMOJIS_LISTA: Record<'ingreso' | 'gasto', string[]> = { ingreso: ['💰', '📺', '🎵', '🤝', '🏠', '💵', '📈', '🧾'], gasto: ['🧾', '🏍️', '🏦', '💳', '🏠', '📱', '🚗', '💡'] };
export function catsLista(d: Datos, tipo: 'ingreso' | 'gasto', cat: string | null) {
  const cats = catsAct(d).filter((c) => c.tipo === tipo && c.nombre !== 'Ajuste de cuadre');
  const ops: [string, string][] = cats.map((c) => [c.nombre, `${c.icono} ${c.nombre}`]);
  if (cat && !cats.some((c) => c.nombre === cat)) ops.push([cat, `${d.categorias.find((c) => c.nombre === cat)?.icono || '•'} ${cat} 🗑`]);
  const def = tipo === 'gasto' ? 'Otro' : 'Otro ingreso';
  const valor = cat && ops.some((o) => o[0] === cat) ? cat : cats.some((c) => c.nombre === def) ? def : cats[0]?.nombre || '';
  return { ops, valor };
}
export const r2c = r2;
