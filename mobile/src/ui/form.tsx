import { ScrollView, Text, TextInput, View, Pressable } from 'react-native';
import * as Haptics from 'expo-haptics';
import { useApp, useTema } from '@/estado/app';
import { calcularCuotas, pct, tasaEA, type Cuotas } from '@/core/cuotas';
import { money } from '@/core/pesos';
import { BARRA_LISTO, Boton, Etiqueta, Ficha, Fichas, IOS, Texto, hexA } from './base';
import { CampoPesos } from './pesos';

/** Piezas de formulario que comparten Anotar y Editar: dividir en categorías, compra a cuotas, botones pequeños. */
export const campo = (t: ReturnType<typeof useTema>) => ({
  backgroundColor: t.relleno2, color: t.texto, fontSize: 16, borderRadius: IOS ? 12 : 10, paddingHorizontal: 12, paddingVertical: 10, flex: 1,
  borderWidth: IOS ? 0 : 1, borderColor: t.borde,
}) as const;

export function Cabeza({ titulo, boton, onPress }: { titulo: string; boton: string; onPress: () => void }) {
  const t = useTema();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <Text style={{ flex: 1, color: t.texto, fontSize: 16, fontWeight: '700' }}>{titulo}</Text>
      <Pressable onPress={() => { Haptics.selectionAsync(); onPress(); }} hitSlop={8}>
        <Text style={{ color: t.acentoTexto, fontSize: 14, fontWeight: '600' }}>{boton}</Text>
      </Pressable>
    </View>
  );
}

export function Quitar({ onPress, desactivado }: { onPress: () => void; desactivado?: boolean }) {
  const t = useTema();
  return (
    <Pressable onPress={() => { Haptics.selectionAsync(); onPress(); }} disabled={desactivado} hitSlop={6}
      android_ripple={{ color: hexA(t.baja, 0.2), borderless: true }}
      style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: t.relleno2, opacity: desactivado ? 0.3 : 1 }}>
      <Text style={{ color: t.baja, fontSize: 16, fontWeight: '700' }}>✕</Text>
    </Pressable>
  );
}

/** Compra a cuotas con la tarjeta (igual que en la web: tasa o valor de la cuota, la otra se calcula). */
export function CuotasCampo({ monto, c, onCambio }: { monto: number; c: Cuotas; onCambio: (c: Cuotas) => void }) {
  const t = useApp().tema;
  const r = calcularCuotas(monto, c);
  const OP = [1, 2, 3, 6, 12, 24, 36];
  const campo = { backgroundColor: t.relleno2, color: t.texto, fontSize: 16, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, flex: 1 } as const;
  return (
    <>
      <Etiqueta>¿A cuántas cuotas?</Etiqueta>
      <Fichas>
        {OP.map((n) => <Ficha key={n} texto={String(n)} on={c.n === n} onPress={() => onCambio({ ...c, n })} />)}
        {/* otra cantidad (de 1 a 72), como la casilla "otra" de la web */}
        <TextInput keyboardType="number-pad" inputAccessoryViewID={BARRA_LISTO} placeholder="otra" placeholderTextColor={t.tenue} maxLength={2}
          value={OP.includes(c.n) ? '' : String(c.n)} selectionColor={t.a1} cursorColor={t.a1}
          onChangeText={(v) => { const n = Math.round(Number(v)); if (n >= 1 && n <= 72) onCambio({ ...c, n }); else if (!v) onCambio({ ...c, n: 1 }); }}
          style={{ width: 64, textAlign: 'center', fontSize: 15, color: OP.includes(c.n) ? t.texto : t.acentoTexto, backgroundColor: OP.includes(c.n) ? t.relleno2 : t.a1Suave,
            borderRadius: IOS ? 18 : 10, borderWidth: IOS ? 0 : 1, borderColor: OP.includes(c.n) ? t.borde : t.a1, paddingVertical: 8 }} />
      </Fichas>
      {c.n <= 1 ? <Texto tono="suave" tam={13}>A 1 cuota no hay intereses.</Texto> : (
        <>
          <Texto tono="suave" tam={13}>Escribe una de las dos; la otra se calcula sola.</Texto>
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 6 }}>
            <View style={{ flex: 1 }}>
              <Texto tono="suave2" tam={12}>Tasa mensual %</Texto>
              <TextInput style={campo} keyboardType="decimal-pad" placeholder="ej. 1,9" placeholderTextColor={t.tenue} inputAccessoryViewID={BARRA_LISTO}
                value={c.fuente === 'valor' ? (r.tasa != null ? pct(r.tasa, 4) : '') : c.tasa}
                onChangeText={(v) => onCambio({ ...c, fuente: 'tasa', tasa: v.replace('.', ',') })} />
            </View>
            <View style={{ flex: 1 }}>
              <Texto tono="suave2" tam={12}>Valor de cada cuota</Texto>
              <CampoPesos centavos valor={c.fuente === 'tasa' ? (r.cuota != null ? String(Math.round(r.cuota)) : '') : c.valor}
                onCambio={(v) => onCambio({ ...c, fuente: 'valor', valor: v })} estilo={campo} placeholder="ej. 88.000" />
            </View>
          </View>
          {r.ok && r.cuota != null && r.tasa != null ? (
            <View style={{ backgroundColor: t.relleno, borderRadius: 12, padding: 12, marginTop: 8, gap: 4 }}>
              <Texto tam={14}>Cada mes: <Text style={{ fontWeight: '700' }}>{money(r.cuota)}</Text> × {r.n}</Texto>
              <Texto tam={14} tono={r.tasa ? 'baja' : 'texto'}>Intereses: {r.tasa ? money(Math.max(r.cuota * r.n - monto, 0)) : 'sin intereses'}</Texto>
              <Texto tam={14}>Pagas en total: <Text style={{ fontWeight: '700' }}>{money(r.cuota * r.n)}</Text></Texto>
              <Texto tam={13} tono="suave">Tasa: {pct(r.tasa)}% mensual · ≈ {pct(tasaEA(r.tasa), 1)}% al año</Texto>
            </View>
          ) : !r.ok ? <Texto tono="suave" tam={13}>{r.err}</Texto> : null}
        </>
      )}
    </>
  );
}

