import type { Datos } from '@/data/tipos';
import { tarjAct } from './cuentas';
import { activaEn, diaDe, diaEn, horaTxt, listasAct, lidDe, pagoDe, precioEn, type DatosCobros } from './cobros';
import { cap, DIAS_N, fechaD, iso, MESES_N } from './fechas';
import { money } from './pesos';
import { pCuotaValor, pCuotasPagadas, pSaldoD } from './prestamos';

/**
 * Avisos y recordatorios, como la web (AV_INFO, cuandoTxt, filaAviso, abrirAviso, verAviso).
 * En la web los manda tu Supabase como notificaciones push. En la app son notificaciones LOCALES:
 * el teléfono las programa con lo que sabe ahora (planear(), con los mismos textos de avisos_revisar en la base)
 * y las vuelve a programar cada vez que cambian tus datos.
 */
export type Aviso = {
  id: string; tipo: string; titulo: string; nota: string | null; activo: boolean; cada: 'mes' | 'semana' | 'dia' | 'una';
  dia: number | null; fecha: string | null; hora: string; repetir_min: number | null; dias_antes: number | null; orden: number;
  creado_en?: string; borrado_en?: string | null;
};
export type Envio = { id: string; aviso_id: string; clave?: string; titulo: string; cuerpo: string | null; primero?: string; ultimo: string; veces?: number; listo_en: string | null };

export const SEMANA = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
export const SIN_EDITAR = ['automaticos', 'seguridad'];
/** los que en el teléfono no se pueden programar: dependen de algo que pasa en la base (una sesión nueva, un cobro que se marcó solo) */
export const SOLO_WEB = ['automaticos', 'seguridad'];
export const REPETIR: [number | null, string][] = [[null, 'No, avisar una vez'], [15, 'Cada 15 minutos'], [30, 'Cada 30 minutos'], [60, 'Cada hora'], [120, 'Cada 2 horas'], [240, 'Cada 4 horas'], [1440, 'Cada día']];
export const ANTES_TARJETA = [0, 1, 2, 3, 4, 5, 7, 10];
export const ANTES_PRESTAMOS = [7, 15, 30, 45, 60, 90];
export const hhmm = (h: string | null | undefined) => String(h || '09:00').slice(0, 5);
export const repTxt = (m: number | null | undefined) => (!m ? '' : m < 60 ? `se repite cada ${m} min` : m === 60 ? 'se repite cada hora' : m < 1440 ? `se repite cada ${m / 60} horas` : 'se repite cada día');
const antesTxt = (n: number) => (n === 0 ? 'El mismo día' : `${n} ${n === 1 ? 'día' : 'días'} antes`);
export const antesOpc = (tipo: string): [number, string][] =>
  tipo === 'tarjeta' ? ANTES_TARJETA.map((n) => [n, antesTxt(n)]) : ANTES_PRESTAMOS.map((n) => [n, `${n} días`]);

