import { useState, type ReactNode } from 'react';
import { Pressable, Text, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Defs, G, Line, LinearGradient, Path, Rect, Stop, Text as SvgText } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import { useApp } from '@/estado/app';
import { money, moneyK } from '@/core/pesos';
import { hexA } from '@/ui/base';

/**
 * Las gráficas de Datos, dibujadas con react-native-svg (en la web son de Chart.js).
 * Mismos datos, mismos colores (los de la paleta); al tocar una barra o un punto sale su detalle.
 */

/** un texto con **negritas** (las notas de la web traen <b>) */
export function TextoB({ txt, tam = 12.5, color, maxEscala, lineas }: { txt: string; tam?: number; color?: string; maxEscala?: number; lineas?: number }) {
  const { tema: t } = useApp();
  const partes = txt.split('**');
  return (
    <Text maxFontSizeMultiplier={maxEscala} numberOfLines={lineas} style={{ color: color ?? t.suave, fontSize: tam, lineHeight: tam * 1.45 }}>
      {partes.map((p, i) => (i % 2 ? <Text key={i} style={{ color: t.texto, fontWeight: '700' }}>{p}</Text> : p))}
    </Text>
  );
}

export function Vacio({ txt, alto = 120 }: { txt: string; alto?: number }) {
  const { tema: t } = useApp();
  return <View style={{ height: alto, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: t.suave, fontSize: 13 }}>{txt}</Text></View>;
}

/* ---------------- círculo ---------------- */
const arco = (cx: number, cy: number, r0: number, r1: number, a0: number, a1: number) => {
  const p = (r: number, a: number) => `${cx + r * Math.sin(a)},${cy - r * Math.cos(a)}`;
  const largo = a1 - a0 > Math.PI ? 1 : 0;
  return `M${p(r1, a0)} A${r1},${r1} 0 ${largo} 1 ${p(r1, a1)} L${p(r0, a1)} A${r0},${r0} 0 ${largo} 0 ${p(r0, a0)} Z`;
};
function trozosDona(items: { total: number; color: string }[], total: number, sel: number | null | undefined, c: number, r0: number, r1: number, hueco: number) {
  let a = 0;
  return items.map((x, i) => {
    const ang = (x.total / total) * Math.PI * 2, a0 = a + hueco, a1 = a + ang - hueco; a += ang;
    const on = sel === i, desp = on ? 5 : 0, mid = (a0 + a1) / 2;
    const dx = desp * Math.sin(mid), dy = -desp * Math.cos(mid);
    const d = ang >= Math.PI * 2 - 1e-6 ? null : arco(c + dx, c + dy, r0, r1 + (on ? 2 : 0), a0, Math.max(a0 + 0.001, a1));
    return { d, i, color: x.color };
  });
}
export function Dona({ items, centroLab, tam = 190, sel, onSel }: {
  items: { total: number; color: string }[]; centroLab: string; tam?: number; sel?: number | null; onSel?: (i: number | null) => void;
}) {
  const { tema: t } = useApp();
  const total = items.reduce((a, x) => a + x.total, 0);
  const c = tam / 2, r1 = c - 6, r0 = r1 * 0.62, hueco = items.length > 1 ? 0.012 : 0;
  const trozos = trozosDona(items, total, sel, c, r0, r1, hueco);
  const s = sel != null ? items[sel] : null;
  return (
    <View style={{ width: tam, height: tam, alignSelf: 'center' }}>
      <Svg width={tam} height={tam}>
        {trozos.map((x) => x.d
          ? <Path key={x.i} d={x.d} fill={x.color} opacity={sel == null || sel === x.i ? 1 : 0.45} onPress={() => { Haptics.selectionAsync(); onSel?.(sel === x.i ? null : x.i); }} />
          : <G key={x.i}><Circle cx={c} cy={c} r={(r0 + r1) / 2} stroke={x.color} strokeWidth={r1 - r0} fill="none" /></G>)}
      </Svg>
      <View pointerEvents="none" style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ color: t.suave, fontSize: 12 }}>{s ? `${Math.round((s.total / total) * 100)}%` : centroLab}</Text>
        <Text style={{ color: t.texto, fontSize: 20, fontWeight: '800' }}>{moneyK(s ? s.total : total)}</Text>
      </View>
    </View>
  );
}

