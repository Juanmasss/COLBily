import type { Filtro } from '@/core/buscar';

/** El filtro con el que Datos abre el buscador (buscarDesdeDatos de la web). Se lee una vez. */
let pendiente: Filtro | null = null;
export const pedirBusqueda = (F: Filtro) => { pendiente = F; };
export const tomarBusqueda = () => { const F = pendiente; pendiente = null; return F; };
