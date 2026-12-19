import { useState, type ReactNode } from 'react';
import { Image, Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { SegmentedControl } from '@expo/ui/community/segmented-control';
import * as Haptics from 'expo-haptics';
import {
  BNOM, conMonedas, confirmar, crearBM, evaluar, limpiaB, ponerForma, sumaB, textoB, tocar,
  type BM, type Fila, type Pedido,
} from '@/core/billetes';
import { FOTO_BILLETE, FOTO_MONEDA } from '@/core/billetes-img';
import { ctaNom } from '@/core/cuentas';
import { money } from '@/core/pesos';
import { useHojaTuto } from '@/estado/tutorial';
import { useTema } from '@/estado/app';
import type { Datos } from '@/data/tipos';
import { Boton, IOS, Tarjeta, Texto, hexA } from './base';

/**
 * El contador de billetes y monedas (el "modal-billetes" de la web), como hoja nativa:
 * en iPhone una hoja (pageSheet), en Android una pantalla completa. Toda la cuenta la hace
 * src/core/billetes.ts, que es la misma de la web; aquí solo se pinta.
 */
export type ResultadoB = { billetes: Record<number, number> | null; monedas: number; monedas_det: Record<number, number> | null };

export function HojaBilletes({ d, pedido, onListo, onCancelar }: {
  d: Datos; pedido: Pedido | null; onListo: (r: ResultadoB) => void; onCancelar: () => void;
}) {
  const t = useTema();
  useHojaTuto(!!pedido);
  return (
    <Modal visible={!!pedido} animationType="slide" presentationStyle={IOS ? 'pageSheet' : 'fullScreen'}
      onRequestClose={onCancelar} statusBarTranslucent navigationBarTranslucent>
      <SafeAreaProvider>
        <SafeAreaView edges={IOS ? ['bottom'] : ['top', 'bottom']} style={{ flex: 1, backgroundColor: IOS ? t.hoja : t.fondo }}>
          {/* la key hace que cada pedido arranque con su propio contador */}
          {pedido && <Contador key={`${pedido.caja}|${pedido.titulo}|${pedido.sub}`} d={d} pedido={pedido} onListo={onListo} onCancelar={onCancelar} />}
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
}

function Contador({ d, pedido, onListo, onCancelar }: { d: Datos; pedido: Pedido; onListo: (r: ResultadoB) => void; onCancelar: () => void }) {
  const t = useTema();
  const [b, setB] = useState<BM>(() => crearBM(d, pedido));
  const nom = (id: string) => ctaNom(d, id);
  const v = evaluar(b, nom);
  const pon = (x: BM) => { Haptics.selectionAsync(); setB(x); };
  const listo = () => { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); onListo(confirmar(b, v)); };
  const CM = b.conMonedas, GM = b.gm;
  const etq = GM ? 'moneda' : 'moneda · no se guarda';
  const hint = v.exacto ? v.textos.hp : CM ? (GM ? v.textos.hm.replace('; las monedas no se guardan', ' y también las monedas') : v.textos.hm) : v.textos.hp;
  const partes = (bi: number, mo: number) => (mo ? ` (billetes ${money(bi)} + monedas ${money(mo)})` : '');
  const filas = (l: Fila[]) => l.map((f) => <FilaConteo key={f.lado + f.d} f={f} etq={etq} onTocar={(k) => pon(tocar(b, f.lado, f.d, k))} />);

  return (
    <>
      {/* cabecera: Cancelar · título · Listo (como las hojas nativas) */}
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingTop: IOS ? 10 : 4, minHeight: 52 }}>
        <Pressable onPress={onCancelar} hitSlop={8} style={{ padding: 10 }}>
          <Text style={{ color: t.acentoTexto, fontSize: 17 }}>Cancelar</Text>
        </Pressable>
        <View style={{ flex: 1 }} />
        <Pressable onPress={listo} disabled={!v.ok} hitSlop={8} style={{ padding: 10, opacity: v.ok ? 1 : 0.35 }}>
          <Text style={{ color: t.acentoTexto, fontSize: 17, fontWeight: '700' }}>Listo</Text>
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 4, gap: 14, paddingBottom: 32 }}>
        <View style={{ gap: 2 }}>
          <Texto tam={26} peso="800">{pedido.titulo}</Texto>
          {!!pedido.sub && <Texto tono="suave" tam={15}>{pedido.sub}</Texto>}
        </View>

        {!v.exacto && (
          <>
            <SegmentedControl values={['Solo billetes', 'Billetes y monedas']} selectedIndex={CM ? 1 : 0}
              onChange={(e) => pon(conMonedas(b, e.nativeEvent.selectedSegmentIndex === 1))}
              tintColor={IOS ? undefined : t.a1Suave} appearance={t.claro ? 'light' : 'dark'} style={{ height: IOS ? 34 : 48 }} />
            {CM && <Texto tono="suave" tam={13}>{GM ? `Las monedas entran y salen de ${nom(b.caja)}, como los billetes.`
              : 'Las monedas quedan anotadas pero no entran ni salen de la billetera.'} Aquí no se llena nada solo.</Texto>}
          </>
        )}

        {/* paso 1: el lado principal */}
        <Tarjeta estilo={{ gap: 6 }}>
          <Texto tam={17} peso="700">{v.textos.p}</Texto>
          <Texto tono="suave" tam={13}>{hint}</Texto>
          {CM && <Sub>Billetes</Sub>}
          {filas(v.principal.filas)}
          {v.exacto && !v.principal.filas.length && <Texto tono="tenue" tam={14}>{nom(b.caja)} no tiene billetes</Texto>}
          {CM && <Sub>Monedas</Sub>}
          {CM && filas(v.principal.monedas)}
          <Total bien={v.exacto ? v.ok : v.principal.bien}
            texto={v.exacto ? 'Pasan' : `${b.dir < 0 ? 'Entregas' : 'Te dan'}${partes(v.principal.billetes, v.principal.mon)}`} valor={v.principal.tot} />
          {v.principal.falta && <Aviso>{v.principal.falta}</Aviso>}
          {v.exacto && v.avisos.filter((a) => !a.endsWith('no tiene billetes')).map((a) => <Aviso key={a}>{a}</Aviso>)}
          {v.sinBilletes && (
            <View style={{ gap: 4, marginTop: 6 }}>
              <Texto tono="suave" tam={13}>¿No fue en billetes justos (monedas, o no cuadra)? Los saldos quedan bien y los billetes los cuadras después en Cuadrar saldos.</Texto>
              <Boton tipo="tonal" texto="Guardar sin decir los billetes"
                onPress={() => onListo({ billetes: null, monedas: 0, monedas_det: null })} />
            </View>
          )}
        </Tarjeta>

        {/* paso 2: el vuelto */}
        {v.vuelto && (
          <Tarjeta estilo={{ gap: 6 }}>
            <Texto tam={17} peso="700">{v.textos.v}</Texto>
            <Texto tono="suave" tam={13}>{v.vuelto.texto}</Texto>
            {v.vuelto.formas.length > 1 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 4 }}>
                {v.vuelto.formas.map((f, i) => {
                  const on = JSON.stringify(limpiaB(f)) === JSON.stringify(limpiaB(b.dir < 0 ? b.entra : b.sale));
                  return (
                    <Pressable key={i} onPress={() => pon(ponerForma(b, f))}
                      style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: IOS ? 16 : 10, backgroundColor: on ? t.a1Suave : t.relleno2,
                        borderWidth: on ? 1 : IOS ? 0 : 1, borderColor: on ? t.a1 : t.borde }}>
                      <Text style={{ color: on ? t.acentoTexto : t.texto, fontSize: 14, fontWeight: on ? '700' : '500' }}>{textoB(f)}</Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            )}
            {CM && <Sub>Billetes</Sub>}
            {filas(v.vuelto.filas)}
            {CM && <Sub>Monedas</Sub>}
            {CM && filas(v.vuelto.monedas)}
            <Total bien={v.vuelto.bien} texto={CM ? `Vuelto${partes(v.vuelto.billetes, v.vuelto.mon)}` : 'En billetes'} valor={v.vuelto.tot} />
          </Tarjeta>
        )}

        {!v.exacto && v.avisos.map((a) => <Aviso key={a}>{a}</Aviso>)}

        {/* cómo quedan las billeteras */}
        <Total grande bien={v.ok} valor={v.queda.nueva}
          texto={`${nom(b.caja)} queda en${v.queda.cambio ? ` (${v.queda.cambio > 0 ? '+' : '−'}${money(Math.abs(v.queda.cambio))})` : ''}`}
          detalle={v.queda.mon != null ? `billetes ${money(v.queda.billetes)} + monedas ${money(v.queda.mon)}` : undefined} />
        {v.exacto && v.quedaDestino != null && (
          <Total grande bien={v.ok} valor={v.quedaDestino}
            texto={`${nom(b.destino || '')} queda en${v.principal.tot ? ` (+${money(v.principal.tot)})` : ''}`} />
        )}
        {!v.exacto && GM && <Texto tono="tenue" tam={12}>Tienes {money(sumaB(b.W))} en billetes y {money(sumaB(b.MW))} en monedas.</Texto>}

        <Boton texto="Listo" onPress={listo} desactivado={!v.ok} estilo={{ marginTop: 4 }} />
      </ScrollView>
    </>
  );
}

