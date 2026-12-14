import type { Datos } from '@/data/tipos';
import type { Pedido } from './billetes';
import { bolsDe, catsAct, cuenta, esCaja, esTC, guardaMon, plataAct, tarjAct } from './cuentas';
import { calcularCuotas, pct, type Cuotas } from './cuotas';
import { money } from './pesos';
import { NOMT, partesDe, type Mov, type TipoMov } from './movs';

/**
 * Editar un movimiento: lo mismo que la web (index.html: cajaDe, efectos, baseSin, estadoOriginal,
 * pintarEditar, filaEditada, avisoEditar y el botón "Guardar cambios"). tests/editar.test.ts lo compara.
 */
export type Op = [string, string];                     // [id, nombre]
export const OTRA: Op = ['otra', 'Otra cuenta'];
export type ParteE = { k: number; categoria: string; monto: string; nota: string };
export type Edicion = {
  x: Mov; tipo: TipoMov; kind: 'cta' | 'tc'; cta: string | null; tc: string | null; destino: string | null;
  bol: string; bolDest: string; categoria: string | null; monto: string; fecha: string; nota: string;
  cuotas: Cuotas; dividir: ParteE[] | null;
};
export type Anclas = Record<string, number>;           // cuenta → cuándo se contaron sus billetes (ms)
const r2 = (n: unknown) => Math.round((Number(n) || 0) * 100) / 100;

/* ---------- billetes ---------- */
/** la cuenta en efectivo a la que le tocan los billetes (caja_de en Supabase) */
export const cajaDe = (d: Datos, x: Pick<Mov, 'cuenta' | 'cuenta_origen'>) =>
  esCaja(d, x.cuenta_origen) ? x.cuenta_origen : esCaja(d, x.cuenta) ? x.cuenta : null;
/** cuánto cambia cada cuenta en efectivo (+ entra, − sale), sin monedas */
export function efectos(d: Datos, x: Pick<Mov, 'tipo' | 'monto' | 'cuenta' | 'cuenta_origen'>) {
  const n = Number(x.monto) || 0, r: Record<string, number> = {};
  const add = (id: string | null, v: number) => { if (id && esCaja(d, id)) r[id] = (r[id] || 0) + v; };
  if (x.tipo === 'gasto') add(x.cuenta, -n);
  else if (x.tipo === 'ingreso') add(x.cuenta, n);
  else if (x.tipo === 'pago_tc') add(x.cuenta_origen, -n);
  else if (x.tipo === 'traslado') { add(x.cuenta, n); add(x.cuenta_origen, -n); }
  return r;
}
export const mismosEfectos = (a: Record<string, number>, b: Record<string, number>) => {
  const ka = Object.keys(a).filter((k) => a[k]), kb = Object.keys(b).filter((k) => b[k]);
  return ka.length === kb.length && ka.every((k) => a[k] === b[k]);
};
/** ¿sus billetes todavía cuentan en esa cuenta? (los de antes del último cuadre ya no) */
export const cuentaEn = (x: Mov, c: string, anclas: Anclas) =>
  !x.historico && (!anclas[c] || new Date(x.created_at || 0).getTime() > anclas[c]);
function sinMov(d: Datos, x: Mov, c: string, anclas: Anclas, de: Record<number, number>, campo: 'billetes' | 'monedas_det') {
  const b: Record<number, number> = { ...de };
  const quita = (sg: number) => Object.entries(x[campo] || {}).forEach(([den, n]) => { b[Number(den)] = Math.max((b[Number(den)] || 0) - sg * Number(n), 0); });
  if (x[campo] && cuentaEn(x, c, anclas)) {
    if (cajaDe(d, x) === c) quita(1);
    else if (x.tipo === 'traslado' && x.cuenta === c && esCaja(d, x.cuenta_origen)) quita(-1);   // al destino le entraron
  }
  return b;
}
/** los billetes de una cuenta en efectivo como si el movimiento nunca se hubiera anotado */
export const baseSin = (d: Datos, x: Mov, c: string, anclas: Anclas) => sinMov(d, x, c, anclas, d.billeteras[c] || {}, 'billetes');
export const monBaseSin = (d: Datos, x: Mov, c: string, anclas: Anclas) =>
  guardaMon(d, c) ? sinMov(d, x, c, anclas, d.monederos[c] || {}, 'monedas_det') : null;

