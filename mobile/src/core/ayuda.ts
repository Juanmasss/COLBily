import { AYUDA_WEB, type Articulo } from './ayuda-datos';
import { sinT } from './categorias';

/**
 * Ayuda ("Cómo funciona la app"): los mismos artículos de la web (ayuda-datos.ts se copia de index.html),
 * con los pocos cambios que pide la app del teléfono, y el mismo buscador (sin tildes ni mayúsculas).
 */
const QUITAR = ['Ponerla en el iPhone como una app', 'Cambiar el estilo de la interfaz'];
const CAMBIAR: Record<string, string> = {
  'Activar las notificaciones en tu celular':
    '<p>En <span class="ui-g">Más › Avisos</span> toca <span class="ui-b">🔔 Activar en este teléfono</span> y dale <b>Permitir</b>. Con <span class="ui-b">Probar</span> te llega una de prueba.</p>'
    + '<ul><li>En la app las programa <b>el teléfono</b> con tus datos: te llegan aunque la app esté cerrada, y se vuelven a programar cada vez que abres COLBily o cambian tus datos.</li>'
    + '<li>Cada aparato se activa aparte. Si también activaste las de la web en este mismo teléfono, te pueden llegar dos veces: deja prendidas solo unas.</li>'
    + '<li><b>Seguridad</b> y <b>Cobros automáticos</b> dependen de lo que pasa en tu base: esos llegan desde la web.</li></ul>',
};
const REEMPLAZOS: [RegExp, string][] = [
  [/Ajustes › Notificaciones/g, 'Más › Avisos'],
  [/<p>El Excel se arma <b>en tu celular o computador<\/b>.*?<\/p>/, '<p>El Excel se arma <b>en tu celular</b> y sale la hoja de compartir: <b>Guardar en Archivos</b>, WhatsApp, correo… <b>No se guarda en la app ni en la base</b>, y no queda copia en el teléfono.</p>'],
];
export type ArtAyuda = Articulo & { i: number; busca: string; tn: string; kn: string };
const sinTags = (h: string) => h.replace(/<[^>]+>/g, ' ');
export const AYUDA: ArtAyuda[] = AYUDA_WEB.filter((a) => !QUITAR.includes(a.t)).map((a, i) => {
  let h = CAMBIAR[a.t] ?? a.h;
  for (const [re, x] of REEMPLAZOS) h = h.replace(re, x);
  return { ...a, h, i, busca: sinT(`${a.t} ${a.tema} ${a.k} ${sinTags(h)}`), tn: sinT(a.t), kn: sinT(a.k) };
});
export const TEMAS_AY = ['Todos', ...new Set(AYUDA.map((a) => a.tema))];
/* primero lo que tiene la palabra en el título, después en las palabras clave */
const puntos = (a: ArtAyuda, ws: string[]) => ws.reduce((s, w) => s + (a.tn.includes(w) ? 3 : 0) + (a.kn.includes(w) ? 1 : 0), 0);
export function buscarAyuda(q: string, tema: string) {
  const ws = sinT(q.trim()).split(/\s+/).filter(Boolean);
  let L = AYUDA.filter((a) => (tema === 'Todos' || a.tema === tema) && ws.every((w) => a.busca.includes(w)));
  if (ws.length) L = [...L].sort((x, y) => puntos(y, ws) - puntos(x, ws) || x.i - y.i);
  return { L, ws, cuenta: ws.length ? (L.length ? `${L.length} resultado${L.length === 1 ? '' : 's'}` : '') : '', abierto: ws.length > 0 && L.length <= 3 };
}

/* ---------------- el HTML de los artículos, en un árbol simple ---------------- */
export type Nodo = string | { tag: string; cls: string; kids: Nodo[] };
const ENT: Record<string, string> = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&nbsp;': ' ' };
export function arbol(h: string): Nodo[] {
  const raiz: { tag: string; cls: string; kids: Nodo[] } = { tag: 'raiz', cls: '', kids: [] }, pila = [raiz];
  for (const m of h.matchAll(/<(\/?)([a-z0-9]+)([^>]*)>|([^<]+)/g)) {
    const top = pila[pila.length - 1];
    if (m[4] != null) { const t = m[4].replace(/&[a-z#0-9]+;/g, (e) => ENT[e] ?? e); if (t) top.kids.push(t); continue; }
    if (m[1]) { if (pila.length > 1) pila.pop(); continue; }
    if (m[2] === 'br') { top.kids.push('\n'); continue; }
    const n = { tag: m[2], cls: (m[3].match(/class="([^"]*)"/) || ['', ''])[1], kids: [] as Nodo[] };
    top.kids.push(n); pila.push(n);
  }
  return raiz.kids;
}
/** parte un texto en trozos marcados (lo buscado) y sin marcar */
export function marcar(txt: string, ws: string[]): [string, boolean][] {
  if (!ws.length) return [[txt, false]];
  const norm = sinT(txt); if (norm.length !== txt.length) return [[txt, false]];
  const M: [number, number][] = [];
  ws.forEach((w) => { let i = norm.indexOf(w); while (i >= 0) { M.push([i, i + w.length]); i = norm.indexOf(w, i + w.length); } });
  if (!M.length) return [[txt, false]];
  M.sort((a, b) => a[0] - b[0]);
  const R: [string, boolean][] = []; let k = 0;
  M.forEach(([a, b]) => { if (a < k) return; if (a > k) R.push([txt.slice(k, a), false]); R.push([txt.slice(a, b), true]); k = b; });
  if (k < txt.length) R.push([txt.slice(k), false]);
  return R;
}
