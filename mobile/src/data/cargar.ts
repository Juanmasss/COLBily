import type { SupabaseClient } from '@supabase/supabase-js';
import { hoyISO, finMes, iniMes } from '@/core/fechas';
import type { Apariencia, Bolsillo, Categoria, Cuenta, Datos, MovMes, Prestamo, PrestamoPago, PrestamoPersona, Recordatorio } from './tipos';

/**
 * Carga lo que muestran Cartera y Anotar, con las MISMAS consultas de la web (cargar() en index.html).
 * Los saldos los calcula tu base (saldos_cuentas): la app no los recalcula.
 */
const NUM = ['saldo', 'saldo_inicial', 'corte_anterior', 'corte_actual', 'total_pagar', 'cuotas_futuras'] as const;

export class ErrorCarga extends Error {
  sinInstalar: boolean;
  constructor(msg: string, sinInstalar = false) {
    super(msg);
    this.sinInstalar = sinInstalar;
  }
}

export async function cargarDatos(sb: SupabaseClient, logoPrevio?: { v: string | null; logo: string | null }): Promise<Datos> {
  const hoy = hoyISO();
  const h = new Date();
  const [sc, cat, bw, ap, bo, cx, mo, cm, pr, pq, av, ae, cdp, mes, info, bi, ppe] = await Promise.all([
    sb.rpc('saldos_cuentas', { p_hoy: hoy }),
    sb.from('categorias').select('*').order('orden').order('nombre'),
    sb.rpc('billeteras'),
    sb.from('config').select('tema,app_nombre,usuario_nombre,logo_v,edicion').eq('id', 1),
    sb.rpc('bolsillos_saldos'),
    sb.from('cuentas').select('id,interes_tasa,interes_periodo,interes_liquida,interes_desde,guarda_monedas'),
    sb.rpc('monederos'),
    sb.from('config').select('contar_monedas').eq('id', 1),
    sb.from('prestamos').select('*').order('fecha', { ascending: false }).order('created_at', { ascending: false }),
    sb.from('prestamo_pagos').select('*').order('fecha').order('created_at'),
    sb.from('avisos').select('id,tipo').is('borrado_en', null),
    sb.from('aviso_envios').select('id,aviso_id,titulo,ultimo,listo_en').order('ultimo', { ascending: false }).limit(60),
    sb.from('cuentas').select('id,dia_pago'),
    sb.rpc('buscar_movimientos', { p_desde: iniMes(h.getFullYear(), h.getMonth()), p_hasta: finMes(h.getFullYear(), h.getMonth()), p_limite: 1, p_offset: 0 }),
    sb.rpc('colbily_info'),
    sb.from('billetera_inicial').select('cuenta,actualizado_en'),
    sb.from('prestamo_personas').select('*').order('orden').order('nombre'),
  ]);
  const err = [sc, cat].find((x) => x.error)?.error;
  if (err) throw new ErrorCarga(err.message, err.code === 'PGRST202');

  const ext: Record<string, { interes_tasa: number | null; interes_periodo: string | null; interes_liquida: string | null; interes_desde: string | null; guarda_monedas: boolean }> = {};
  if (!cx.error) for (const r of cx.data ?? []) ext[r.id] = r;
  const dp: Record<string, number | null> = {};
  if (!cdp.error) for (const r of cdp.data ?? []) dp[r.id] = r.dia_pago;
  const cuentas: Cuenta[] = (sc.data ?? []).map((k: Record<string, unknown>) => {
    const o = { ...k } as Record<string, unknown>;
    for (const c of NUM) o[c] = Number(o[c]) || 0;
    const e = ext[String(k.id)];
    return {
      ...(o as unknown as Cuenta),
      guarda_monedas: !!e?.guarda_monedas,
      interes_tasa: e?.interes_tasa != null ? Number(e.interes_tasa) : null,
      interes_periodo: e?.interes_periodo ?? null, interes_liquida: e?.interes_liquida ?? null, interes_desde: e?.interes_desde ?? null,
      dia_pago: dp[String(k.id)] ?? null,
    };
  });

  const porDen = (filas: { cuenta: string; denominacion: number; cantidad: number }[] | null) => {
    const r: Record<string, Record<number, number>> = {};
    for (const f of filas ?? []) if (f.cantidad) (r[f.cuenta] ??= {})[f.denominacion] = Number(f.cantidad);
    return r;
  };

  const a: Record<string, unknown> = !ap.error && ap.data?.[0] ? ap.data[0] : {};
  let logo: string | null = null;
  const logoV = (a.logo_v as string) || null;
  if (logoV) {
    if (logoPrevio && logoPrevio.v === logoV) logo = logoPrevio.logo;
    else {
      const r = await sb.from('config').select('logo').eq('id', 1);
      logo = (!r.error && r.data?.[0]?.logo) || null;
    }
  }
  const apariencia: Apariencia = {
    tema: (a.tema as string) || 'principal',
    app_nombre: (a.app_nombre as string) || 'COLBily',
    usuario_nombre: (a.usuario_nombre as string) || '',
    logo, logo_v: logoV,
    edicion: a.edicion === 'business' ? 'business' : 'personal',
  };

  // recordatorios sin marcar listos (igual que pintarAvPend en la web)
  const tipos: Record<string, string> = {};
  if (!av.error) for (const x of av.data ?? []) tipos[x.id] = x.tipo;
  const lim = Date.now() - 40 * 864e5;
  const recordatorios: Recordatorio[] = av.error || ae.error ? [] : (ae.data ?? [])
    .filter((e) => !e.listo_en && ['recordatorio', 'tarjeta'].includes(tipos[e.aviso_id]) && new Date(e.ultimo).getTime() > lim)
    .slice(0, 3)
    .map((e) => ({ id: e.id, titulo: e.titulo, ultimo: e.ultimo }));

  const m = !mes.error && mes.data ? (mes.data as { total: number; filas: MovMes['ultimo'][] }) : null;

  return {
    cuentas,
    categorias: (cat.data ?? []) as Categoria[],
    bolsillos: bo.error ? [] : (bo.data ?? []).map((b: Bolsillo) => ({ ...b, saldo: Number(b.saldo) || 0, usos: Number(b.usos) || 0 })),
    billeteras: bw.error ? {} : porDen(bw.data),
    monederos: mo.error ? {} : porDen(mo.data),
    contarMonedas: !cm.error && !!cm.data?.[0]?.contar_monedas,
    prestamos: pr.error ? null : ((pr.data ?? []) as Prestamo[]).map((p) => ({ ...p, monto: Number(p.monto), perdonado: Number(p.perdonado) || 0 })),
    prestamoPagos: pq.error ? [] : ((pq.data ?? []) as PrestamoPago[]).map((x) => ({ ...x, monto: Number(x.monto) })),
    prestamoPersonas: ppe.error ? [] : (ppe.data ?? []) as PrestamoPersona[],
    apariencia,
    recordatorios,
    mes: m ? { total: Number(m.total) || 0, ultimo: m.filas?.[0] ?? null } : null,
    version: !info.error ? Number((info.data as { version?: number })?.version) || null : null,
    info: { movimientos: !info.error ? Number((info.data as { movimientos?: number })?.movimientos) || 0 : 0, primer: !info.error ? (info.data as { primer_movimiento?: string })?.primer_movimiento ?? null : null },
    anclas: anclasDe(bi.error ? [] : bi.data ?? []),
    cargadoEn: Date.now(),
  };
}

/** cuándo se contaron por última vez los billetes de cada cuenta (ANCLAS de la web) */
function anclasDe(filas: { cuenta: string; actualizado_en: string }[]) {
  const r: Record<string, number> = {};
  for (const f of filas) { const t = new Date(f.actualizado_en).getTime(); if (!r[f.cuenta] || t > r[f.cuenta]) r[f.cuenta] = t; }
  return r;
}