/** una fila de billete o moneda con − n + (como filaB / filaM de la web) */
export function FilaConteo({ f, etq, onTocar }: { f: Fila; etq: string; onTocar: (k: 1 | -1) => void }) {
  const t = useTema();
  const tope = f.max != null && f.n >= f.max;
  const foto = f.moneda ? `data:image/png;base64,${FOTO_MONEDA[f.d]}` : `data:image/jpeg;base64,${FOTO_BILLETE[f.d]}`;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 6, opacity: f.n ? 1 : 0.72 }}>
      <View style={{ width: 64, alignItems: 'center' }}>
        <Image source={{ uri: foto }} style={f.moneda ? { width: 34, height: 34, borderRadius: 17 } : { width: 64, height: 30, borderRadius: 5 }} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ color: t.texto, fontSize: 16, fontWeight: '700' }}>{money(f.d)}</Text>
        <Text style={{ color: t.suave, fontSize: 12 }} numberOfLines={1}>
          {f.max != null ? `tienes ${f.max} · ` : ''}{f.moneda ? etq : BNOM[f.d]}
        </Text>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Mas texto="−" desactivado={!f.n} onPress={() => onTocar(-1)} />
        <Text style={{ color: t.texto, fontSize: 18, fontWeight: '700', minWidth: 28, textAlign: 'center', fontVariant: ['tabular-nums'] }}>{f.n}</Text>
        <Mas texto="+" desactivado={tope} onPress={() => onTocar(1)} />
      </View>
    </View>
  );
}

