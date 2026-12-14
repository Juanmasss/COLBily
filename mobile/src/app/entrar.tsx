import { useState } from 'react';
import { Image, Text, TextInput, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { useApp } from '@/estado/app';
import { BARRA_LISTO, Boton, Encabezado, Etiqueta, IOS, Mensaje, Pagina, Tarjeta, Texto, hexA } from '@/ui/base';

/**
 * Entrar a COLBily, igual que en la web: tu Supabase (dirección + llave pública),
 * tu correo y contraseña, y el código de 2 pasos. Sin el código, tu base no muestra nada.
 */
export default function Entrar() {
  const { fase, conexion, ponerConexion, olvidarConexion, entrar, verificar, salir, tema: t } = useApp();
  const [url, setUrl] = useState('');
  const [key, setKey] = useState('');
  const [correo, setCorreo] = useState('');
  const [clave, setClave] = useState('');
  const [codigo, setCodigo] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const hacer = async (f: () => Promise<string | null>) => {
    setOcupado(true); setMsg(null);
    try {
      const e = await f();
      if (e) { setMsg(e); Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error); }
      else Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (e) {
      setMsg(String((e as Error).message ?? e));
    } finally { setOcupado(false); }
  };

  const campo = {
    style: {
      backgroundColor: t.relleno2, color: t.texto, fontSize: 17, borderRadius: IOS ? 14 : 12, paddingHorizontal: 14, paddingVertical: 14,
      borderWidth: IOS ? 0 : 1, borderColor: t.borde,
    },
    placeholderTextColor: t.tenue, autoCapitalize: 'none' as const, autoCorrect: false,
    selectionColor: t.a1, cursorColor: t.a1,
  };

  return (
    <Pagina estilo={{ paddingTop: 32, gap: 16 }}>
        <View style={{ alignItems: 'center', gap: 10, marginBottom: 8 }}>
          <View style={{ shadowColor: t.a1, shadowOpacity: 0.45, shadowRadius: 30, shadowOffset: { width: 0, height: 8 } }}>
            <Image source={require('@/assets/images/logo.png')} style={{ width: 88, height: 88, borderRadius: 22 }} />
          </View>
          <Text style={{ color: t.texto, fontSize: 34, fontWeight: '800' }}>COLBily</Text>
          <Texto tono="suave" estilo={{ textAlign: 'center' }}>
            {fase === 'conexion' ? 'Conecta tu Supabase, el mismo de la web.' : fase === 'codigo' ? 'Último paso: tu código de 2 pasos.' : 'Entra con tu cuenta.'}
          </Texto>
        </View>

        {fase === 'conexion' && (
          <Tarjeta estilo={{ gap: 6 }}>
            <Encabezado titulo="Tu Supabase" sub="Supabase › Project Settings › API. Solo la llave PÚBLICA." />
            <Etiqueta>Dirección (Project URL)</Etiqueta>
            <TextInput {...campo} value={url} onChangeText={setUrl} placeholder="https://xxxx.supabase.co" keyboardType="url" />
            <Boton tipo="texto" texto="Pegar dirección" onPress={async () => setUrl((await Clipboard.getStringAsync()).trim())} />
            <Etiqueta>Llave pública (anon / publishable)</Etiqueta>
            <TextInput {...campo} value={key} onChangeText={setKey} placeholder="sb_publishable_…" />
            <Boton tipo="texto" texto="Pegar llave" onPress={async () => setKey((await Clipboard.getStringAsync()).trim())} />
            <Boton texto="Conectar" ocupado={ocupado} desactivado={!url || !key} onPress={() => hacer(() => ponerConexion(url, key))} />
          </Tarjeta>
        )}

        {fase === 'entrar' && (
          <Tarjeta estilo={{ gap: 6 }}>
            <Etiqueta>Correo</Etiqueta>
            <TextInput {...campo} value={correo} onChangeText={setCorreo} keyboardType="email-address" textContentType="username" autoComplete="email" />
            <Etiqueta>Contraseña</Etiqueta>
            <TextInput {...campo} value={clave} onChangeText={setClave} secureTextEntry textContentType="password" autoComplete="password"
              onSubmitEditing={() => correo && clave && hacer(() => entrar(correo, clave))} />
            <View style={{ height: 8 }} />
            <Boton texto="Entrar" ocupado={ocupado} desactivado={!correo || !clave} onPress={() => hacer(async () => {
              const e = await entrar(correo, clave);
              if (!e) setClave('');
              return e;
            })} />
            <Texto tono="tenue" tam={13} estilo={{ textAlign: 'center', marginTop: 6 }}>Conectado a {conexion?.url.replace('https://', '')}</Texto>
            <Boton tipo="texto" texto="Usar otro Supabase" onPress={() => hacer(async () => { await olvidarConexion(); return null; })} />
          </Tarjeta>
        )}

        {fase === 'codigo' && (
          <Tarjeta estilo={{ gap: 6 }}>
            <Etiqueta>Código de tu app de autenticación</Etiqueta>
            <TextInput {...campo} style={[campo.style, { fontSize: 28, letterSpacing: 10, textAlign: 'center', fontVariant: ['tabular-nums'] }]}
              value={codigo} onChangeText={(v) => {
                const c = v.replace(/\D/g, '').slice(0, 6);
                setCodigo(c);
                if (c.length === 6) hacer(() => verificar(c));
              }}
              keyboardType="number-pad" inputAccessoryViewID={BARRA_LISTO} maxLength={6} textContentType="oneTimeCode" autoComplete="one-time-code" autoFocus placeholder="000000" />
            <View style={{ height: 8 }} />
            <Boton texto="Verificar" ocupado={ocupado} desactivado={codigo.length !== 6} onPress={() => hacer(() => verificar(codigo))} />
            <Boton tipo="texto" texto="Salir" onPress={() => hacer(async () => { await salir(); return null; })} />
          </Tarjeta>
        )}

        {msg && <Mensaje tono="mal" texto={msg} />}
        <Texto tono="tenue" tam={12} estilo={{ textAlign: 'center', backgroundColor: hexA(t.fondo, 0) }}>
          Tu sesión se guarda cifrada en este teléfono. COLBily nunca guarda tu contraseña.
        </Texto>
    </Pagina>
  );
}