type Info = { ico: string; c: string; d: (a: Aviso, d: Datos) => string; sub?: string };
export const AV_INFO: Record<string, Info> = {
  tarjeta: { ico: '💳', c: '#8B5CF6', d: (a, d) => `${antesTxt(a.dias_antes ?? 3)} del día de pago, ${horaTxt(hhmm(a.hora))}${a.repetir_min ? ' · ' + repTxt(a.repetir_min) : ''}`
      + (tarjAct(d).length && !tarjAct(d).some((k) => k.dia_pago) ? ' · falta el día de pago de tu tarjeta (Cuentas y tarjetas)' : ''),
    sub: 'Te avisa antes del día límite de pago con lo que debes del corte. Cada tarjeta necesita su “día límite de pago” (Más › Cuentas y tarjetas).' },
  cobros: { ico: '💰', c: '#34D399', d: (a) => `Desde el día de cada cobro o pago, ${horaTxt(hhmm(a.hora))}, un aviso al día hasta que lo marques`,
    sub: 'Un aviso al día por lista con lo que falta: quién no te ha pagado y qué no has pagado (desde su día). Los que se marcan solos no cuentan.' },
  prestamos: { ico: '🤝', c: '#F472B6', d: (a) => `El día de cada cuota y, si alguien lleva ${a.dias_antes ?? 30} días sin pagarte, una vez por semana · ${horaTxt(hhmm(a.hora))}`,
    sub: 'Te recuerda cobrar: el día de cada cuota (préstamos a cuotas) y, una vez por semana, a quien ya lleva un tiempo debiéndote.' },
  automaticos: { ico: '⚡', c: '#FBBF24', d: () => 'Cuando un cobro o un pago se marca solo' },
  resumen: { ico: '📊', c: '#3B9EFF', d: (a) => `El último día del mes, ${horaTxt(hhmm(a.hora))}: gastos, ingresos e intereses`,
    sub: 'El último día de cada mes: cuánto gastaste, cuánto entró y cuánto te dieron de intereses.' },
  anotar: { ico: '✍️', c: '#22D3EE', d: (a) => `Todos los días, ${horaTxt(hhmm(a.hora))}, si ese día no anotaste nada`, sub: 'En la noche, solo si ese día no anotaste ningún movimiento.' },
  seguridad: { ico: '🔐', c: '#F87171', d: () => 'Cuando alguien entra a tu cuenta (correo, contraseña y código)' },
};
const diaTxtCap = (dd: number) => (dd >= 31 ? 'El último día de cada mes' : dd === 1 ? 'El primero de cada mes' : `El ${dd} de cada mes`);
export function cuandoTxt(a: Pick<Aviso, 'cada' | 'dia' | 'fecha' | 'hora'>) {
  const h = horaTxt(hhmm(a.hora));
  if (a.cada === 'dia') return `Todos los días, ${h}`;
  if (a.cada === 'semana') return `Cada ${SEMANA[(a.dia || 1) - 1]}, ${h}`;
  if (a.cada === 'una') { if (!a.fecha) return 'Una vez'; const x = fechaD(a.fecha); return `El ${x.getDate()} de ${MESES_N[x.getMonth()]} de ${x.getFullYear()}, ${h}`; }
  return `${diaTxtCap(a.dia || 1)}, ${h}`;
}
export function subAviso(a: Aviso, d: Datos) {
  if (a.tipo !== 'recordatorio') return (AV_INFO[a.tipo]?.d(a, d)) ?? '';
  return `${cuandoTxt(a)}${a.repetir_min ? ' · ' + repTxt(a.repetir_min) : ''}${a.nota ? ' · con nota' : ''}`;
}
/** las líneas de la nota, cada una con lo que se copia (si tiene "Algo: valor", se copia el valor) */
export function lineasNota(nota: string | null | undefined) {
  return String(nota || '').split('\n').map((x) => x.trim()).filter(Boolean).map((l) => {
    const url = /^https?:\/\/\S+$/i.test(l);
    return { texto: l, url, copiar: url ? l : l.includes(':') ? l.slice(l.indexOf(':') + 1).trim() : l };
  });
}
/** "hace 5 min", "hoy 9:00 a. m.", "ayer…", "12 de dic" (cuandoFue de la web) */
export function cuandoFue(f: string, ahora = new Date()) {
  const x = new Date(f), min = Math.round((ahora.getTime() - x.getTime()) / 6e4);
  if (min < 1) return 'ahora';
  if (min < 60) return `hace ${min} min`;
  const h = horaTxt(`${x.getHours()}:${x.getMinutes()}`);
  const dias = Math.round((new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate()).getTime() - new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime()) / 864e5);
  if (dias === 0) return `hoy ${h}`;
  if (dias === 1) return `ayer ${h}`;
  return `${x.getDate()} de ${MESES_N[x.getMonth()].slice(0, 3)}${x.getFullYear() !== ahora.getFullYear() ? ` de ${x.getFullYear()}` : ''}`;
}
/** a dónde lleva tocar un aviso de la app */
export const IR_DE: Record<string, [string, string]> = {
  tarjeta: ['💳 Ver la tarjeta', '/'], cobros: ['💰 Abrir Cobros', '/cobros'], automaticos: ['💰 Abrir Cobros', '/cobros'],
  prestamos: ['🤝 Abrir Préstamos', '/prestamos'], resumen: ['📊 Ver Datos', '/datos'], anotar: ['✍️ Anotar', '/anotar'],
};

/* ================= el plan de notificaciones del teléfono ================= */
export type Plan = { cuando: Date; titulo: string; cuerpo: string; aviso_id: string; clave: string; tipo: string };
export type Extra = { C: DatosCobros | null; anotadoHoy: boolean; listos: Set<string> };
const conHora = (f: Date, h: string) => { const [H, M] = hhmm(h).split(':').map(Number); return new Date(f.getFullYear(), f.getMonth(), f.getDate(), H, M || 0, 0, 0); };
const masDias = (f: Date, n: number) => new Date(f.getFullYear(), f.getMonth(), f.getDate() + n);
const isoDow = (f: Date) => ((f.getDay() + 6) % 7) + 1;
const NOCHE = 22;
/** la primera vez a su hora y, si se repite, cada tanto hasta las 10 de la noche (como avisos_tocar) */
function veces(base: Date, rep: number | null, dias = 3) {
  const L = [base];
  if (!rep) return L;
  if (rep >= 1440) { for (let i = 1; i < dias; i++) L.push(masDias(base, i)); return L.map((x) => new Date(x.getFullYear(), x.getMonth(), x.getDate(), base.getHours(), base.getMinutes())); }
  for (let t = new Date(base.getTime() + rep * 6e4); t.getHours() < NOCHE && t.getDate() === base.getDate() && L.length < 12; t = new Date(t.getTime() + rep * 6e4)) L.push(t);
  return L;
}
const VENTANA = 14, MAX = 60;

