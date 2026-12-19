/** lo que se puede medir en la pantalla (un View nativo) */
type Medible = {
  measureInWindow: (cb: (x: number, y: number, w: number, h: number) => void) => void;
  measureLayout?: (rel: unknown, ok: (x: number, y: number, w: number, h: number) => void, fail?: () => void) => void;
};

/**
 * Lo que el recorrido puede señalar (como los selectores de la web: #cta-nueva, [data-ir="datos"]…).
 * Cada pantalla marca sus botones con ref={objetivo('nombre')}; el recorrido los mide para dejarlos
 * sin oscurecer y resaltados.
 * Una misma pantalla puede estar montada dos veces (una debajo de otra): se guardan todas y se mide
 * la que está dentro de la página que se está viendo (si no, el hueco sale corrido, sobre la de abajo).
 */
const R = new Map<string, Medible[]>();
const cbs = new Map<string, (v: unknown) => (() => void) | undefined>();
export function objetivo(id: string) {
  let f = cbs.get(id);
  if (!f) {
    /* React 19: lo que devuelve la ref se llama al desmontar ese View (cada uno quita el suyo) */
    f = (v: unknown) => {
      if (!v) return undefined;
      const m = v as Medible;
      R.set(id, [...(R.get(id) ?? []).filter((x) => x !== m), m]);
      return () => { R.set(id, (R.get(id) ?? []).filter((x) => x !== m)); };
    };
    cbs.set(id, f);
  }
  return f;
}
export type Caja = { x: number; y: number; w: number; h: number };

/** ¿este View está dentro de la página que se ve? (true/false; null si no se puede saber) */
function enPagina(v: Medible, nodo: unknown): Promise<boolean | null> {
  if (!v.measureLayout) return Promise.resolve(null);
  return new Promise((res) => {
    const tm = setTimeout(() => res(null), 150);
    try { v.measureLayout!(nodo, () => { clearTimeout(tm); res(true); }, () => { clearTimeout(tm); res(false); }); }
    catch { clearTimeout(tm); res(null); }
  });
}
export async function medir(id: string): Promise<Caja | null> {
  let lista = R.get(id) ?? [];
  if (!lista.length) return null;
  const nodo = pagina?.nodo?.();
  if (nodo) {
    const dentro = await Promise.all(lista.map((v) => enPagina(v, nodo)));
    lista = lista.filter((_, i) => dentro[i] !== false);
    if (!lista.length) return null;   // está en otra pantalla (debajo de la que se ve)
  }
  const v = lista[lista.length - 1];
  return new Promise((res) => {
    try { v.measureInWindow((x, y, w, h) => res(w > 0 && h > 0 ? { x, y, w, h } : null)); }
    catch { res(null); }
  });
}

/* la página que se está viendo: el recorrido la corre para que lo señalado quede a la vista (scrollIntoView de la web) */
type Pag = { mover: (dy: number) => void; nodo?: () => unknown };
let pagina: Pag | null = null;
export function registrarPagina(p: Pag) { pagina = p; return () => { if (pagina === p) pagina = null; }; }
export function moverPagina(dy: number) { pagina?.mover(dy); }