function Mas({ texto, desactivado, onPress }: { texto: string; desactivado: boolean; onPress: () => void }) {
  const t = useTema();
  return (
    <Pressable onPress={onPress} disabled={desactivado} hitSlop={4} android_ripple={{ color: hexA(t.a1, 0.25), borderless: true }}
      style={({ pressed }) => ({ width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center',
        backgroundColor: texto === '+' ? t.a1Suave : t.relleno2, opacity: desactivado ? 0.3 : IOS && pressed ? 0.6 : 1 })}>
      <Text style={{ color: texto === '+' ? t.acentoTexto : t.texto, fontSize: 22, fontWeight: '600', marginTop: -2 }}>{texto}</Text>
    </Pressable>
  );
}

function Sub({ children }: { children: ReactNode }) {
  const t = useTema();
  return <Text style={{ color: t.suave2, fontSize: 12, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.6, marginTop: 6 }}>{children}</Text>;
}

function Aviso({ children }: { children: ReactNode }) {
  const t = useTema();
  return (
    <View style={{ backgroundColor: t.avisoSuave, borderRadius: 12, padding: 10 }}>
      <Text style={{ color: t.avisoTexto, fontSize: 14, lineHeight: 20 }}>{children}</Text>
    </View>
  );
}

function Total({ bien, texto, valor, detalle, grande }: { bien: boolean; texto: string; valor: number; detalle?: string; grande?: boolean }) {
  const t = useTema();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 6, borderRadius: 12, paddingHorizontal: 12, paddingVertical: grande ? 12 : 9,
      backgroundColor: bien ? t.subeSuave : t.bajaSuave }}>
      <View style={{ flex: 1 }}>
        <Text style={{ color: t.texto, fontSize: 14 }}>{texto}</Text>
        {detalle && <Text style={{ color: t.suave, fontSize: 12 }}>{detalle}</Text>}
      </View>
      <Text style={{ color: bien ? t.sube : t.baja, fontSize: grande ? 20 : 17, fontWeight: '800' }}>{money(valor)}</Text>
    </View>
  );
}