export type ParteF = { k: number; categoria: string; monto: string; nota: string };
const sumaP = (l: ParteF[]) => Math.round(l.reduce((a, p) => a + Math.round((Number(p.monto) || 0) * 100) / 100, 0) * 100) / 100;
/** Dividido en varias categorías (crearDivision de la web): de 2 a 20 partes; el monto es la suma */
export function Division({ partes, cats, onCambio, onQuitar, nueva }: {
  partes: ParteF[]; cats: { nombre: string | null; icono: string }[]; onCambio: (l: ParteF[]) => void; onQuitar: () => void; nueva: () => ParteF;
}) {
  const t = useTema();
  const pon = (i: number, x: Partial<ParteF>) => onCambio(partes.map((p, j) => (j === i ? { ...p, ...x } : p)));
  return (
    <View style={{ gap: 10 }}>
      <Cabeza titulo={`Dividido en ${partes.length} partes`} boton="Quitar división" onPress={onQuitar} />
      {partes.map((p, i) => (
        <View key={p.k} style={{ gap: 8, borderTopWidth: i ? 1 : 0, borderTopColor: t.linea, paddingTop: i ? 10 : 0 }}>
          <Texto tono="suave2" tam={12} peso="700">PARTE {i + 1}</Texto>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {cats.filter((c) => c.nombre).map((c) => <Ficha key={c.nombre!} texto={`${c.icono} ${c.nombre}`} on={c.nombre === p.categoria} onPress={() => pon(i, { categoria: c.nombre! })} />)}
          </ScrollView>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <CampoPesos centavos valor={p.monto} onCambio={(monto) => pon(i, { monto })} placeholder="Monto" estilo={campo(t)} />
            <Quitar desactivado={partes.length <= 2} onPress={() => onCambio(partes.filter((_, j) => j !== i))} />
          </View>
          <TextInput value={p.nota} onChangeText={(nota) => pon(i, { nota })} maxLength={60} placeholder="¿Qué fue? (opcional, ej. Claro)"
            placeholderTextColor={t.tenue} selectionColor={t.a1} cursorColor={t.a1} returnKeyType="done" style={campo(t)} />
        </View>
      ))}
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        {partes.length < 20 && <Boton tipo="texto" texto="＋ Agregar parte" estilo={{ paddingHorizontal: 0 }} onPress={() => onCambio([...partes, nueva()])} />}
        <View style={{ flex: 1 }} />
        <Texto tono="suave">Total: <Text style={{ fontWeight: '700', color: t.texto }}>{money(sumaP(partes))}</Text></Texto>
      </View>
    </View>
  );
}