/* ---------- el formulario ---------- */
const opsDe = (l: { id: string; nombre: string }[]): Op[] => l.map((k) => [k.id, k.nombre]);
/** cuentas en uso + la que tenía el movimiento si está en la papelera (para no cambiarla sin querer) */
export function opsPlataED(d: Datos, x: Mov): Op[] {
  const ops = opsDe(plataAct(d));
  [x.cuenta_origen, x.cuenta].forEach((id) => {
    const k = cuenta(d, id);
    if (k && k.borrada && k.tipo !== 'tarjeta' && !ops.some((o) => o[0] === id)) ops.push([k.id, k.nombre + ' 🗑']);
  });
  return ops;
}
export function opsTarjED(d: Datos, x: Mov): Op[] {
  const ops = opsDe(tarjAct(d)), k = cuenta(d, x.cuenta);
  if (k && k.borrada && k.tipo === 'tarjeta') ops.push([k.id, k.nombre + ' 🗑']);
  return ops;
}
const opsBol = (d: Datos, c: string): Op[] => [['', 'Sin dividir'], ...bolsDe(d, c).map((b): Op => [b.id, `${b.icono} ${b.nombre}`])];
function opsBolED(d: Datos, c: string, tenia: string | null | undefined): Op[] {
  const ops = opsBol(d, c), b = d.bolsillos.find((z) => z.id === tenia);
  if (b && b.cuenta === c && b.borrada) ops.push([b.id, `${b.icono} ${b.nombre} 🗑`]);
  return ops;
}
/** las cuentas tal como las tiene el movimiento */
export function estadoOriginal(d: Datos, x: Mov) {
  const tcs = opsTarjED(d, x), pl = opsPlataED(d, x);
  return {
    kind: (esTC(d, x.cuenta) && x.tipo !== 'pago_tc' ? 'tc' : 'cta') as 'cta' | 'tc',
    tc: esTC(d, x.cuenta) ? x.cuenta : (tcs[0] || [null])[0],
    cta: x.tipo === 'pago_tc' || x.tipo === 'traslado' ? x.cuenta_origen || 'otra' : esTC(d, x.cuenta) ? (pl[0] || [null])[0] : x.cuenta,
    destino: x.tipo === 'traslado' ? x.cuenta : null,
    bol: x.tipo === 'pago_tc' || x.tipo === 'traslado' ? x.bolsillo_origen || '' : x.bolsillo || '',
    bolDest: x.tipo === 'traslado' ? x.bolsillo || '' : '',
  };
}
let llave = 0;
const partesUI = (x: Mov): ParteE[] | null => {
  const ps = x.tipo === 'gasto' || x.tipo === 'ingreso' ? partesDe(x) : [];
  return ps.length ? ps.map((p) => ({ k: ++llave, categoria: p.categoria || '', monto: String(Number(p.monto) || ''), nota: p.nota || '' })) : null;
};
/** CQE.set de la web: la compra a cuotas como estaba */
export const cuotasDe = (x: Partial<Mov>): Cuotas => ({
  n: Number(x.cuotas) || 1,
  tasa: x.tasa_mensual != null ? pct(Number(x.tasa_mensual), 4) : '',
  valor: x.cuota_valor != null ? String(Math.round(Number(x.cuota_valor))) : '',
  fuente: x.tasa_mensual != null ? 'tasa' : x.cuota_valor != null ? 'valor' : null,
});
export function abrirEdicion(d: Datos, x: Mov): Edicion {
  return {
    x, tipo: x.tipo, categoria: x.categoria, ...estadoOriginal(d, x),
    monto: String(Number(x.monto)), fecha: x.fecha, nota: x.nota || '',
    cuotas: cuotasDe(esTC(d, x.cuenta) && x.tipo === 'gasto' ? x : { cuotas: 1 }),
    dividir: partesUI(x),
  };
}
/** tocar otro tipo (el clic de #me-tipo de la web) */
export function cambiarTipo(d: Datos, e: Edicion, tipo: TipoMov): Edicion {
  const n = { ...e, tipo };
  const antes = e.tipo;
  if (tipo === 'traslado' && antes !== 'traslado') n.destino = null;
  if (antes === 'traslado' && tipo !== 'traslado' && (tipo === 'ingreso' || n.cta === 'otra') && n.destino) { n.cta = n.destino; n.bol = n.bolDest; }
  if (tipo === 'pago_tc' || tipo === 'traslado') n.kind = 'cta';
  if (tipo === e.x.tipo) Object.assign(n, { categoria: e.x.categoria, ...estadoOriginal(d, e.x), dividir: partesUI(e.x) });
  return n;
}
export const sumaPartesE = (l: ParteE[]) => r2(l.reduce((a, p) => a + r2(p.monto), 0));

