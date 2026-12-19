import type { Datos } from '@/data/tipos';
import { plataAct, tarjAct } from './cuentas';
import { EXCEL_MIN, progresoExcel } from './descarga';

/**
 * El primer uso y el recorrido (INI de la web), adaptado al teléfono.
 * Configuración: bienvenida → tu nombre → tu app (personal o Business) → tus colores
 * (conectar la base y crear la cuenta segura ya se hacen en la pantalla de entrar; los estilos de la web no aplican aquí).
 * Recorrido: los mismos 15 pasos de la web. Cada paso dice qué tocar; avanza solo cuando lo haces
 * (o con Siguiente en los que solo se leen), y los opcionales se pueden omitir.
 * "Ver el tutorial otra vez" (Ajustes) lo repasa sin guardar nada: así se ve sin crear una cuenta nueva.
 */
export const SETUP = ['bienvenida', 'nombre', 'edicion', 'color'] as const;
export type PasoSetup = (typeof SETUP)[number];
export type Onboarding = { setup?: string; tour?: number; hechos?: string[]; omitidos?: string[]; terminado?: boolean; fecha?: string; excel?: boolean };

/** lo que el recorrido sabe de la app en cada momento */
export type Ctx = { d: Datos; ruta: string; ult: string | null; eventos: Set<string> };
export type Sub = {
  tx: string | ((c: Ctx) => string);
  /** en qué página se muestra (el recorrido te lleva ahí al llegar al paso, como irA() de la web) */
  pag?: string;
  /** lo que se resalta (todo lo demás se oscurece): un objetivo marcado en la pantalla, o 'tab:…' en el pie */
  sel?: string;
  /** solo se lee: sale "Siguiente" */
  ver?: boolean;
  /** un formulario abierto: la tarjeta se achica */
  libre?: boolean;
  boton?: string;
  listo?: (c: Ctx) => boolean;
  /** en qué página está lo que se resalta (ruta exacta, o que empiece así si termina en /): fuera de ella no se oscurece nada */
  donde?: string;
  /** a dónde lleva "Llévame ahí" si no estás donde está lo que se resalta (si no se dice: pag o donde) */
  llevar?: (c: Ctx) => string | null;
  /** mientras haces este sub-paso tienes que estar aquí (un formulario abierto)… */
  req?: (c: Ctx) => boolean;
  /** …y si sales sin terminar, vuelve a este sub-paso (como s.atras de la web) */
  atras?: number;
};
export type Paso = { id: string; tit: string; omitible?: boolean; base?: (c: Ctx) => number; hecho?: (c: Ctx, b0: number) => boolean; sub: Sub[] };

const N = (c: Ctx) => plataAct(c.d).length, NT = (c: Ctx) => tarjAct(c.d).length, NB = (c: Ctx) => c.d.bolsillos.filter((b) => !b.borrada).length;
const NC = (c: Ctx) => c.d.categorias.length;
const en = (r: string) => (c: Ctx) => c.ruta === r;
const dentro = (r: string) => (c: Ctx) => c.ruta.startsWith(r);