/** la lista debajo del círculo: color, nombre, %, monto y › (tocar busca esos movimientos) */
export function Leyenda({ items, total, onTap, sel }: {
  items: { etiqueta: string; ico?: string; total: number; color: string; otras?: number }[]; total: number; onTap: (i: number) => void; sel?: number | null;
}) {
  const { tema: t } = useApp();
  return (
    <View style={{ marginTop: 10 }}>
      {items.map((x, i) => (
        <Pressable key={i} onPress={() => { Haptics.selectionAsync(); onTap(i); }}
          style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderTopWidth: i ? 0.5 : 0, borderColor: t.linea,
            opacity: pressed ? 0.6 : 1, backgroundColor: sel === i ? hexA(x.color, 0.12) : 'transparent', borderRadius: 8, paddingHorizontal: 4 })}>
          <View style={{ width: 11, height: 11, borderRadius: 3, backgroundColor: x.color }} />
          <Text numberOfLines={1} style={{ flex: 1, color: t.texto, fontSize: 14 }}>
            {x.ico ? `${x.ico} ` : ''}{x.etiqueta}{x.otras ? <Text style={{ color: t.suave }}> ({x.otras})</Text> : null}
          </Text>
          <Text style={{ color: t.suave, fontSize: 12, width: 38, textAlign: 'right' }}>{total ? Math.round((x.total / total) * 100) : 0}%</Text>
          <Text style={{ color: t.texto, fontSize: 14, fontWeight: '600', minWidth: 84, textAlign: 'right' }}>{money(x.total)}</Text>
          <Text style={{ color: t.suave, fontSize: 18 }}>›</Text>
        </Pressable>
      ))}
    </View>
  );
}

