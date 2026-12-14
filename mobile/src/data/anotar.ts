import type { SupabaseClient } from '@supabase/supabase-js';
import { calcularCuotas, type Cuotas } from '@/core/cuotas';
import { ctaNom, esCaja, esTC, plataAct } from '@/core/cuentas';
import { money } from '@/core/pesos';
import type { Pedido } from '@/core/billetes';
import { textoError } from '@/core/movs';
import type { Datos } from './tipos';

/**
 * Anotar un movimiento: arma las MISMAS filas que la web (el clic de "Guardar movimiento" en index.html,
 * con dividir en categorías, pagar con varias carteras y los billetes del efectivo) y las guarda igual.
 * Tests: tests/anotar.test.ts y la prueba contra una base local (tests/integracion).
 */
export type TipoMov = 'gasto' | 'ingreso' | 'pago_tc' | 'traslado';
export type Parte = { categoria: string; monto: string; nota: string };
export type Otra = { cuenta: string; monto: string };
export type Formulario = {
  tipo: TipoMov;
  kind: 'cta' | 'tc';          // gasto: con cuenta o con tarjeta
  selCta: string | null;       // la cuenta (de dónde sale / a dónde entra)
  selTc: string | null;        // la tarjeta (gasto con tarjeta o la que se paga)
  destino: string | null;      // traslado: a dónde va
  selBol: string;              // bolsillo de la cuenta ('' = sin dividir)
  selBolDest: string;          // traslado: bolsillo de destino
  categoria: string | null;
  monto: string;               // como lo da el campo de pesos: "1019916.64"
  fecha: string;               // "2026-12-14"
  nota: string;
  cuotas: Cuotas;
  dividir?: Parte[] | null;    // dividido en varias categorías (null = no)
  varias?: Otra[] | null;      // pagado/recibido con varias carteras (null = no)
};

export type Fila = {
  cuenta: string; tipo: TipoMov; monto: number; fecha: string; nota: string | null;
  cuenta_origen?: string; categoria?: string | null; bolsillo?: string; bolsillo_origen?: string;
  cuotas?: number; cuota_valor?: number | null; tasa_mensual?: number | null; pago_grupo?: string;
  billetes?: Record<number, number> | null; monedas?: number; monedas_det?: Record<number, number> | null;
};
export type ParteGuardada = { categoria: string; monto: number; nota: string | null };

/** el plan para guardar: las filas (1, o varias si es con varias carteras), las partes si está
 *  dividido, y por cada fila si hay que contar billetes (null = no es efectivo) */
export type Plan =
  | { ok: true; filas: Fila[]; partes: ParteGuardada[] | null; pedidos: (Pedido | null)[] }
  | { ok: false; err: string };

const r2 = (n: unknown) => Math.round((Number(n) || 0) * 100) / 100;

/** dividir: lo mismo que datos() de crearDivision en la web */
export function datosDivision(partes: Parte[]):
  | { ok: true; partes: ParteGuardada[]; mayor: string; total: number } | { ok: false; err: string } {
  const ps = partes.map((p) => ({ categoria: p.categoria, monto: r2(p.monto), nota: (p.nota || '').trim() || null }));
  if (ps.length < 2) return { ok: false, err: 'Para dividir hacen falta al menos 2 partes' };
  const i = ps.findIndex((p) => !p.categoria); if (i >= 0) return { ok: false, err: `Escoge la categoría de la parte ${i + 1}` };
  const j = ps.findIndex((p) => !(p.monto > 0)); if (j >= 0) return { ok: false, err: `Escribe el monto de la parte ${j + 1}` };
  const mayor = ps.slice().sort((a, b) => b.monto - a.monto)[0].categoria;
  return { ok: true, partes: ps, mayor, total: sumaPartes(partes) };
}
export const sumaPartes = (partes: Parte[]) => r2(partes.reduce((a, p) => a + r2(p.monto), 0));

/** ¿se puede pagar con varias carteras? (igual que aplica() de PGA en la web) */
export const variasAplica = (d: Datos, f: Pick<Formulario, 'tipo' | 'kind' | 'selCta' | 'dividir'>) =>
  ((f.tipo === 'gasto' && f.kind !== 'tc') || f.tipo === 'ingreso') && !f.dividir && !!f.selCta && plataAct(d).length > 1;
export const restoVarias = (total: number, otras: Otra[]) => r2(total - otras.reduce((a, o) => a + r2(o.monto), 0));

