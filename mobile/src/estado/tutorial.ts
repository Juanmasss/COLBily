import { useEffect, useSyncExternalStore } from 'react';

/**
 * El estado del recorrido (en memoria). Lo arrancan Ajustes ("Ver el tutorial otra vez") o el primer uso;
 * Anotar, el buscador y Cobros le avisan cuando haces lo que el paso pide.
 */
export type EstTuto = { activo: boolean; repaso: boolean; i: number; j: number; b0: number; ult: string | null; eventos: Set<string>; hojas: number; reserva: number; v: number };
let E: EstTuto = { activo: false, repaso: false, i: 0, j: 0, b0: -1, ult: null, eventos: new Set(), hojas: 0, reserva: 0, v: 0 };
const subs = new Set<() => void>();
const cambiar = (x: Partial<EstTuto>) => { E = { ...E, ...x, v: E.v + 1 }; subs.forEach((f) => f()); };
export const useTutorial = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => E);
export const tuto = () => E;
/** lo que la tarjeta del recorrido tapa abajo: las páginas dejan ese espacio al final para que nada quede debajo de ella */
export const useReservaTuto = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => (E.activo ? E.reserva : 0));
export const ponerTuto = cambiar;
export function empezarTutorial(o: { repaso: boolean; i?: number }) {
  cambiar({ activo: true, repaso: o.repaso, i: o.i ?? 0, j: 0, b0: -1, ult: null, eventos: new Set() });
}
/** algo que el recorrido estaba esperando: 'movimiento' (con lo que escribiste), 'buscar', 'cobro' */
export function tutorialEvento(nombre: string, dato?: string) {
  if (!E.activo) return;
  const ev = new Set(E.eventos); ev.add(nombre);
  cambiar({ eventos: ev, ...(nombre === 'movimiento' ? { ult: dato || '' } : {}) });
}
/** una hoja de React Native (billetes, emojis) abierta encima: el recorrido se recoge para no taparla */
export function useHojaTuto(abierta: boolean) {
  useEffect(() => {
    if (!abierta) return;
    cambiar({ hojas: E.hojas + 1 });
    return () => cambiar({ hojas: Math.max(0, E.hojas - 1) });
  }, [abierta]);
}