/* ---------------- barras horizontales (por categoría) ---------------- */
export function BarrasH({ filas, c1, c2, onTap }: {
  filas: { lab: string; total: number; veces: number }[]; c1: string; c2: string; onTap: (i: number) => void;
}) {
  const { tema: t } = useApp();
  const mx = Math.max(1, ...filas.map((x) => x.total));
  const [ancho, setAncho] = useState(0);
  return (
    <View style={{ gap: 2 }} onLayout={(e) => setAncho(e.nativeEvent.layout.width)}>
      {filas.map((x, i) => {
        const w = Math.max(3, (x.total / mx) * Math.max(0, ancho));
        return (
          <Pressable key={i} onPress={() => { Haptics.selectionAsync(); onTap(i); }} style={({ pressed }) => ({ paddingVertical: 6, opacity: pressed ? 0.6 : 1 })}>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8, marginBottom: 5 }}>
              <Text numberOfLines={1} style={{ flex: 1, color: t.texto, fontSize: 13.5 }}>{x.lab}</Text>
              <Text style={{ color: t.suave, fontSize: 11.5 }}>{x.veces} {x.veces === 1 ? 'vez' : 'veces'}</Text>
              <Text style={{ color: t.texto, fontSize: 13.5, fontWeight: '700' }}>{money(x.total)}</Text>
            </View>
            <View style={{ height: 10, borderRadius: 5, backgroundColor: t.relleno, overflow: 'hidden' }}>
              {ancho > 0 && (
                <Svg width={w} height={10}>
                  <Defs><LinearGradient id={`g${i}`} x1="0" y1="0" x2="1" y2="0"><Stop offset="0" stopColor={c1} /><Stop offset="1" stopColor={c2} /></LinearGradient></Defs>
                  <Rect x={0} y={0} width={w} height={10} rx={5} fill={`url(#g${i})`} />
                </Svg>
              )}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

/* ---------------- ejes ---------------- */
function bonito(x: number) {
  const e = Math.pow(10, Math.floor(Math.log10(x))), f = x / e;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * e;
}
function escala(min: number, max: number, n = 4) {
  if (min === max) { max = max === 0 ? 1 : max * 1.1; min = Math.min(0, min); }
  const paso = bonito((max - min) / n) || 1;
  const lo = Math.floor(min / paso) * paso, hi = Math.ceil(max / paso) * paso;
  const ticks: number[] = []; for (let v = lo; v <= hi + paso / 2; v += paso) ticks.push(Math.round(v));
  return { lo, hi, ticks };
}
const IZQ = 46, ABAJO = 22, ARRIBA = 8;

export type Serie = { nombre: string; datos: (number | null)[]; color: string; colores?: string[]; grosor?: number; punteada?: boolean; area?: boolean; puntos?: (i: number) => string | null };
type Tip = { titulo: string; lineas: { color?: string; txt: string }[] };

function Marco({ alto, children, leyenda, tip, onLayout }: { alto: number; children: ReactNode; leyenda?: { nombre: string; color: string; punteada?: boolean }[]; tip: Tip | null; onLayout: (e: LayoutChangeEvent) => void }) {
  const { tema: t } = useApp();
  return (
    <View>
      <View style={{ minHeight: 34, justifyContent: 'center', marginBottom: 4 }}>
        {tip ? (
          <View style={{ backgroundColor: t.relleno, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6, gap: 2 }}>
            <Text style={{ color: t.texto, fontSize: 12.5, fontWeight: '700' }}>{tip.titulo}</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, rowGap: 2 }}>
              {tip.lineas.map((l, i) => (
                <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                  {l.color && <View style={{ width: 8, height: 8, borderRadius: 2, backgroundColor: l.color }} />}
                  <Text style={{ color: t.suave2, fontSize: 12 }}>{l.txt}</Text>
                </View>
              ))}
            </View>
          </View>
        ) : <Text style={{ color: t.tenue, fontSize: 11.5 }}>Toca la gráfica para ver el detalle</Text>}
      </View>
      <View style={{ height: alto }} onLayout={onLayout}>{children}</View>
      {leyenda && leyenda.length > 1 && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: 14, rowGap: 6, marginTop: 8 }}>
          {leyenda.map((l) => (
            <View key={l.nombre} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <View style={{ width: 10, height: l.punteada ? 3 : 10, borderRadius: 2, backgroundColor: l.color }} />
              <Text style={{ color: t.suave2, fontSize: 12 }}>{l.nombre}</Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

function Ejes({ W, H, lo, hi, ticks, labels, ejeLab, maxLabs }: { W: number; H: number; lo: number; hi: number; ticks: number[]; labels: string[]; ejeLab?: (i: number) => string | null; maxLabs: number }) {
  const { tema: t } = useApp();
  const y = (v: number) => ARRIBA + (H - ARRIBA - ABAJO) * (1 - (v - lo) / (hi - lo || 1));
  const n = labels.length, paso = (W - IZQ) / Math.max(1, n);
  const salto = ejeLab ? 1 : Math.max(1, Math.ceil(n / maxLabs));
  return (
    <>
      {ticks.map((v) => (
        <G key={v}>
          <Line x1={IZQ} x2={W} y1={y(v)} y2={y(v)} stroke={hexA(t.borde, v === 0 ? 0.9 : 0.5)} strokeWidth={v === 0 ? 1 : 0.7} strokeDasharray={v === 0 ? undefined : '3,4'} />
          <SvgText x={IZQ - 6} y={y(v) + 3.5} fontSize={10} fill={t.suave} textAnchor="end">{moneyK(v)}</SvgText>
        </G>
      ))}
      {labels.map((l, i) => {
        const txt = ejeLab ? ejeLab(i) : i % salto === 0 ? l : null;
        return txt == null ? null : <SvgText key={i} x={IZQ + paso * (i + 0.5)} y={H - 6} fontSize={10} fill={t.suave} textAnchor="middle">{txt}</SvgText>;
      })}
    </>
  );
}

/* ---------------- barras verticales (una serie, agrupadas o apiladas) ---------------- */
export function Barras({ labels, series, alto = 200, apiladas, ejeLab, tip, maxLabs = 8 }: {
  labels: string[]; series: Serie[]; alto?: number; apiladas?: boolean; ejeLab?: (i: number) => string | null; tip: (i: number) => Tip; maxLabs?: number;
}) {
  const [W, setW] = useState(0);
  const [sel, setSel] = useState<number | null>(null);
  const n = labels.length;
  const vals = (i: number) => series.map((s) => s.datos[i] ?? 0);
  let mn = 0, mx = 0;
  for (let i = 0; i < n; i++) {
    const v = vals(i);
    if (apiladas) { mx = Math.max(mx, v.filter((x) => x > 0).reduce((a, b) => a + b, 0)); mn = Math.min(mn, v.filter((x) => x < 0).reduce((a, b) => a + b, 0)); }
    else { mx = Math.max(mx, ...v); mn = Math.min(mn, ...v); }
  }
  const { lo, hi, ticks } = escala(mn, mx);
  const H = alto, y = (v: number) => ARRIBA + (H - ARRIBA - ABAJO) * (1 - (v - lo) / (hi - lo || 1));
  const paso = (W - IZQ) / Math.max(1, n), grupo = paso * (apiladas || series.length === 1 ? 0.72 : 0.78);
  const anchoB = apiladas || series.length === 1 ? grupo : grupo / series.length;
  const rad = Math.min(4, anchoB / 3);
  const tocar = (x: number) => { const i = Math.floor((x - IZQ) / paso); if (i < 0 || i >= n) return; Haptics.selectionAsync(); setSel(sel === i ? null : i); };
  return (
    <Marco alto={alto} tip={sel != null ? tip(sel) : null} leyenda={series.map((s) => ({ nombre: s.nombre, color: s.color }))} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      {W > 0 && (
        <Pressable onPress={(e) => tocar(e.nativeEvent.locationX)}>
          <Svg width={W} height={H}>
            <Ejes W={W} H={H} lo={lo} hi={hi} ticks={ticks} labels={labels} ejeLab={ejeLab} maxLabs={maxLabs} />
            {sel != null && <Rect x={IZQ + paso * sel} y={ARRIBA} width={paso} height={H - ARRIBA - ABAJO} fill={hexA('#888888', 0.12)} rx={4} />}
            {labels.map((_, i) => {
              let arr = 0, abj = 0;
              return series.map((s, k) => {
                const v = s.datos[i] ?? 0; if (!v) return null;
                const color = s.colores?.[i] ?? s.color;
                let y0: number, y1: number, x: number;
                if (apiladas) { x = IZQ + paso * i + (paso - anchoB) / 2; if (v >= 0) { y0 = arr; arr += v; y1 = arr; } else { y0 = abj; abj += v; y1 = abj; } }
                else { x = IZQ + paso * i + (paso - grupo) / 2 + anchoB * k; y0 = 0; y1 = v; }
                const top = y(Math.max(y0, y1)), bot = y(Math.min(y0, y1));
                return <Rect key={`${i}-${k}`} x={x + (apiladas ? 0 : 0.6)} y={top + (apiladas ? 1 : 0)} width={Math.max(1, anchoB - (apiladas ? 0 : 1.2))} height={Math.max(1, bot - top - (apiladas ? 1 : 0))} rx={apiladas ? 1.5 : rad} fill={color} />;
              });
            })}
          </Svg>
        </Pressable>
      )}
    </Marco>
  );
}

/* ---------------- líneas (con franja, área, punteadas) ---------------- */
function curva(pts: [number, number][], tension = 0.3) {
  if (pts.length < 2) return pts.length ? `M${pts[0][0]},${pts[0][1]}` : '';
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] ?? p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) * tension / 2, p1[1] + (p2[1] - p0[1]) * tension / 2];
    const c2 = [p2[0] - (p3[0] - p1[0]) * tension / 2, p2[1] - (p3[1] - p1[1]) * tension / 2];
    d += ` C${c1[0]},${c1[1]} ${c2[0]},${c2[1]} ${p2[0]},${p2[1]}`;
  }
  return d;
}
export function Lineas({ labels, series, alto = 200, banda, ejeLab, tip, maxLabs = 7 }: {
  labels: string[]; series: Serie[]; alto?: number; banda?: { max: number[]; min: number[]; color: string };
  ejeLab?: (i: number) => string | null; tip: (i: number) => Tip; maxLabs?: number;
}) {
  const { tema: t } = useApp();
  const [W, setW] = useState(0);
  const [sel, setSel] = useState<number | null>(null);
  const n = labels.length;
  const todos = [...series.flatMap((s) => s.datos.filter((v): v is number => v != null)), ...(banda ? [...banda.max, ...banda.min] : [])];
  const { lo, hi, ticks } = escala(Math.min(0, ...todos), Math.max(0, ...todos));
  const H = alto, y = (v: number) => ARRIBA + (H - ARRIBA - ABAJO) * (1 - (v - lo) / (hi - lo || 1));
  const paso = (W - IZQ) / Math.max(1, n), x = (i: number) => IZQ + paso * (i + 0.5);
  const tramos = (datos: (number | null)[]) => {
    const T: [number, number][][] = []; let cur: [number, number][] = [];
    datos.forEach((v, i) => { if (v == null) { if (cur.length) T.push(cur); cur = []; } else cur.push([x(i), y(v)]); });
    if (cur.length) T.push(cur); return T;
  };
  const pocos = n < 2;
  const tocar = (px: number) => { const i = Math.floor((px - IZQ) / paso); if (i < 0 || i >= n) return; Haptics.selectionAsync(); setSel(sel === i ? null : i); };
  return (
    <Marco alto={alto} tip={sel != null ? tip(sel) : null} leyenda={series.map((s) => ({ nombre: s.nombre, color: s.color, punteada: s.punteada }))} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      {W > 0 && (
        <Pressable onPress={(e) => tocar(e.nativeEvent.locationX)}>
          <Svg width={W} height={H}>
            <Defs>
              {series.map((s, k) => s.area ? (
                <LinearGradient key={k} id={`a${k}`} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={s.color} stopOpacity={0.24} /><Stop offset="1" stopColor={s.color} stopOpacity={0} /></LinearGradient>
              ) : null)}
            </Defs>
            <Ejes W={W} H={H} lo={lo} hi={hi} ticks={ticks} labels={labels} ejeLab={ejeLab} maxLabs={maxLabs} />
            {banda && n > 1 && (
              <Path d={`${curva(banda.max.map((v, i): [number, number] => [x(i), y(v)]))} L${curva(banda.min.map((v, i): [number, number] => [x(i), y(v)]).reverse()).slice(1)} Z`}
                fill={hexA(banda.color, 0.14)} stroke={hexA(banda.color, 0.55)} strokeWidth={1} />
            )}
            {sel != null && <Line x1={x(sel)} x2={x(sel)} y1={ARRIBA} y2={H - ABAJO} stroke={t.suave} strokeWidth={1} strokeDasharray="3,3" />}
            {series.map((s, k) => tramos(s.datos).map((T, j) => (
              <G key={`${k}-${j}`}>
                {s.area && T.length > 1 && <Path d={`${curva(T)} L${T[T.length - 1][0]},${y(Math.max(lo, 0))} L${T[0][0]},${y(Math.max(lo, 0))} Z`} fill={`url(#a${k})`} />}
                <Path d={curva(T)} stroke={s.color} strokeWidth={s.grosor ?? 2} fill="none" strokeDasharray={s.punteada ? '5,4' : undefined} strokeLinecap="round" />
              </G>
            )))}
            {series.map((s, k) => s.datos.map((v, i) => {
              if (v == null) return null;
              const c = s.puntos?.(i) ?? (pocos || sel === i ? s.color : null);
              return c ? <Circle key={`p${k}-${i}`} cx={x(i)} cy={y(v)} r={sel === i ? 4.5 : 4} fill={c} stroke={t.tarjeta} strokeWidth={2} /> : null;
            }))}
          </Svg>
        </Pressable>
      )}
    </Marco>
  );
}