export function planear(d: Datos, avisos: Aviso[], X: Extra, ahora = new Date()): Plan[] {
  const P: Plan[] = [];
  const hoy = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate());
  const agregar = (a: Aviso, clave: string, titulo: string, cuerpo: string, fechas: Date[]) => {
    if (X.listos.has(`${a.id}|${clave}`)) return;
    fechas.filter((f) => f > ahora).forEach((cuando) => P.push({ cuando, titulo, cuerpo, aviso_id: a.id, clave, tipo: a.tipo }));
  };
  for (const a of avisos.filter((x) => x.activo && !x.borrado_en).sort((x, y) => x.orden - y.orden)) {
    if (a.tipo === 'recordatorio') {
      const ocs: Date[] = [];
      if (a.cada === 'una') { if (a.fecha) ocs.push(fechaD(a.fecha)); }
      else if (a.cada === 'mes') { for (let k = -1; k <= 1; k++) ocs.push(diaEn(hoy.getFullYear(), hoy.getMonth() + k, a.dia || 1)); }
      else for (let i = -1; i <= VENTANA; i++) { const f = masDias(hoy, i); if (a.cada === 'dia' || isoDow(f) === (a.dia || 1)) ocs.push(f); }
      const creado = a.creado_en ? new Date(a.creado_en).getTime() - 6e4 : 0;
      for (const o of ocs) {
        const base = conHora(o, a.hora);
        if (base.getTime() < creado) continue;
        const cuerpo = String(a.nota || '').split('\n')[0].trim() || 'Toca para ver los detalles y marcarlo listo';
        agregar(a, iso(o), a.titulo, cuerpo, veces(base, a.repetir_min));
      }
    } else if (a.tipo === 'tarjeta') {
      for (const k of tarjAct(d).filter((x) => x.dia_pago)) {
        let dp = diaEn(hoy.getFullYear(), hoy.getMonth(), k.dia_pago!);
        if (dp < hoy) dp = diaEn(hoy.getFullYear(), hoy.getMonth() + 1, k.dia_pago!);
        const v1 = Number(k.corte_anterior) || 0, v2 = Number(k.total_pagar) || 0;
        if (v1 <= 0) continue;
        const ini = masDias(dp, -(a.dias_antes ?? 3));
        const cuerpo = `Del corte: ${money(v1)}${v2 > v1 ? ` · con lo de este mes: ${money(v2)}` : ''} · paga antes del ${dp.getDate()} de ${MESES_N[dp.getMonth()]}`;
        const clave = `tc:${k.id}:${iso(dp)}`;
        const dias: Date[] = [];
        for (let f = ini; f <= dp; f = masDias(f, 1)) dias.push(f);
        const fechas = a.repetir_min && a.repetir_min >= 1440 ? dias.map((f) => conHora(f, a.hora)) : veces(conHora(ini, a.hora), a.repetir_min);
        if (X.listos.has(`${a.id}|${clave}`)) continue;
        fechas.filter((f) => f > ahora).forEach((cuando) => {
          const faltan = Math.round((dp.getTime() - new Date(cuando.getFullYear(), cuando.getMonth(), cuando.getDate()).getTime()) / 864e5);
          const titulo = `💳 ${k.nombre}: ${faltan === 0 ? 'hoy es el último día para pagar' : faltan === 1 ? 'mañana es el último día para pagar' : `faltan ${faltan} días para pagar`}`;
          P.push({ cuando, titulo, cuerpo, aviso_id: a.id, clave, tipo: a.tipo });
        });
      }
    } else if (a.tipo === 'cobros' && X.C) {
      const C = X.C;
      for (let i = 0; i <= 7; i++) {
        const f = masDias(hoy, i), mk = iso(new Date(f.getFullYear(), f.getMonth(), 1));
        for (const l of listasAct(C)) {
          const quien = C.personas.filter((p) => lidDe(p) === l.id && !p.auto_cuenta && activaEn(p, mk) && !pagoDe(C, p.id, mk))
            .map((p) => ({ p, dia: diaEn(f.getFullYear(), f.getMonth(), diaDe(C, p)), monto: precioEn(C, p.id, mk) }))
            .filter((x) => x.dia <= f && x.monto > 0)
            .sort((x, y) => x.dia.getTime() - y.dia.getTime() || x.p.nombre.localeCompare(y.p.nombre));
          if (!quien.length) continue;
          const tot = quien.reduce((s, x) => s + x.monto, 0), n = quien.length;
          const titulo = l.tipo === 'gasto' ? `📅 ${n} ${n === 1 ? 'pago por hacer' : 'pagos por hacer'} · ${money(tot)}` : `💰 ${n} ${n === 1 ? 'cobro pendiente' : 'cobros pendientes'} · ${money(tot)}`;
          agregar(a, `cobros:${l.id}:${iso(f)}`, titulo, `${l.nombre}: ${quien.map((x) => `${x.p.nombre} ${money(x.monto)}`).join(', ')}`, [conHora(f, a.hora)]);
        }
      }
    } else if (a.tipo === 'prestamos' && d.prestamos) {
      for (const p of d.prestamos.filter((x) => (Number(x.cuotas) || 1) > 1 && pSaldoD(d, x) > 0)) {
        const f0 = fechaD(p.fecha), pag = pCuotasPagadas(d, p), n = Number(p.cuotas);
        for (let i = 1; i <= n; i++) {
          const f = diaEn(f0.getFullYear(), f0.getMonth() + i, f0.getDate());
          if (i <= pag || f < hoy || f > masDias(hoy, 31)) continue;
          agregar(a, `pcuota:${p.id}:${i}`, `🤝 ${p.persona.trim()}: cuota ${i} de ${n}`,
            `Recuérdale: ${money(pCuotaValor(p))}${p.nota?.trim() ? ` · ${p.nota.trim()}` : ''}${i - pag > 1 ? ` (van ${i - pag} cuotas sin pagar)` : ''}`, [conHora(f, a.hora)]);
        }
      }
      const lim = masDias(hoy, -(a.dias_antes ?? 30));
      const por: Record<string, { nombre: string; saldo: number; desde: Date }> = {};
      for (const p of d.prestamos.filter((x) => (Number(x.cuotas) || 1) <= 1 && pSaldoD(d, x) > 0 && fechaD(x.fecha) <= lim)) {
        const k = p.persona.trim().toLocaleLowerCase('es'), f = fechaD(p.fecha);
        const o = (por[k] ??= { nombre: p.persona.trim(), saldo: 0, desde: f });
        o.saldo += pSaldoD(d, p); if (f < o.desde) o.desde = f;
      }
      for (const [k, o] of Object.entries(por)) {
        for (let s = 0; s < 2; s++) {
          const lunes = masDias(hoy, ((8 - isoDow(hoy)) % 7 || 7) + 7 * s);
          const dias = Math.round((lunes.getTime() - o.desde.getTime()) / 864e5);
          agregar(a, `pdebe:${k}:${iso(lunes)}`, `🤝 ${o.nombre} te debe ${money(o.saldo)}`,
            `Desde el ${o.desde.getDate()} de ${MESES_N[o.desde.getMonth()]} (${dias} días). Toca para ver los préstamos.`, [conHora(lunes, a.hora)]);
        }
      }
    } else if (a.tipo === 'resumen') {
      for (let k = 0; k <= 1; k++) {
        const f = diaEn(hoy.getFullYear(), hoy.getMonth() + k, 31);
        agregar(a, `resumen:${iso(new Date(f.getFullYear(), f.getMonth(), 1))}`, `📊 Así te fue en ${MESES_N[f.getMonth()]}`,
          'Toca para ver cuánto gastaste, cuánto entró y los intereses del mes.', [conHora(f, a.hora)]);
      }
    } else if (a.tipo === 'anotar') {
      for (let i = X.anotadoHoy ? 1 : 0; i <= 7; i++) {
        const f = masDias(hoy, i);
        agregar(a, `anotar:${iso(f)}`, '✍️ ¿Anotaste lo de hoy?', 'Hoy no has anotado nada en COLBily. Si gastaste algo, anótalo antes de que se te olvide.', [conHora(f, a.hora)]);
      }
    }
  }
  return P.filter((x) => x.cuando.getTime() - ahora.getTime() <= 45 * 864e5).sort((x, y) => x.cuando.getTime() - y.cuando.getTime()).slice(0, MAX);
}
/** "lunes 15 de diciembre, 9:00 a. m." (para la lista de las que vienen) */
export const cuandoPlan = (f: Date) => `${cap(DIAS_N[f.getDay()])} ${f.getDate()} de ${MESES_N[f.getMonth()]}, ${horaTxt(`${f.getHours()}:${f.getMinutes()}`)}`;