export const PASOS: Paso[] = [
  { id: 'cuenta', tit: 'Tu primera cuenta', base: N, hecho: (c, b0) => N(c) > b0, sub: [
    { pag: '/', sel: 'cartera-cuentas', donde: '/', listo: en('/cuentas'), tx: 'Empecemos por donde tienes tu plata: el banco, Nequi o el efectivo. En **Cartera** toca **＋ Cuentas y tarjetas**.' },
    { pag: '/cuentas', sel: 'cta-nueva', donde: '/cuentas', listo: dentro('/cuenta/'), tx: 'Toca **+ Nueva cuenta o billetera**.' },
    { libre: true, req: dentro('/cuenta/'), atras: 1, tx: 'Ponle un nombre (ej. Bancolombia), escoge **En efectivo** (se lleva por billetes) o **Virtual** (solo el saldo), di con cuánto arranca y toca **Guardar**.' }] },
  { id: 'bolsillo', tit: 'Divide tu plata en bolsillos', omitible: true, base: NB, hecho: (c, b0) => NB(c) > b0, sub: [
    { pag: '/', sel: 'cartera-cuenta', donde: '/', listo: dentro('/billetera/'), tx: 'En **Cartera**, toca tu cuenta para ver su plata por dentro.' },
    { sel: 'bol-nuevo', donde: '/billetera/', llevar: (c) => (plataAct(c.d)[0] ? `/billetera/${plataAct(c.d)[0].id}` : null), req: (c) => c.ruta.startsWith('/billetera/') || c.ruta.startsWith('/bolsillo/'), atras: 0, listo: dentro('/bolsillo/'), tx: 'Los **bolsillos** dividen la plata de una cuenta (ej. Mercado, Ahorro). No cambian el saldo: solo dicen para qué es cada parte. Toca **+ Nuevo bolsillo**.' },
    { libre: true, req: dentro('/bolsillo/'), atras: 1, tx: 'Ponle nombre e ícono, y si quieres, cuánto le pasas de una vez. Toca **Guardar**.' }] },
  { id: 'tarjeta', tit: 'Agrega una tarjeta de crédito', omitible: true, base: NT, hecho: (c, b0) => NT(c) > b0, sub: [
    { pag: '/cuentas', sel: 'tc-nueva', donde: '/cuentas', listo: dentro('/cuenta/'), tx: 'Si tienes tarjeta de crédito, en **Cuentas y tarjetas** toca **+ Nueva tarjeta**. COLBily te dice cuánto debes del corte anterior, del actual y el total.' },
    { libre: true, req: dentro('/cuenta/'), atras: 0, tx: 'Ponle nombre y el **día de corte** (el que dice tu extracto). Toca **Guardar**.' }] },
  { id: 'movimiento', tit: 'Registra tu movimiento', hecho: (c) => c.eventos.has('movimiento'), sub: [
    { sel: 'tab:1', listo: en('/anotar'), tx: 'Abajo tienes el pie con lo de todos los días: **Cartera** (tu plata), **Anotar**, **Movimientos** y **Más**. Toca **Anotar**.' },
    { pag: '/anotar', tx: 'Anota un gasto o un ingreso de hoy: escoge el tipo, la cuenta, la categoría, el monto y escribe qué fue (ej. **almuerzo**). Toca **Guardar**. Si fue en efectivo, te pregunta con qué billetes pagaste.\n¿Pagaste una parte con otra cuenta? Toca **＋ Pagar una parte con otra cartera**: queda como un solo movimiento.' }] },
  { id: 'movs', tit: 'Tus movimientos', sub: [
    { sel: 'tab:2', listo: en('/movimientos'), tx: 'Toca **Movimientos** en el pie.' },
    { ver: true, pag: '/movimientos', sel: 'mes-lista', donde: '/movimientos', tx: 'Aquí están los movimientos de este mes. Toca cualquiera para ver el detalle, editarlo o borrarlo.' }] },
  { id: 'buscar', tit: 'Busca un movimiento', sub: [
    { pag: '/movimientos', sel: 'buscador', donde: '/movimientos', listo: (c) => c.eventos.has('buscar'), tx: (c) => `Baja hasta el buscador. Busca el que acabas de anotar: escribe **${c.ult || 'almuerzo'}** en Descripción y toca **Buscar**. Nada más es obligatorio.` },
    { ver: true, pag: '/movimientos', sel: 'resultados', donde: '/movimientos', tx: 'Ahí está. Puedes buscar por fecha (día, mes, año o rango), tipo, cuenta, categoría o descripción, y ver de 5 en 5 o todos.' }] },
  { id: 'datos', tit: 'Tus datos', sub: [
    { sel: 'tab:3', listo: en('/mas'), tx: 'Toca **Más** en el pie: ahí están Datos, Cobros, Préstamos, Categorías, Cuentas y Cuadrar.' },
    { pag: '/mas', sel: 'mas-datos', donde: '/mas', listo: en('/datos'), tx: 'Toca **Datos**.' },
    { ver: true, pag: '/datos', sel: 'datos', donde: '/datos', tx: 'Aquí ves en qué se va tu plata: por categoría, día a día, con qué pagas y cómo cambia en el tiempo. Escoge mes o año arriba.' }] },
  { id: 'cobro', tit: 'Agrega un cobro', omitible: true, hecho: (c) => c.eventos.has('cobro'), sub: [
    { pag: '/mas', sel: 'mas-cobros', donde: '/mas', listo: en('/cobros'), tx: '¿Alguien te paga cada mes (una suscripción compartida, un préstamo) o tú pagas una deuda? En **Más** toca **Cobros**.' },
    { pag: '/cobros', sel: 'cobro-nueva', donde: '/cobros', listo: en('/cobro/persona'), tx: 'Toca **+ Agregar persona**. Cada mes la marcas como pagada y el ingreso se anota solo.' },
    { libre: true, req: en('/cobro/persona'), atras: 1, tx: 'Escribe el nombre, el servicio y cuánto paga. Toca **Guardar**.' }] },
  { id: 'categoria', tit: 'Crea una categoría', omitible: true, base: NC, hecho: (c, b0) => NC(c) > b0, sub: [
    { pag: '/mas', sel: 'mas-cats', donde: '/mas', listo: en('/categorias'), tx: 'Toca **Categorías**.' },
    { pag: '/categorias', sel: 'cat-nueva', donde: '/categorias', listo: dentro('/categoria/'), tx: 'Toca **+ Nueva categoría**.' },
    { libre: true, req: dentro('/categoria/'), atras: 1, tx: 'Ponle nombre e ícono, y di si es de gasto o de ingreso. Toca **Guardar**.' }] },
  { id: 'cuadrar', tit: 'Ajusta tu plata', sub: [
    { ver: true, pag: '/mas', sel: 'mas-cuadrar', donde: '/mas', tx: '**Muy importante.** Si un día lo que dice el banco o lo que tienes en la mano no es igual a lo que muestra COLBily, en **Más › Cuadrar saldos** escribes lo que hay de verdad y tocas **Cuadrar**. La app queda mostrando esa cifra sin borrar ni cambiar ningún movimiento.\nEn las cuentas en efectivo cuentas los billetes que tienes y el saldo queda igual a lo que suman.' }] },
  { id: 'efectivo', tit: 'Cómo funciona una cuenta en efectivo', sub: [
    { ver: true, pag: '/', tx: 'Una cuenta **en efectivo** se lleva por billetes: COLBily sabe cuántos tienes de $2.000, $5.000, $10.000, $20.000, $50.000 y $100.000. Así el saldo siempre es plata que de verdad puedes armar. Tocando la cuenta ves cuántos hay de cada uno.' },
    { ver: true, tx: '**Pagar y recibir las vueltas.** Al anotar un gasto en efectivo te pregunta con qué billetes pagaste y te propone la forma más probable. Si sobró, escoges cómo te dieron las vueltas.\nPagas $47.000 con un billete de $50.000 → te devuelven $3.000: un billete de $2.000 y $1.000 en moneda.' },
    { ver: true, tx: '**Las monedas.** Normalmente las monedas no entran a la billetera: quedan anotadas en el movimiento. Con **Billetes y monedas** dices una por una lo que entregaste y lo que recibiste, y tiene que cuadrar exacto.\nSi guardas las monedas, en **Ajustes** activa **Contar monedas**: entran y salen como los billetes.' },
    { ver: true, tx: '**Entre cuentas en efectivo** un traslado pide los billetes exactos que pasaron. Y si un día no cuadra, en **Más › Cuadrar saldos** cuentas los billetes que tienes de verdad.' }] },
  { id: 'prestamos', tit: 'A quién le prestaste', sub: [
    { ver: true, pag: '/', tx: 'En **Más › Préstamos** anotas cuando le prestas plata a alguien: sale de la cuenta que digas y queda quién te debe. Cuando te paga, tocas **Pagó todo** o **＋ Abono** si te paga por partes, y escoges a qué cuenta entró (puede ser otra).\nSi le prestaste con la tarjeta a cuotas, te paga por cuotas, con los mismos intereses. En Cartera ves de una vez quién te debe.' }] },
  { id: 'intereses', tit: 'Tus cuentas que rinden', sub: [
    { ver: true, pag: '/', tx: 'Si tu banco te paga **intereses** (ej. 0,005 % E.A.), en **Más › Cuentas y tarjetas** abre la cuenta y escoge **Genera intereses**: pones la tasa (diaria, mensual o E.A.) y si el banco la paga cada día o al final del mes.\nLa app los anota sola como un ingreso "Intereses de este mes", para que tu saldo no se descuadre por esos pesitos.' }] },
  { id: 'excel', tit: 'Descarga tu Excel', sub: [
    { ver: true, pag: '/ajustes', sel: 'excel', donde: '/ajustes', tx: (c) => (progresoExcel(c.d).ok
      ? 'En **Ajustes** descargas tus movimientos en Excel, con tablas y gráficas, con o sin detalles.'
      : `En **Ajustes** vas a poder descargar tus movimientos en Excel, con tablas y gráficas. Se desbloquea cuando lleves **${EXCEL_MIN.movs} movimientos y ${EXCEL_MIN.dias} días** anotando, para que traiga datos que de verdad te sirvan.`) }] },
  { id: 'fin', tit: '¡Listo!', sub: [
    { ver: true, pag: '/', boton: 'Empezar a usar COLBily', tx: (c) => `Tus cuentas están al día${c.d.apariencia?.usuario_nombre ? `, ${c.d.apariencia.usuario_nombre}` : ''}. Ya puedes usar la app como quieras. Si algo no te queda claro, en **Más › Cómo funciona la app** está todo explicado, y en **Ajustes** puedes repetir este recorrido.` }] },
];
export const txtDe = (s: Sub, c: Ctx) => (typeof s.tx === 'function' ? s.tx(c) : s.tx);

