import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Keyboard, Platform, Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { router, usePathname, type Href } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FullWindowOverlay } from 'react-native-screens';
import * as Haptics from 'expo-haptics';
import type { SupabaseClient } from '@supabase/supabase-js';
import { useApp } from '@/estado/app';
import { medir, moverPagina, type Caja } from '@/estado/objetivos';
import { ponerTuto, tuto, useTutorial } from '@/estado/tutorial';
import { decidir, enDonde, PASOS, TABS, txtDe, ubicar, volverA, type Ctx } from '@/core/tutorial';
import { guardarOnboarding, leerOnboarding } from '@/data/apariencia';
import { TextoB } from '@/ui/graficas';

/**
 * El recorrido, como la web: todo se oscurece menos lo que hay que tocar (con un aro), y una tarjeta dice qué hacer.
 * Avanza solo cuando lo haces; en los pasos que solo se leen sale Siguiente.
 * Para que nunca te deje sin salida (qué se muestra lo decide decidir(), que se prueba sin teléfono):
 *  - solo oscurece si estás en la página donde está lo que se resalta y se pudo medir; si no, sale "Llévame ahí";
 *  - en el pie (que es nativo y se calcula) oscurece pero deja tocar;
 *  - si tocas lo oscuro dos veces, deja tocar donde quieras en ese paso;
 *  - con una hoja abierta (billetes, emojis) no se muestra; la tarjeta se puede recoger en un botoncito;
 *  - en los formularios va una banda corta abajo (y las páginas dejan ese espacio al final), o arriba si está el teclado;
 *  - si sales del formulario sin terminar, vuelve al sub-paso de antes;
 *  - la tarjeta nunca se sale de la pantalla: si no cabe, el texto se desliza; Salir siempre está.
 * En iPhone va en una capa encima de todo (FullWindowOverlay). Esa capa pone cada vista nueva ENCIMA de las
 * otras sin respetar el orden: por eso todo va dentro de una sola vista que no se aplana (collapsable={false});
 * si no, lo oscuro que aparecía después quedaba encima de la tarjeta (botones apagados y sin poder tocarlos).
 */
/**
 * Ir a una página del recorrido sin apilar pantallas. Con router.navigate solo, en iPhone la página se abría
 * DENTRO del formulario abierto (como una hoja nueva, sin el pie) y el hueco salía corrido.
 * - Una pestaña: se vuelve a ella cerrando todo lo que haya encima (dismissTo).
 * - Una página: se vuelve a la pestaña de donde sale y desde ahí se abre.
 * dismissTo nunca queda "sin hacer" aunque ya estés ahí (dismissAll sí: salía el aviso rojo POP_TO_TOP).
 */
const PESTANA_DE = (href: string) => (/^\/(datos|cobros|categorias)/.test(href) ? '/mas' : '/');
export function irA(href: string) {
  if (TABS.includes(href)) { router.dismissTo(href as Href); return; }
  router.dismissTo(PESTANA_DE(href) as Href);
  router.navigate(href as Href);
}
async function guardarOB(sb: SupabaseClient | null, cambios: Record<string, unknown>) {
  if (!sb || tuto().repaso) return;
  try { const ob = (await leerOnboarding(sb)) ?? {}; await guardarOnboarding(sb, { ...ob, ...cambios }); } catch { /* se intenta en el siguiente paso */ }
}
const M = 8;   // el margen del hueco alrededor de lo señalado
const IOS = Platform.OS === 'ios';
const ESC = 1.35;   // hasta dónde crece la letra si el teléfono la tiene grande (para que todo quepa)

