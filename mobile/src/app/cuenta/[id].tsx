import { useState } from 'react';
import { Alert, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { useApp } from '@/estado/app';
import { abrirCuenta, avisoPapeleraCuenta, COLORES_CTA, DIAS_PAGO, planCuenta, textoIntereses, vistaCuenta, type FormCuenta, type Periodo } from '@/core/admin';
import { DEN, MON, sumaB } from '@/core/billetes';
import { cuenta } from '@/core/cuentas';
import { money } from '@/core/pesos';
import { borrarCuenta, guardarCuenta } from '@/data/admin';
import type { Cuenta, Datos } from '@/data/tipos';
import { BARRA_LISTO, Boton, Etiqueta, Ficha, Fichas, IOS, Mensaje, Pagina, Tarjeta, Texto } from '@/ui/base';
import { FilaConteo } from '@/ui/billetes';
import { FechaOpcional } from '@/ui/fecha';
import { campo } from '@/ui/form';
import { CampoPesos } from '@/ui/pesos';

/** Crear o editar una cuenta o tarjeta (el modal-cta de la web). id = "nueva" para crear. */
export default function CuentaForm() {
  const { id, tipo } = useLocalSearchParams<{ id: string; tipo?: string }>();
  const { datos: d } = useApp();
  if (!d) return <Pagina conEncabezado><Texto tono="suave">Cargando…</Texto></Pagina>;
  return <Formulario key={id} d={d} f0={abrirCuenta(d, id === 'nueva' ? null : id, (tipo as Cuenta['tipo']) || 'virtual')} />;
}

function Formulario({ d, f0 }: { d: Datos; f0: FormCuenta }) {
  const { sb, recargar, tema: t } = useApp();
  const [f, setF] = useState(f0);
  const [msg, setMsg] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState<'' | 'guardar' | 'borrar'>('');
  const v = vistaCuenta(d, f);
  const pon = (x: Partial<FormCuenta>) => { setMsg(null); setF((a) => ({ ...a, ...x })); };
  const ponInt = (x: Partial<FormCuenta['int']>) => pon({ int: { ...f.int, ...x } });
  const tocar = (o: Record<number, number>, den: number, k: number) => { const n = { ...o }; const c = (n[den] || 0) + k; if (c <= 0) delete n[den]; else n[den] = c; return n; };
  const k = f.id ? cuenta(d, f.id) : undefined;

  const guardar = async () => {
    if (!sb) return;
    const p = planCuenta(d, f);
    if (!p.ok) { setMsg(p.err); Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error); return; }
    setOcupado('guardar');
    try {
      await guardarCuenta(sb, p, f.id);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await recargar();
      router.back();
    } catch (e) { setMsg((e as Error).message); } finally { setOcupado(''); }
  };
  const papelera = () => {
    if (!k || !sb) return;
    Alert.alert(`¿Mandar "${k.nombre}" a la papelera?`, avisoPapeleraCuenta(k), [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Mandar a la papelera', style: 'destructive', onPress: async () => {
        setOcupado('borrar');
        try { await borrarCuenta(sb, k.id); await recargar(); router.back(); } catch (e) { setMsg((e as Error).message); } finally { setOcupado(''); }
      } },
    ]);
  };

  return (
    <Pagina conEncabezado>
      <Stack.Screen options={{ title: v.titulo }} />
      <Texto tono="suave">{v.sub}</Texto>
      <Tarjeta estilo={{ gap: 4 }}>
        {v.conTipo && (
          <>
            <Etiqueta>¿Cómo es?</Etiqueta>
            <Fichas>
              <Ficha texto="🏦 Virtual" on={f.tipo === 'virtual'} onPress={() => pon({ tipo: 'virtual' })} />
              <Ficha texto="💵 En efectivo" on={f.tipo === 'efectivo'} onPress={() => pon({ tipo: 'efectivo' })} />
            </Fichas>
            <Texto tono="suave" tam={12}>{v.hintTipo}</Texto>
          </>
        )}
        <Etiqueta>Nombre</Etiqueta>
        <TextInput value={f.nombre} onChangeText={(nombre) => pon({ nombre })} maxLength={30} placeholder={v.placeholder} placeholderTextColor={t.tenue}
          autoFocus={!f.id} selectionColor={t.a1} cursorColor={t.a1} returnKeyType="done" style={{ ...campo(t), flex: undefined, paddingVertical: 12 }} />
        {v.conCorte && (
          <>
            <Etiqueta>Día de corte (1 a 28)</Etiqueta>
            <TextInput value={f.corte} onChangeText={(corte) => pon({ corte: corte.replace(/\D/g, '') })} keyboardType="number-pad" maxLength={2} placeholder="ej. 14"
              placeholderTextColor={t.tenue} inputAccessoryViewID={BARRA_LISTO} selectionColor={t.a1} cursorColor={t.a1} style={{ ...campo(t), flex: undefined, paddingVertical: 12, width: 120 }} />
          </>
        )}
        {v.conPago && (
          <>
            <Etiqueta>Día límite de pago</Etiqueta>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              <Ficha texto="— no lo sé" on={!f.pago} onPress={() => pon({ pago: null })} />
              {DIAS_PAGO.map(([n, txt]) => <Ficha key={n} texto={n === 1 || n === 31 ? txt : String(n)} on={f.pago === n} onPress={() => pon({ pago: n })} />)}
            </ScrollView>
            <Texto tono="suave" tam={12}>Para avisarte antes de que se venza (Ajustes › Notificaciones).</Texto>
          </>
        )}
        <Etiqueta>Color</Etiqueta>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {COLORES_CTA.map((c) => (
            <Pressable key={c} onPress={() => { Haptics.selectionAsync(); pon({ color: c }); }} accessibilityLabel={`Color ${c}`}
              style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: c, borderWidth: c === f.color ? 3 : 0, borderColor: t.texto }} />
          ))}
        </View>
        {v.conSaldo && (
          <>
            <Etiqueta>¿Cuánto tiene ahora?</Etiqueta>
            <CampoPesos centavos valor={f.saldo} onCambio={(saldo) => pon({ saldo })} placeholder="0" estilo={{ ...campo(t), flex: undefined, paddingVertical: 12 }} />
          </>
        )}
      </Tarjeta>

      {v.conBilletes && (
        <Tarjeta estilo={{ gap: 2 }}>
          <Etiqueta>¿Qué billetes tiene ahora?</Etiqueta>
          {DEN.slice().reverse().map((den) => <FilaConteo key={den} f={{ d: den, n: f.bill[den] || 0, max: null, lado: 'entra' }} etq="" onTocar={(n) => pon({ bill: tocar(f.bill, den, n) })} />)}
          <Total texto="Suman" valor={sumaB(f.bill)} />
        </Tarjeta>
      )}

      {v.conIntereses && (
        <Tarjeta estilo={{ gap: 4 }}>
          <Etiqueta>Intereses</Etiqueta>
          <Fichas>
            <Ficha texto="No genera" on={!f.int.on} onPress={() => ponInt({ on: false })} />
            <Ficha texto="📈 Genera intereses" on={f.int.on} onPress={() => ponInt({ on: true })} />
          </Fichas>
          {f.int.on && (
            <>
              <Etiqueta>Tasa (%)</Etiqueta>
              <TextInput value={f.int.tasa} onChangeText={(tasa) => ponInt({ tasa: tasa.replace('.', ',') })} keyboardType="decimal-pad" placeholder="ej. 9,5" placeholderTextColor={t.tenue}
                inputAccessoryViewID={BARRA_LISTO} selectionColor={t.a1} cursorColor={t.a1} style={{ ...campo(t), flex: undefined, paddingVertical: 12, width: 140 }} />
              <Etiqueta>Desde</Etiqueta>
              <FechaOpcional valor={f.int.desde} onCambio={(desde) => ponInt({ desde })} vacio="Hoy" />
              <Etiqueta>La tasa es…</Etiqueta>
              <Fichas>
                {([['dia', 'Diaria'], ['mes', 'Mensual'], ['anio', 'E.A. (anual)']] as [Periodo, string][]).map(([p, txt]) => <Ficha key={p} texto={txt} on={f.int.per === p} onPress={() => ponInt({ per: p })} />)}
              </Fichas>
              <Etiqueta>El banco la paga…</Etiqueta>
              <Fichas>
                <Ficha texto="Cada día" on={f.int.liq === 'diaria'} onPress={() => ponInt({ liq: 'diaria' })} />
                <Ficha texto="Al final del mes" on={f.int.liq === 'mensual'} onPress={() => ponInt({ liq: 'mensual' })} />
              </Fichas>
              <Texto tono="suave" tam={12}>{textoIntereses(d, { ...f, int: { ...f.int, tasa: f.int.tasa.replace(',', '.') } })}</Texto>
            </>
          )}
        </Tarjeta>
      )}

      {v.conMonedas && (
        <Tarjeta estilo={{ gap: 2 }}>
          <Etiqueta>Monedas</Etiqueta>
          <Fichas>
            <Ficha texto="No guarda monedas" on={!f.mon.on} onPress={() => pon({ mon: { ...f.mon, on: false } })} />
            <Ficha texto="🪙 Guarda monedas" on={f.mon.on} onPress={() => pon({ mon: { ...f.mon, on: true } })} />
          </Fichas>
          {f.mon.on && (
            <>
              <Texto tono="suave" tam={12} estilo={{ marginTop: 6 }}>¿Qué monedas tiene ahora? Entran al saldo de la cuenta.</Texto>
              {MON.slice().reverse().map((den) => <FilaConteo key={den} f={{ d: den, n: f.mon.cnt[den] || 0, max: null, lado: 'mentra', moneda: true }} etq="moneda"
                onTocar={(n) => pon({ mon: { ...f.mon, cnt: tocar(f.mon.cnt, den, n) } })} />)}
              <Total texto="Suman" valor={sumaB(f.mon.cnt)} />
            </>
          )}
        </Tarjeta>
      )}

      {k && (
        <Pressable onLongPress={() => { Clipboard.setStringAsync(k.id); Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); }}>
          <Texto tono="suave" tam={12}>Código para el atajo del iPhone: <Text style={{ color: t.texto, fontWeight: '700' }}>{k.id}</Text> (déjalo presionado para copiarlo)</Texto>
        </Pressable>
      )}
      {msg && <Mensaje tono="mal" texto={msg} />}
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Boton tipo="tonal" texto="Cancelar" estilo={{ flex: 1 }} onPress={() => router.back()} />
        <Boton texto="Guardar" estilo={{ flex: 1.4 }} ocupado={ocupado === 'guardar'} onPress={guardar} />
      </View>
      {k && <Boton tipo="peligro" texto="🗑 Mandar a la papelera" ocupado={ocupado === 'borrar'} onPress={papelera} />}
      {IOS ? null : <View style={{ height: 8 }} />}
    </Pagina>
  );
}

function Total({ texto, valor }: { texto: string; valor: number }) {
  const { tema: t } = useApp();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 6, backgroundColor: t.relleno, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10 }}>
      <Text style={{ flex: 1, color: t.suave, fontSize: 14 }}>{texto}</Text>
      <Text style={{ color: t.texto, fontSize: 17, fontWeight: '800' }}>{money(valor)}</Text>
    </View>
  );
}