/* ================= qué se muestra en cada momento (puro: se prueba sin teléfono) ================= */
export const TABS = ['/', '/anotar', '/movimientos', '/mas'];
export const enDonde = (ruta: string, donde: string) => (donde.endsWith('/') && donde.length > 1 ? ruta.startsWith(donde) : ruta === donde);
/** el movimiento en "anotar" se hace en una página entera: va como un formulario */
const esFormulario = (sub: Sub) => !!sub.libre || (!sub.sel && !sub.ver);
export type Decision = {
  /** nada: hay una hoja encima (billetes, emojis) y no se tapa nada; pildora: recogida en un botoncito;
   *  banda: corta, para no tapar un formulario (abajo, o arriba si está el teclado); tarjeta: la normal */
  modo: 'nada' | 'pildora' | 'banda' | 'tarjeta';
  bandaArriba: boolean;
  /** ninguna: no se oscurece; todo: todo oscuro; hueco: oscuro menos lo resaltado */
  mascara: 'ninguna' | 'todo' | 'hueco';
  /** lo oscuro no deja tocar lo de abajo (como la web); en el pie y con "dejar tocar" no bloquea */
  bloquea: boolean;
  /** lo de adentro del aro no se toca (en los que solo se leen) */
  aroBloquea: boolean;
  siguiente: boolean;
  omitir: boolean;
  /** "Llévame ahí": a dónde (si estás en otra página) */
  llevar: string | null;
  /** estás donde está lo que se resalta */
  aqui: boolean;
};
export type Entrada = {
  paso: Paso; sub: Sub; c: Ctx; caja: boolean; repaso: boolean; libreToque: boolean; hojas: number; teclado: boolean; recogida: boolean;
  /** lo resaltado es muy alto (el buscador, una lista): la tarjeta va como banda para no tapar su parte de abajo (ej. el botón Buscar) */
  grande?: boolean;
};
export function decidir(o: Entrada): Decision {
  const { paso, sub, c } = o;
  const tab = !!sub.sel?.startsWith('tab:');
  const aqui = tab ? TABS.includes(c.ruta) : !sub.sel || !sub.donde || enDonde(c.ruta, sub.donde);
  const destino = sub.llevar ? sub.llevar(c) : (sub.pag ?? (tab ? '/' : sub.donde && !sub.donde.endsWith('/') ? sub.donde : null));
  const modo: Decision['modo'] = o.hojas > 0 ? 'nada' : o.recogida ? 'pildora' : esFormulario(sub) || o.teclado || (o.grande && o.caja) ? 'banda' : 'tarjeta';
  let mascara: Decision['mascara'] = 'ninguna';
  if ((modo === 'tarjeta' || modo === 'banda') && !esFormulario(sub)) {
    if (sub.sel) mascara = aqui && o.caja ? 'hueco' : 'ninguna';
    else if (sub.ver) mascara = 'todo';
  }
  const bloquea = mascara !== 'ninguna' && !tab && !o.libreToque;
  return {
    modo, bandaArriba: o.teclado, mascara, bloquea, aroBloquea: bloquea && !!sub.ver,
    siguiente: !!sub.ver || o.repaso,
    omitir: !!paso.omitible || o.repaso,
    llevar: !aqui && destino && destino !== c.ruta ? destino : null,
    aqui,
  };
}
/** si estabas en el formulario del sub-paso y saliste sin terminar: a qué sub-paso se vuelve (o null) */
export function volverA(sub: Sub, c: Ctx, visto: boolean): number | null {
  if (!sub.req || sub.atras == null || !visto || sub.req(c)) return null;
  return sub.atras;
}
/** dónde va la tarjeta: debajo de lo resaltado si cabe, si no encima, si no donde haya más espacio (y se achica) */
export type Hueco = { t: number; b: number };
export function ubicar(o: { H: number; arriba: number; abajo: number; alto: number; r: Hueco | null; centro: boolean }): { top: number; max: number } {
  const { H, arriba, abajo, alto, r } = o;
  const libre = H - arriba - abajo;
  if (!r) {
    const a = Math.min(alto, libre);
    return { top: o.centro ? arriba + (libre - a) / 2 : H - abajo - a, max: libre };
  }
  const ini = Math.max(arriba, r.b + 10), fin = Math.min(H, r.t - 10);
  const debajo = H - abajo - ini, encima = fin - arriba;
  if (alto <= debajo) return { top: ini, max: debajo };
  if (alto <= encima) return { top: fin - alto, max: encima };
  /* no cabe entera en ningún lado: donde haya más espacio, achicada (el texto se desliza); mínimo 150 */
  if (debajo >= encima && debajo >= 150) return { top: ini, max: debajo };
  if (encima >= 150) { const a = Math.min(alto, encima); return { top: fin - a, max: encima }; }
  /* lo resaltado ocupa casi toda la pantalla: la tarjeta va abajo, encima de él */
  return { top: H - abajo - Math.min(alto, libre * 0.45), max: libre * 0.45 };
}