export function Tutorial() {
  const E = useTutorial();
  const { sb, datos: d, tema: t } = useApp();
  const ruta = usePathname();
  const ins = useSafeAreaInsets();
  const { width: W, height: H } = useWindowDimensions();
  const [caja, setCaja] = useState<Caja | null>(null);
  const [fuera, setFuera] = useState(false);          // está en la página pero no se ve
  const [altoCard, setAltoCard] = useState(170);
  const [teclado, setTeclado] = useState(false);
  const [recogida, setRecogida] = useState(false);
  const [toques, setToques] = useState(0);
  const reqVisto = useRef(false);
  const paso = PASOS[E.i], sub = paso?.sub[E.j];
  const ctx = useMemo<Ctx | null>(() => (d ? { d, ruta, ult: E.ult, eventos: E.eventos } : null), [d, ruta, E.ult, E.eventos]);

  const terminar = async () => {
    const real = !tuto().repaso;
    ponerTuto({ activo: false, repaso: false, reserva: 0 });
    irA('/');
    if (real) await guardarOB(sb, { terminado: true, setup: 'listo', fecha: new Date().toISOString().slice(0, 10) });
  };
  const sigPaso = async (hecho: boolean) => {
    const T = tuto(), p = PASOS[T.i];
    if (!T.repaso && p) {
      const ob = sb ? (await leerOnboarding(sb).catch(() => null)) ?? {} : {};
      const Hs = new Set(ob.hechos ?? []); if (hecho) Hs.add(p.id);
      await guardarOB(sb, { tour: T.i + 1, hechos: [...Hs] });
    }
    if (T.i + 1 >= PASOS.length) return terminar();
    ponerTuto({ i: T.i + 1, j: 0, b0: -1 });
  };
  const sigSub = () => {
    const T = tuto(), p = PASOS[T.i];
    if (T.j < p.sub.length - 1) ponerTuto({ j: T.j + 1 }); else sigPaso(true);
  };
  const omitir = async () => {
    const T = tuto(), p = PASOS[T.i];
    if (!T.repaso && sb) {
      const ob = (await leerOnboarding(sb).catch(() => null)) ?? {};
      const O = new Set(ob.omitidos ?? []); O.add(p.id); await guardarOB(sb, { omitidos: [...O] });
    }
    if (T.i + 1 >= PASOS.length) return terminar();
    ponerTuto({ i: T.i + 1, j: 0, b0: -1 });
  };

  /* el teclado: con él abierto la tarjeta va arriba y corta */
  useEffect(() => {
    const a = Keyboard.addListener(IOS ? 'keyboardWillShow' : 'keyboardDidShow', () => setTeclado(true));
    const b = Keyboard.addListener(IOS ? 'keyboardWillHide' : 'keyboardDidHide', () => setTeclado(false));
    return () => { a.remove(); b.remove(); };
  }, []);
  /* cada sub-paso empieza limpio: sin "dejar tocar", sin recoger, y sin haber entrado al formulario */
  useEffect(() => {
    reqVisto.current = false;
    const tm = setTimeout(() => { setToques(0); setRecogida(false); }, 0);
    return () => clearTimeout(tm);
  }, [E.i, E.j, E.activo]);
  /* al entrar a un paso: cuánto había (para saber si ya lo hiciste) y, si ya estaba hecho al retomar, se salta */
  useEffect(() => {
    if (!E.activo || !paso || !ctx || E.b0 !== -1) return;
    const b0 = paso.base ? paso.base(ctx) : 0;
    ponerTuto({ b0 });
    if (!E.repaso && E.i > 0 && paso.hecho && paso.hecho(ctx, b0) && paso.id !== 'movimiento') sigPaso(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo al entrar al paso
  }, [E.activo, E.i, E.b0, ctx]);
  /* al llegar a un sub-paso: ir a su página (o a una con el pie, si hay que tocar el pie) */
  useEffect(() => {
    if (!E.activo || !sub) return;
    if (sub.pag && sub.pag !== ruta) irA(sub.pag);
    else if (sub.sel?.startsWith('tab:') && !TABS.includes(ruta)) irA('/');
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo al cambiar de sub-paso
  }, [E.activo, E.i, E.j]);
  /* avanzar solo cuando haces lo que pide; si sales del formulario sin terminar, volver al sub-paso de antes */
  useEffect(() => {
    if (!E.activo || !paso || !sub || !ctx || E.b0 === -1) return;
    if (paso.hecho && !sub.ver && paso.hecho(ctx, E.b0)) { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); sigPaso(true); return; }
    if (sub.listo && sub.listo(ctx)) { Haptics.selectionAsync(); sigSub(); return; }
    if (sub.req?.(ctx)) { reqVisto.current = true; return; }
    const j = volverA(sub, ctx, reqVisto.current);
    if (j == null) return;
    /* se espera un momento: al guardar, la app primero cierra el formulario y luego llegan los datos */
    const i = E.i, j0 = E.j;
    const tm = setTimeout(() => { const T = tuto(); if (T.activo && T.i === i && T.j === j0) ponerTuto({ j }); }, 1500);
    return () => clearTimeout(tm);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- revisa cada vez que cambia algo de la app
  }, [E.activo, E.i, E.j, E.b0, ctx]);
  /* dónde está lo que hay que señalar (se mide seguido: la página se puede mover) */
  const sel = sub?.sel, donde = sub?.donde, libre = !!sub?.libre;
  useEffect(() => {
    let vivo = true;
    const aqui = !!sel && (sel.startsWith('tab:') ? TABS.includes(ruta) : !donde || enDonde(ruta, donde));
    if (!E.activo || !sel || libre || !aqui) {
      /* nada que señalar en esta página (después de pintar, para no encadenar renders) */
      const tm = setTimeout(() => { if (vivo) { setCaja(null); setFuera(false); } }, 0);
      return () => { vivo = false; clearTimeout(tm); };
    }
    let corrida = 0, quieto = 0;
    const desde = Date.now();
    const mirar = async () => {
      /* recién cambió la página: se espera a que termine la animación (si no, el hueco sale sobre la pantalla de antes) */
      if (Date.now() - desde < 350) return;
      let c: Caja | null;
      if (sel.startsWith('tab:')) {
        /* el pie es nativo: se calcula su botón (4 iguales a lo ancho, abajo).
           iPhone: la barra flota a 22 del borde con 12,5 de relleno (medido en un iPhone 17 Pro con iOS 27) */
        const k = Number(sel.slice(4));
        if (IOS) { const ancho = (W - 69) / 4; c = { x: 34.5 + ancho * k, y: H - ins.bottom - 42, w: ancho, h: 52 }; }
        else { const ancho = W / 4; c = { x: ancho * k, y: H - ins.bottom - 72, w: ancho, h: 72 }; }
      } else c = await medir(sel);
      /* si está fuera de la pantalla, se corre la página para que quede a la vista (y se espera a que termine de correrse).
         Si es muy alto (el buscador), solo se corre una vez y solo si casi no se ve: así puedes bajar tú hasta su botón */
      const alto = !!c && c.h > (H - ins.top - ins.bottom) * 0.45;
      const lejos = !!c && (alto ? c.y > H * 0.55 || c.y + c.h < ins.top + 120 : c.y < ins.top + 60 || c.y + c.h > H - 230);
      if (c && !sel.startsWith('tab:') && lejos && corrida < (alto ? 1 : 3) && Date.now() > quieto) {
        corrida++; quieto = Date.now() + 500;
        moverPagina(c.y - Math.max(ins.top + 90, alto ? 0 : (H - c.h) * 0.3));
      }
      const oculto = !!c && (c.y + c.h < 40 || c.y > H - 40 || c.x > W || c.x + c.w < 0 || c.w < 4 || c.h < 4);
      if (oculto) c = null;
      if (!vivo) return;
      setFuera(oculto && Date.now() > quieto);   // mientras se corre la página no se dice "baja un poco"
      setCaja((a) => (a && c && Math.abs(a.x - c.x) < 1 && Math.abs(a.y - c.y) < 1 && Math.abs(a.w - c.w) < 1 && Math.abs(a.h - c.h) < 1 ? a : c));
    };
    const tm = setTimeout(() => { if (vivo) setCaja(null); }, 0);
    const iv = setInterval(mirar, 250);
    return () => { vivo = false; clearTimeout(tm); clearInterval(iv); };
  }, [E.activo, E.i, E.j, sel, donde, libre, ruta, W, H, ins.bottom, ins.top]);

  /* qué se muestra */
  const tabs = TABS.includes(ruta);
  const arriba = ins.top + 6, abajo = ins.bottom + (tabs ? 76 : 10);
  const grande = !!caja && caja.h > (H - arriba - abajo) * 0.45;
  const D = E.activo && paso && sub && ctx
    ? decidir({ paso, sub, c: ctx, caja: !!caja, repaso: E.repaso, libreToque: toques >= 2, hojas: E.hojas, teclado, recogida, grande })
    : null;
  const r = D?.mascara === 'hueco' && caja ? { l: Math.max(0, caja.x - M), t: Math.max(0, caja.y - M), r: Math.min(W, caja.x + caja.w + M), b: Math.min(H, caja.y + caja.h + M) } : null;
  let pos = { top: arriba, max: H - arriba - abajo };
  if (D?.modo === 'banda') pos = D.bandaArriba ? { top: arriba, max: (H - arriba - abajo) * 0.4 } : { top: H - abajo - Math.min(altoCard, (H - arriba - abajo) * 0.4), max: (H - arriba - abajo) * 0.4 };
  else if (D?.modo === 'tarjeta') pos = ubicar({ H, arriba, abajo, alto: altoCard, r: r && { t: r.t, b: r.b }, centro: D.mascara === 'todo' });
  /* si la tarjeta (o el botoncito) queda abajo, las páginas dejan ese espacio al final para poder ver lo que tapa */
  const alFondo = D && (D.modo === 'pildora' || (D.modo === 'banda' && !D.bandaArriba) || (D.modo === 'tarjeta' && D.mascara === 'ninguna' && pos.top + altoCard >= H - abajo - 4));
  const reserva = !D ? 0 : D.modo === 'pildora' ? 56 : alFondo ? Math.round(altoCard + 16) : 0;
  useEffect(() => { if (tuto().reserva !== reserva) ponerTuto({ reserva }); }, [reserva]);

  if (!D || !paso || !sub || !ctx || D.modo === 'nada') return null;

  /* recogida: un botoncito abajo a la derecha para volver a abrirla */
  if (D.modo === 'pildora') {
    const boton = (
      <View collapsable={false} pointerEvents="box-none" style={{ position: 'absolute', left: 0, top: 0, width: W, height: H }}>
        <Pressable onPress={() => { Haptics.selectionAsync(); setRecogida(false); }} accessibilityLabel="Abrir el tutorial"
          style={{ position: 'absolute', right: 12, top: H - abajo - 44, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, height: 40,
            borderRadius: 999, backgroundColor: t.a1, shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 8 }}>
          <Text maxFontSizeMultiplier={ESC} style={{ color: t.sobreAcento, fontWeight: '800', fontSize: 13 }}>🧭 Tutorial · {E.i + 1}/{PASOS.length}</Text>
        </Pressable>
      </View>
    );
    return IOS ? <FullWindowOverlay>{boton}</FullWindowOverlay> : boton;
  }

  const banda = D.modo === 'banda';
  const sombra = 'rgba(0,0,0,0.62)';
  /* tocar lo oscuro: la primera vez explica; la segunda deja tocar todo en este paso */
  const tocarOscuro = () => { Haptics.selectionAsync(); setToques((n) => n + 1); };
  const tapa = (k: string, s: { left: number; top: number; width: number; height: number }) => (
    <View key={k} pointerEvents={D.bloquea ? 'auto' : 'none'} onStartShouldSetResponder={() => D.bloquea} onResponderRelease={tocarOscuro}
      style={{ position: 'absolute', backgroundColor: sombra, ...s, width: Math.max(0, s.width), height: Math.max(0, s.height) }} />
  );
  const texto = txtDe(sub, ctx);
  const cuerpo = banda ? texto.split('\n')[0] : texto.replace(/\n/g, '\n\n');
  /* con el teclado abierto la banda va arriba y mínima (2 líneas, sin botones): así no tapa el campo que escribes.
     Al cerrar el teclado vuelven Siguiente/Omitir; Recoger y Salir siempre están */
  const mini = banda && D.bandaArriba;
  const botones = !mini && (D.siguiente || D.omitir || D.llevar);

  const capa = (
    <View collapsable={false} pointerEvents="box-none" style={{ position: 'absolute', left: 0, top: 0, width: W, height: H }}>
      {D.mascara === 'todo' && tapa('todo', { left: 0, top: 0, width: W, height: H })}
      {r && <>
        {tapa('t', { left: 0, top: 0, width: W, height: r.t })}
        {tapa('b', { left: 0, top: r.b, width: W, height: H - r.b })}
        {tapa('l', { left: 0, top: r.t, width: r.l, height: r.b - r.t })}
        {tapa('r', { left: r.r, top: r.t, width: W - r.r, height: r.b - r.t })}
        {/* el aro; en los pasos que solo se leen, lo de adentro no se puede tocar */}
        <View pointerEvents={D.aroBloquea ? 'auto' : 'none'} onStartShouldSetResponder={() => D.aroBloquea}
          style={{ position: 'absolute', left: r.l, top: r.t, width: r.r - r.l, height: r.b - r.t, borderRadius: 18, borderWidth: 3, borderColor: t.a1 }} />
      </>}
      <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, top: pos.top }}>
        <View onLayout={(e) => { const h = Math.round(e.nativeEvent.layout.height); if (Math.abs(h - altoCard) > 2) setAltoCard(h); }}
          style={{ marginHorizontal: banda ? 10 : 12, maxHeight: Math.max(110, pos.max), borderRadius: banda ? 18 : 22, padding: banda ? 10 : 14, gap: banda ? 4 : 8,
            backgroundColor: t.hoja, borderWidth: 1, borderColor: banda ? t.a1 : t.borde,
            shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <Text maxFontSizeMultiplier={ESC} numberOfLines={1} style={{ flex: 1, color: t.acentoTexto, fontSize: 11.5, fontWeight: '800', letterSpacing: 0.4 }}>
              {(E.repaso ? 'VISTA PREVIA' : `PASO ${E.i + 1} DE ${PASOS.length}`) + (banda ? ` · ${paso.tit.toUpperCase()}` : '')}
            </Text>
            <Pressable hitSlop={12} onPress={() => { Haptics.selectionAsync(); setRecogida(true); }} accessibilityLabel="Recoger el tutorial">
              <Text maxFontSizeMultiplier={ESC} style={{ color: t.suave, fontSize: 13, fontWeight: '700' }}>Recoger</Text>
            </Pressable>
            <Pressable hitSlop={12} onPress={terminar} accessibilityLabel="Salir del recorrido">
              <Text maxFontSizeMultiplier={ESC} style={{ color: t.suave, fontSize: 13, fontWeight: '700' }}>Salir ✕</Text>
            </Pressable>
          </View>
          {!banda && <Text maxFontSizeMultiplier={ESC} style={{ color: t.texto, fontSize: 17, fontWeight: '800' }}>{paso.tit}</Text>}
          <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={{ gap: 6 }} bounces={false} showsVerticalScrollIndicator>
            <TextoB txt={cuerpo} tam={banda ? 13.5 : 14} color={t.suave2} maxEscala={ESC} lineas={mini ? 2 : undefined} />
            {fuera && !caja && <Text maxFontSizeMultiplier={ESC} style={{ color: t.tenue, fontSize: 12 }}>Baja un poco para verlo resaltado.</Text>}
            {D.mascara !== 'ninguna' && D.bloquea && toques === 1 && (
              <Text maxFontSizeMultiplier={ESC} style={{ color: t.tenue, fontSize: 12 }}>{sub.ver ? 'Toca Siguiente para seguir.' : 'Toca lo que está resaltado.'} Si necesitas tocar otra cosa, toca lo oscuro otra vez.</Text>
            )}
            {toques >= 2 && D.mascara !== 'ninguna' && <Text maxFontSizeMultiplier={ESC} style={{ color: t.tenue, fontSize: 12 }}>Listo: en este paso puedes tocar donde quieras.</Text>}
            {!D.aqui && D.llevar && <Text maxFontSizeMultiplier={ESC} style={{ color: t.tenue, fontSize: 12 }}>Esto está en otra pantalla.</Text>}
          </ScrollView>
          {botones && (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: banda ? 2 : 2 }}>
              {D.llevar && <Btn txt="Llévame ahí" tipo="tonal" chico={banda} onPress={() => irA(D.llevar!)} />}
              {D.siguiente && <Btn txt={sub.boton || 'Siguiente'} chico={banda} onPress={sigSub} />}
              {D.omitir && <Btn txt="Omitir este paso" tipo="texto" chico={banda} onPress={omitir} />}
            </View>
          )}
        </View>
      </View>
    </View>
  );
  return IOS ? <FullWindowOverlay>{capa}</FullWindowOverlay> : capa;
}

function Btn({ txt, onPress, tipo = 'lleno', chico }: { txt: string; onPress: () => void; tipo?: 'lleno' | 'tonal' | 'texto'; chico?: boolean }): ReactNode {
  const { tema: t } = useApp();
  return (
    <Pressable onPress={() => { Haptics.selectionAsync(); onPress(); }} hitSlop={4}
      style={({ pressed }) => ({ paddingHorizontal: chico ? 14 : 16, paddingVertical: chico ? 7 : 10, borderRadius: 999, opacity: pressed ? 0.7 : 1,
        backgroundColor: tipo === 'lleno' ? t.a1 : tipo === 'tonal' ? t.a1Suave : 'transparent' })}>
      <Text maxFontSizeMultiplier={ESC} style={{ color: tipo === 'lleno' ? t.sobreAcento : tipo === 'tonal' ? t.acentoTexto : t.suave, fontWeight: '700', fontSize: chico ? 13.5 : 14 }}>{txt}</Text>
    </Pressable>
  );
}
