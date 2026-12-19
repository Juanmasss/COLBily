import { Fragment, type ReactNode } from 'react';
import { Platform, Text, View } from 'react-native';
import { useTema } from '@/estado/app';
import { arbol, marcar, type Nodo } from '@/core/ayuda';

/**
 * Pinta el HTML sencillo de los artículos de Ayuda (p, ol, ul, li, b, code y los botones dibujados
 * como en la web: ui-b = botón lleno, ui-g = botón suave, ui-c = pestaña o ficha).
 */
type Tema = ReturnType<typeof useTema>;
const MONO = Platform.OS === 'ios' ? 'Menlo' : 'monospace';

function enLinea(n: Nodo, t: Tema, ws: string[], k: string): ReactNode {
  if (typeof n === 'string') {
    return marcar(n, ws).map(([s, m], i) => (m ? <Text key={`${k}.${i}`} style={{ backgroundColor: t.a1Suave, color: t.texto, fontWeight: '700' }}>{s}</Text> : <Fragment key={`${k}.${i}`}>{s}</Fragment>));
  }
  const hijos = n.kids.map((x, i) => enLinea(x, t, ws, `${k}.${i}`));
  if (n.tag === 'b' || n.tag === 'strong') return <Text key={k} style={{ fontWeight: '700', color: t.texto }}>{hijos}</Text>;
  if (n.tag === 'code') return <Text key={k} style={{ fontFamily: MONO, fontSize: 12.5, backgroundColor: t.relleno, color: t.texto }}>{hijos}</Text>;
  if (n.tag === 'span' && n.cls.includes('ui-b')) return <Text key={k} style={{ backgroundColor: t.a1, color: t.sobreAcento, fontWeight: '700' }}> {hijos} </Text>;
  if (n.tag === 'span' && n.cls.includes('ui-g')) return <Text key={k} style={{ backgroundColor: t.relleno2, color: t.texto, fontWeight: '600' }}> {hijos} </Text>;
  if (n.tag === 'span' && n.cls.includes('ui-c')) {
    const on = n.cls.includes(' on');
    return <Text key={k} style={{ backgroundColor: on ? t.a1Suave : t.relleno, color: on ? t.acentoTexto : t.texto, fontWeight: '600' }}> {hijos} </Text>;
  }
  return <Fragment key={k}>{hijos}</Fragment>;
}
const esBloque = (n: Nodo) => typeof n !== 'string' && ['p', 'ol', 'ul', 'div', 'li'].includes(n.tag);

function bloque(n: Nodo, t: Tema, ws: string[], k: string): ReactNode {
  const txt = { color: t.suave2, fontSize: 14.5, lineHeight: 21 };
  if (typeof n === 'string') return n.trim() ? <Text key={k} style={txt}>{enLinea(n, t, ws, k)}</Text> : null;
  if (n.tag === 'ol' || n.tag === 'ul') {
    const items = n.kids.filter((x) => typeof x !== 'string');
    return (
      <View key={k} style={{ gap: 6 }}>
        {items.map((li, i) => (
          <View key={i} style={{ flexDirection: 'row', gap: 8, paddingRight: 4 }}>
            <Text style={{ ...txt, color: t.acentoTexto, fontWeight: '700', minWidth: 16 }}>{n.tag === 'ol' ? `${i + 1}.` : '•'}</Text>
            <View style={{ flex: 1, gap: 6 }}>{contenido(typeof li === 'string' ? [li] : li.kids, t, ws, `${k}.${i}`)}</View>
          </View>
        ))}
      </View>
    );
  }
  if (n.tag === 'div' && n.cls.includes('ej')) {
    return <View key={k} style={{ backgroundColor: t.relleno, borderRadius: 12, padding: 10, borderLeftWidth: 3, borderLeftColor: t.a1 }}>{contenido(n.kids, t, ws, k)}</View>;
  }
  return <View key={k} style={{ gap: 6 }}>{contenido(n.kids, t, ws, k)}</View>;
}
/* junta lo que va en una misma línea en un solo Text, y los bloques aparte */
function contenido(L: Nodo[], t: Tema, ws: string[], k: string): ReactNode[] {
  const R: ReactNode[] = []; let linea: Nodo[] = [];
  const cerrar = () => {
    if (linea.some((x) => typeof x !== 'string' || x.trim())) R.push(<Text key={`${k}l${R.length}`} style={{ color: t.suave2, fontSize: 14.5, lineHeight: 21 }}>{linea.map((x, i) => enLinea(typeof x === 'string' ? x.replace(/^\s+/, i ? ' ' : '') : x, t, ws, `${k}.${R.length}.${i}`))}</Text>);
    linea = [];
  };
  L.forEach((n, i) => { if (esBloque(n)) { cerrar(); R.push(bloque(n, t, ws, `${k}b${i}`)); } else linea.push(n); });
  cerrar();
  return R;
}
export function Html({ h, ws = [] }: { h: string; ws?: string[] }) {
  const t = useTema();
  return <View style={{ gap: 10 }}>{contenido(arbol(h), t, ws, 'h')}</View>;
}