/** lo que se ve y lo que se puede escoger (pintarEditar), con la edición ya acomodada */
export function vistaEdicion(d: Datos, e0: Edicion) {
  const e = { ...e0 }, x = e.x;
  const tcs = opsTarjED(d, x);
  const tipos = (['gasto', 'ingreso', 'pago_tc', 'traslado'] as TipoMov[]).filter((t) => t !== 'pago_tc' || tcs.length);
  const enGrupo = !!x.pago_grupo;
  const puedeTC = !enGrupo && tcs.length > 0 && (e.tipo === 'gasto' || (e.tipo === 'ingreso' && x.tipo === 'ingreso' && esTC(d, x.cuenta)));
  if (!puedeTC) e.kind = 'cta';
  if (!tcs.some((o) => o[0] === e.tc)) e.tc = (tcs[0] || [null])[0];
  const conTC = e.kind === 'tc';
  let ops = conTC ? tcs : opsPlataED(d, x);
  if (!conTC && (e.tipo === 'traslado' || (e.tipo === 'pago_tc' && x.tipo === 'pago_tc' && !x.cuenta_origen))) ops = [...ops, OTRA];
  if (conTC) { if (!ops.some((o) => o[0] === e.tc)) e.tc = (ops[0] || [null])[0]; }
  else if (!ops.some((o) => o[0] === e.cta)) e.cta = (ops[0] || [null])[0];
  const labCuenta = conTC ? (e.tipo === 'ingreso' ? '¿A qué tarjeta?' : '¿Con qué tarjeta?')
    : e.tipo === 'pago_tc' ? '¿Desde qué cuenta?' : e.tipo === 'ingreso' ? '¿A dónde entró?' : e.tipo === 'traslado' ? '¿De dónde sale?' : '¿De qué cuenta?';
  let destinos: Op[] = [];
  if (e.tipo === 'traslado') {
    destinos = opsPlataED(d, x).filter((o) => o[0] !== e.cta);
    if (!destinos.some((o) => o[0] === e.destino)) e.destino = (destinos[0] || [null])[0];
  }
  /* bolsillos */
  const c = conTC || e.cta === 'otra' ? null : e.cta;
  const tenia = x.tipo === 'pago_tc' || x.tipo === 'traslado' ? x.bolsillo_origen : x.bolsillo;
  const bols = c ? opsBolED(d, c, tenia) : [];
  if (!bols.some((o) => o[0] === e.bol)) e.bol = '';
  const dd = e.tipo === 'traslado' ? e.destino : null;
  const bolsDest = dd ? opsBolED(d, dd, x.tipo === 'traslado' ? x.bolsillo : null) : [];
  if (!bolsDest.some((o) => o[0] === e.bolDest)) e.bolDest = '';
  /* categorías */
  const conCat = e.tipo === 'gasto' || e.tipo === 'ingreso';
  let cats: { nombre: string | null; icono: string }[] = [];
  if (conCat) {
    cats = catsAct(d).filter((k) => k.tipo === e.tipo && k.nombre !== 'Ajuste de cuadre').map((k) => ({ nombre: k.nombre, icono: k.icono }));
    if (e.tipo === x.tipo && !cats.some((k) => k.nombre === x.categoria))
      cats.unshift({ nombre: x.categoria, icono: x.categoria ? d.categorias.find((k) => k.nombre === x.categoria)?.icono || '•' : '•' });
    if (!cats.some((k) => k.nombre === e.categoria)) e.categoria = cats[0] ? cats[0].nombre : null;
    /* DIVE.repintar: las partes con una categoría que no es de este tipo se vacían */
    if (e.dividir) {
      const ok = new Set(catsAct(d).filter((k) => k.tipo === e.tipo && k.nombre !== 'Ajuste de cuadre').map((k) => k.nombre));
      e.dividir = e.dividir.map((p) => (p.categoria && !ok.has(p.categoria) && !d.categorias.some((k) => k.nombre === p.categoria && k.tipo === e.tipo) ? { ...p, categoria: '' } : p));
    }
  }
  /* en una parte de un pago con varias carteras o en un cuadre no se divide */
  const puedeDividir = conCat && !(x.categoria === 'Ajuste de cuadre' || x.pago_grupo);
  const centavos = conTC || !(esCaja(d, e.cta) || (e.tipo === 'traslado' && esCaja(d, e.destino)));
  const catsDiv = conCat ? catsAct(d).filter((k) => k.tipo === e.tipo && k.nombre !== 'Ajuste de cuadre').map((k) => ({ nombre: k.nombre as string | null, icono: k.icono })) : [];
  return {
    e, tipos, tcs, catsDiv, enGrupo, puedeTC, conTC, ops, labCuenta, destinos, bols, bolsDest, conCat, cats, puedeDividir, centavos,
    labKind: e.tipo === 'ingreso' ? '¿A dónde entró?' : '¿Con qué pagaste?',
    labBol: e.tipo === 'ingreso' ? '¿A qué bolsillo entra?' : '¿De qué bolsillo sale?',
    conCuotas: e.tipo === 'gasto' && conTC,
    dividiendo: conCat && !!e.dividir,
  };
}

