import { useState } from 'react';
import { useApp } from '@/estado/app';
import { tomarBusqueda } from '@/estado/busqueda';
import { Pagina, Texto } from '@/ui/base';
import { Buscador } from '@/ui/buscador';

/** El buscador abierto desde Datos, con el filtro ya puesto (la categoría o la cuenta que tocaste, en ese periodo). */
export default function Buscar() {
  const { datos: d } = useApp();
  const [F] = useState(() => tomarBusqueda());
  if (!d) return <Pagina conEncabezado><Texto tono="suave">Cargando…</Texto></Pagina>;
  return (
    <Pagina conEncabezado>
      <Buscador d={d} inicial={F ?? undefined} auto={!!F} arriba={!!F} />
    </Pagina>
  );
}