export function armar(d: Datos, f: Formulario, nuevoId: () => string): Plan {
  /* dividido: las partes deciden la categoría y el monto (el monto es su suma) */
  const div = (f.tipo === 'gasto' || f.tipo === 'ingreso') && f.dividir ? datosDivision(f.dividir) : null;
  if (div && !div.ok) return div;
  const monto = div && div.ok ? div.total : Number(f.monto);
  if (!monto || monto <= 0) return { ok: false, err: 'Escribe un monto' };
  if (!f.fecha) return { ok: false, err: 'Escribe una fecha' };
  const nota = f.nota || null;
  const partes = div && div.ok ? div.partes : null;
  let fila: Fila;
  if (f.tipo === 'pago_tc') fila = { cuenta: f.selTc!, tipo: 'pago_tc', monto, fecha: f.fecha, cuenta_origen: f.selCta!, nota };
  else if (f.tipo === 'traslado') fila = { cuenta: f.destino!, tipo: 'traslado', monto, fecha: f.fecha, cuenta_origen: f.selCta!, nota };
  else fila = { cuenta: (f.tipo === 'gasto' && f.kind === 'tc' ? f.selTc : f.selCta)!, tipo: f.tipo, monto, fecha: f.fecha,
    categoria: partes && div?.ok ? div.mayor : f.categoria, nota };
  if (!fila.cuenta || (fila.tipo !== 'gasto' && fila.tipo !== 'ingreso' && !fila.cuenta_origen))
    return { ok: false, err: 'Falta escoger la cuenta (o créala en Cuentas y tarjetas)' };
  if (f.tipo === 'pago_tc') { if (f.selBol) fila.bolsillo_origen = f.selBol; }
  else if (f.tipo === 'traslado') { if (f.selBol) fila.bolsillo_origen = f.selBol; if (f.selBolDest) fila.bolsillo = f.selBolDest; }
  else if (!esTC(d, fila.cuenta) && f.selBol) fila.bolsillo = f.selBol;
  if (f.tipo === 'gasto' && esTC(d, fila.cuenta)) {
    const c = calcularCuotas(monto, f.cuotas);
    if (!c.ok) return { ok: false, err: c.err };
    Object.assign(fila, c.fila);
  }

  /* pagado con varias carteras: un movimiento por cartera, todos con el mismo pago_grupo */
  if (f.varias && f.varias.length && (f.tipo === 'gasto' || f.tipo === 'ingreso') && !esTC(d, fila.cuenta)) {
    const j = f.varias.findIndex((o) => !(r2(o.monto) > 0));
    if (j >= 0) return { ok: false, err: `Escribe cuánto fue con ${ctaNom(d, f.varias[j].cuenta)}` };
    const resto = restoVarias(r2(monto), f.varias);
    if (!(resto > 0)) return { ok: false, err: `Con las otras carteras ya suma ${money(r2(monto) - resto)}: a ${ctaNom(d, f.selCta)} no le queda nada. Revisa el monto total.` };
    const g = nuevoId();
    const filas: Fila[] = [{ ...fila, monto: resto, pago_grupo: g },
      ...f.varias.map((o) => ({ tipo: f.tipo, fecha: f.fecha, categoria: fila.categoria, nota, cuenta: o.cuenta, monto: r2(o.monto), pago_grupo: g } as Fila))];
    const ing = f.tipo === 'ingreso';
    return {
      ok: true, filas, partes: null,
      pedidos: filas.map((x, i) => esCaja(d, x.cuenta) ? {
        modo: x.tipo as 'gasto' | 'ingreso', dir: ing ? 1 : -1, monto: Number(x.monto), caja: x.cuenta, exacto: false, destino: null,
        titulo: `${ing ? 'Recibes' : 'Pagas'} ${money(x.monto)} ${ing ? 'en' : 'con'} ${ctaNom(d, x.cuenta)}`,
        sub: `${x.nota || x.categoria || ''} · parte ${i + 1} de ${filas.length} (en total ${money(monto)})`,
      } : null),
    };
  }

  /* ¿toca contar billetes? (cuando sale de una cuenta en efectivo o entra a una) */
  const sale = esCaja(d, fila.cuenta_origen) || (f.tipo === 'gasto' && esCaja(d, fila.cuenta));
  const entra = (f.tipo === 'ingreso' || f.tipo === 'traslado') && esCaja(d, fila.cuenta);
  let pedido: Pedido | null = null;
  if (sale || entra) {
    const exacto = sale && entra;
    const caja = esCaja(d, fila.cuenta_origen) ? fila.cuenta_origen! : fila.cuenta;
    const modo = f.tipo === 'gasto' ? 'gasto' : f.tipo === 'ingreso' ? 'ingreso' : sale ? 'sale' : 'entra';
    const titulo = f.tipo === 'gasto' ? `Gasto de ${money(monto)}` : f.tipo === 'ingreso' ? `Ingreso de ${money(monto)}`
      : f.tipo === 'pago_tc' ? `Pago de ${money(monto)} a ${ctaNom(d, fila.cuenta)}` : `Traslado de ${money(monto)}`;
    pedido = { modo, dir: sale ? -1 : 1, monto, caja, exacto, destino: exacto ? fila.cuenta : null, titulo,
      sub: nota || fila.categoria || (f.tipo === 'traslado' ? `${ctaNom(d, fila.cuenta_origen)} → ${ctaNom(d, fila.cuenta)}` : ctaNom(d, caja)) };
  }
  return { ok: true, filas: [fila], partes, pedidos: [pedido] };
}

/** guarda el plan igual que la web: una fila (y sus partes), o todas las de varias carteras de una vez */
export async function guardarPlan(sb: SupabaseClient, filas: Fila[], partes: ParteGuardada[] | null): Promise<string> {
  if (filas.length > 1) {
    const { error } = await sb.from('movimientos').insert(filas, { defaultToNull: false });
    if (error) throw new Error(/pago_grupo/.test(error.message || '')
      ? 'Tu base todavía no tiene lo de COLBily 3: corre sql/actualizar.sql en Supabase (no borra nada).'
      : 'No pudimos guardar el movimiento. Inténtalo de nuevo.');
    return `Movimiento guardado, ${filas[0].tipo === 'ingreso' ? 'recibido en' : 'pagado con'} ${filas.length} carteras`;
  }
  const { data, error } = await sb.from('movimientos').insert(filas[0]).select('id').single();
  if (error) throw new Error('No pudimos guardar el movimiento. Inténtalo de nuevo.');
  if (partes && partes.length) {
    const r = await sb.rpc('guardar_partes', { p_movimiento: data.id, p_partes: partes });
    if (r.error) {
      await sb.from('movimientos').delete().eq('id', data.id);   // no queda nada a medias
      throw new Error('No se guardó: ' + textoError(r.error));
    }
    return `Movimiento guardado, dividido en ${partes.length} categorías`;
  }
  return 'Movimiento guardado correctamente';
}
