/**
 * Categorías, como la web (pintarCatsPag, abrirCat, pintarCatModal, el modal de emojis).
 * Borrar una categoría la manda a la papelera: sus movimientos siguen con ella. Renombrar cambia el nombre en sus movimientos.
 */
export type CatUso = { id: string; nombre: string; tipo: 'gasto' | 'ingreso'; icono: string; orden: number; usos: number; borrada: boolean };
export const PROTEGIDAS = ['Ajuste de cuadre', 'Cobro suscripciones'];
export const EMOJIS: Record<'gasto' | 'ingreso', string[]> = {
  gasto: ['🍔', '🛒', '⛽', '🚕', '🏠', '💊', '🎮', '📺', '👕', '🐶', '✈️', '📚', '🍺', '☕', '💡', '🎁', '🏍️', '🔧', '💈', '🎬', '🏥', '🧴', '🎓', '💳'],
  ingreso: ['💰', '💵', '💸', '💻', '🧾', '🤝', '🏷️', '🎁', '↩️', '📈', '🛠️', '🏆'],
};
export const listaTipo = (L: CatUso[], t: string) => L.filter((c) => c.tipo === t && !c.borrada && c.nombre !== 'Ajuste de cuadre');
export const usosTxt = (n: number) => (Number(n) ? `${n} movimiento${Number(n) === 1 ? '' : 's'}` : 'sin movimientos');
export const resumenCats = (L: { tipo: string; nombre: string; borrada_en?: string | null }[]) => {
  const A = L.filter((c) => !c.borrada_en), g = A.filter((c) => c.tipo === 'gasto' && c.nombre !== 'Ajuste de cuadre').length, i = A.filter((c) => c.tipo === 'ingreso').length;
  const pap = L.length - A.length;
  return `${g} de gasto · ${i} de ingreso${pap ? ` · ${pap} en la papelera` : ' · crear, editar y borrar'}`;
};
/** subir o bajar una: el nuevo orden de ids de ese tipo */
export function mover(L: CatUso[], tipo: string, id: string, paso: number) {
  const T = listaTipo(L, tipo), i = T.findIndex((c) => c.id === id), j = i + paso;
  if (i < 0 || j < 0 || j >= T.length) return null;
  [T[i], T[j]] = [T[j], T[i]];
  return T.map((c) => c.id);
}
/** el primer emoji (o carácter) de lo que se escribió */
export function primerEmoji(s: string) {
  s = (s || '').trim(); if (!s) return '';
  try {
    const it = new Intl.Segmenter('es', { granularity: 'grapheme' }).segment(s)[Symbol.iterator]().next();
    return it.value ? it.value.segment : s;
  } catch { return [...s].slice(0, 2).join(''); }
}
export type FormCat = { id: string | null; nombre: string; tipo: 'gasto' | 'ingreso'; icono: string; usos: number; nombre0: string };
export const abrirCat = (L: CatUso[], id: string | null, tipo: 'gasto' | 'ingreso'): FormCat => {
  const c = id ? L.find((x) => x.id === id) : null;
  return c ? { id: c.id, nombre: c.nombre, tipo: c.tipo, icono: c.icono, usos: Number(c.usos), nombre0: c.nombre } : { id: null, nombre: '', tipo, icono: EMOJIS[tipo][0], usos: 0, nombre0: '' };
};
export function vistaCat(L: CatUso[], f: FormCat) {
  const prot = PROTEGIDAS.includes(f.nombre0) && !!f.id, fijo = prot || f.usos > 0;
  const sug = EMOJIS[f.tipo].includes(f.icono) || !f.icono ? EMOJIS[f.tipo] : [f.icono, ...EMOJIS[f.tipo]];
  return {
    titulo: f.id ? 'Editar categoría' : 'Nueva categoría',
    sub: f.id ? (f.usos ? `Tiene ${f.usos} movimiento${f.usos === 1 ? '' : 's'}` : 'Sin movimientos todavía') : 'Aparece en Anotar movimiento, en el buscador y en las gráficas',
    prot, fijo, sug,
    hint: prot ? 'La usa la app por dentro: solo se le puede cambiar el ícono.' : f.usos ? 'El tipo no se puede cambiar porque ya tiene movimientos.' : '',
    papelera: f.id ? [] : L.filter((c) => c.borrada && c.tipo === f.tipo),
    puedeBorrar: !!f.id && !prot,
  };
}
export function validarCat(f: FormCat) {
  const nombre = f.nombre.trim(), icono = primerEmoji(f.icono) || '•';
  if (!nombre) return { ok: false as const, err: 'Ponle un nombre' };
  const renombra = !!f.id && nombre !== f.nombre0 && f.usos > 0;
  return { ok: true as const, nombre, icono, confirmar: renombra ? `Los ${f.usos} movimientos de "${f.nombre0}" pasan a llamarse "${nombre}". ¿Sigo?` : null };
}
export const avisoBorrarCat = (f: FormCat) =>
  `Deja de salir para anotar, pero ${f.usos ? `sus ${f.usos} movimiento${f.usos === 1 ? '' : 's'} siguen` : 'si tiene movimientos siguen'} con esa categoría. La recuperas cuando quieras.`;

/* ---------------- todos los emojis (emojis.json de la web, con nombres en español para buscar) ---------------- */
export const sinT = (s: string) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
export const EMO_GRUPOS: [string, string][] = [['😀', 'Caras'], ['👋', 'Personas'], ['🐶', 'Animales y naturaleza'], ['🍔', 'Comida y bebida'],
  ['✈️', 'Viajes y lugares'], ['⚽', 'Actividades'], ['💡', 'Objetos'], ['🔣', 'Símbolos'], ['🏁', 'Banderas']];
export const EMO_FAV = [...new Set([...EMOJIS.gasto, ...EMOJIS.ingreso, '🍕', '🥩', '🍎', '🧋', '🍷', '🍻', '🛵', '🚗', '🚌', '🚇', '🅿️', '🚲',
  '🧰', '🛋️', '🧹', '🧺', '💧', '🔥', '📱', '💻', '🎧', '🎵', '✏️', '🦷', '👓', '💇', '👟', '👜', '💍', '🎉', '🐱', '🌱', '🏖️', '🏨',
  '🎟️', '⚽', '🏋️', '💪', '🏦', '🪙', '📉', '💼', '👶', '❤️', '🙏', '📦', '🚚', '🔒', '🤖', '🧾', '🎂', '🛍️', '🍼'])];
export type Emo = { e: string; g: number; t: string };
export const leerEmojis = (j: { e: [string, number, string][] }): Emo[] => j.e.map(([e, g, t]) => ({ e, g: Number(g) || 0, t: String(t || '') }));
export function filtrarEmojis(E: Emo[], q: string, grupo: number) {
  const s = sinT(q.trim());
  if (!s && grupo < 0) return EMO_FAV;
  if (s) { const ws = s.split(/\s+/); return E.filter((x) => ws.every((w) => x.t.includes(w))).map((x) => x.e); }
  return E.filter((x) => x.g === grupo).map((x) => x.e);
}