export type FilaE = {
  fecha: string; tipo: TipoMov; monto: number; nota: string | null; cuenta: string | null; cuenta_origen: string | null;
  categoria: string | null; bolsillo?: string | null; bolsillo_origen?: string | null;
  cuotas?: number | null; cuota_valor?: number | null; tasa_mensual?: number | null;
  billetes?: Record<number, number> | null; monedas?: number; monedas_det?: Record<number, number> | null;
};
/** datos() de la división de la web */
export function datosPartes(l: ParteE[]) {
  const ps = l.map((p) => ({ categoria: p.categoria, monto: r2(p.monto), nota: (p.nota || '').trim() || null }));
  if (ps.length < 2) return { ok: false as const, err: 'Para dividir hacen falta al menos 2 partes' };
  const i = ps.findIndex((p) => !p.categoria); if (i >= 0) return { ok: false as const, err: `Escoge la categoría de la parte ${i + 1}` };
  const j = ps.findIndex((p) => !(p.monto > 0)); if (j >= 0) return { ok: false as const, err: `Escribe el monto de la parte ${j + 1}` };
  return { ok: true as const, partes: ps, mayor: ps.slice().sort((a, b) => b.monto - a.monto)[0].categoria, total: sumaPartesE(l) };
}
/** la fila como queda (filaEditada de la web); `e` ya acomodada por vistaEdicion */
export function filaEditada(d: Datos, e: Edicion): FilaE {
  const dividiendo = (e.tipo === 'gasto' || e.tipo === 'ingreso') && !!e.dividir;
  const monto = dividiendo ? sumaPartesE(e.dividir!) : Number(e.monto);
  const f = { fecha: e.fecha, tipo: e.tipo, monto, nota: e.nota.trim() || null } as FilaE;
  const orig = e.cta === 'otra' ? null : e.cta;
  if (e.tipo === 'pago_tc') Object.assign(f, { cuenta: e.tc, cuenta_origen: orig, categoria: null });
  else if (e.tipo === 'traslado') Object.assign(f, { cuenta: e.destino, cuenta_origen: orig, categoria: null });
  else {
    Object.assign(f, { cuenta: e.kind === 'tc' ? e.tc : e.cta, cuenta_origen: null, categoria: e.categoria });
    if (dividiendo) { const p = datosPartes(e.dividir!); if (p.ok) f.categoria = p.mayor; }
  }
  if (e.tipo === 'pago_tc') Object.assign(f, { bolsillo: null, bolsillo_origen: e.bol || null });
  else if (e.tipo === 'traslado') Object.assign(f, { bolsillo: e.bolDest || null, bolsillo_origen: e.bol || null });
  else Object.assign(f, { bolsillo: e.kind === 'tc' ? null : e.bol || null, bolsillo_origen: null });
  if (f.tipo === 'gasto' && esTC(d, f.cuenta)) { const c = calcularCuotas(monto, e.cuotas); if (c.ok) Object.assign(f, c.fila); }
  else Object.assign(f, { cuotas: null, cuota_valor: null, tasa_mensual: null });
  return f;
}
/** los avisos de abajo (avisoEditar) */
export function avisosEdicion(d: Datos, e: Edicion, anclas: Anclas, cobro: { n: number; persona: string | null } | null) {
  const x = e.x, msgs: string[] = [];
  if (x.historico) msgs.push('Viene de un extracto: cambiarlo mueve el historial y las gráficas, no tus saldos de hoy.');
  else {
    const n = filaEditada(d, e), c1 = cajaDe(d, n as Mov);
    if (!mismosEfectos(efectos(d, x), efectos(d, n as Mov))) {
      if (c1 && cuentaEn(x, c1, anclas)) msgs.push(`Esto cambia la plata en efectivo (${cuenta(d, c1)?.nombre || c1}): al guardar te pregunto con qué billetes fue.`);
      else if (x.billetes || Number(x.monedas)) msgs.push('Se borran los billetes que tenía anotados, porque ya no cuadran con el cambio.');
    }
  }
  if (x.pago_grupo) msgs.push('Es una parte de un pago con varias carteras: aquí cambias lo de esta cartera. La fecha, la categoría y la descripción cambian en todas las partes.');
  if (cobro && cobro.n) msgs.push(`Es ${cobro.n > 1 ? `el pago de ${cobro.n} meses` : 'el pago'} de un cobro${cobro.persona ? ` (${cobro.persona})` : ''}. Cambia lo que quieras: el cobro sigue marcado como pagado y la lista de cobros y la persona quedan iguales.`);
  return msgs;
}
/** el botón "Guardar cambios": null si está bien, o lo que falta */
export function validarEdicion(d: Datos, e: Edicion, n: FilaE): string | null {
  const x = e.x;
  if ((n.tipo === 'gasto' || n.tipo === 'ingreso') && e.dividir) { const p = datosPartes(e.dividir); if (!p.ok) return p.err; }
  if (!n.monto || n.monto <= 0) return 'Escribe un monto';
  if (!n.fecha) return 'Escoge la fecha';
  if ((n.tipo === 'gasto' || n.tipo === 'ingreso') && !n.categoria && !(n.tipo === x.tipo && !x.categoria)) return 'Escoge una categoría';
  if (!n.cuenta) return 'Escoge la cuenta';
  if ((n.tipo === 'traslado' || n.tipo === 'pago_tc') && !n.cuenta_origen && !(n.tipo === x.tipo && !x.cuenta_origen) && e.cta !== 'otra') return 'Escoge de dónde sale';
  if (n.tipo === 'traslado' && n.cuenta === n.cuenta_origen) return 'El traslado tiene que ir a otra cuenta';
  if (n.tipo === 'gasto' && esTC(d, n.cuenta)) { const c = calcularCuotas(n.monto, e.cuotas); if (!c.ok) return c.err; }
  return null;
}
/** ¿toca volver a contar billetes? Devuelve el pedido (con la billetera como si el movimiento no estuviera),
 *  o la fila ya lista (si cambió el efectivo pero sus billetes ya no cuentan, se borran) */
export function billetesEdicion(d: Datos, x: Mov, n0: FilaE, anclas: Anclas): { n: FilaE; pedido: Pedido | null } {
  const n = { ...n0 };
  if (x.historico) return { n, pedido: null };
  const e1 = efectos(d, n as Mov);
  if (mismosEfectos(efectos(d, x), e1)) return { n, pedido: null };
  const caja = cajaDe(d, n as Mov);
  if (caja && cuentaEn(x, caja, anclas)) {
    const dd = e1[caja], exacto = n.tipo === 'traslado' && esCaja(d, n.cuenta) && esCaja(d, n.cuenta_origen) && cuentaEn(x, n.cuenta!, anclas);
    const modo = n.tipo === 'gasto' ? 'gasto' : n.tipo === 'ingreso' ? 'ingreso' : dd < 0 ? 'sale' : 'entra';
    return { n, pedido: {
      modo, dir: dd < 0 ? -1 : 1, monto: Math.abs(dd), caja, exacto, destino: exacto ? n.cuenta : null,
      base: baseSin(d, x, caja, anclas), mbase: monBaseSin(d, x, caja, anclas), baseDest: exacto ? baseSin(d, x, n.cuenta!, anclas) : null,
      titulo: `${NOMT[n.tipo]} de ${money(n.monto)}`, sub: (n.nota || n.categoria || 'En efectivo') + ' · editado',
    } };
  }
  Object.assign(n, { billetes: null, monedas: 0, monedas_det: null });
  return { n, pedido: null };
}
/** para saber si las partes cambiaron (firmaPartes) */
export const firmaPartes = (l: { categoria: string; monto: number | string; nota: string | null }[] | null) =>
  JSON.stringify((l || []).map((p) => [p.categoria, Number(p.monto), p.nota || null]));
