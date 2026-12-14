# COLBily Mobile

La app de COLBily para **iPhone y Android**, hecha con **React Native + Expo** (TypeScript).
No es una WebView: es una app nativa que se conecta al **mismo Supabase** que la web,
así que lo que anotas en un lado aparece en los otros.

> Estado: **fase 1**. Es una app mínima para comprobar que todo el camino funciona
> (compilar → instalar → ver cambios en vivo → versión que funciona sola). La migración de
> COLBily completa viene después.

## Cómo está armado

```
mobile/
├── app.config.ts         ← nombre, íconos, permisos, identificadores (lo nativo se configura AQUÍ)
├── plugins/              ← pequeños cambios al proyecto nativo (ej. firma de Android)
├── src/
│   ├── app/              ← pantallas (Expo Router): (tabs)/ = Cartera, Anotar, Movimientos, Más
│   ├── core/             ← lógica igual a la web (pesos, paletas, fechas, cuotas, cuentas…)
│   ├── data/             ← lo que se lee y se guarda en tu Supabase (mismas consultas que la web)
│   ├── estado/           ← sesión con 2 pasos, datos y paleta de toda la app
│   ├── lib/              ← conexión a Supabase y sesión cifrada
│   └── ui/               ← piezas de interfaz nativas (Liquid Glass en iPhone, Material en Android)
├── tests/                ← pruebas (comparan la lógica con la de index.html)
│   └── integracion/      ← la app contra una base COLBily local (npx jest -c jest.integracion.config.js)
└── scripts/windows/      ← scripts de doble clic para tu PC
```

**No hay carpetas `android/` ni `ios/` en el repo.** Expo las genera cada vez
(`npx expo prebuild`) a partir de `app.config.ts`. Así no se ensucian ni se desincronizan.

## Dos apps en el teléfono

| | COLBily **Dev** | COLBily |
|---|---|---|
| Para qué | Programar: ves los cambios al guardar (Fast Refresh) | Usarla a diario |
| Necesita el PC | Sí (Metro corriendo, misma red Wi-Fi) | No |
| Identificador | `com.juanmasss.colbily.dev` | `com.juanmasss.colbily` |

Si solo cambias **JavaScript/TypeScript**, no hay que compilar nada: COLBily Dev lo recibe de Metro.
Si agregas un **módulo nativo**, cambias permisos o `app.config.ts`, hay que compilar de nuevo
(GitHub Actions lo hace solo al subir los cambios).

## Comandos (en la carpeta `mobile/`)

```bash
npm install            # instalar dependencias
npm run dev            # Metro para COLBily Dev (abre la app Dev en el teléfono y conecta)
npm run android        # compilar e instalar COLBily Dev en el Android conectado por USB
npm run typecheck      # revisar tipos
npm run lint           # revisar estilo
npm test               # pruebas
```

## Compilaciones en GitHub Actions

| Workflow | Qué hace | Cuándo corre |
|---|---|---|
| **Móvil · Revisión** | TypeScript, lint y pruebas | Al cambiar `mobile/` o `index.html` |
| **Móvil · Android** | APK Dev y APK release | Al cambiar `mobile/`, o a mano |
| **Móvil · iPhone** | IPA Dev y IPA release **sin firma** | Al cambiar `mobile/`, o a mano |
| **Móvil · Publicar versión** | Borrador de GitHub Release con APK + IPA | Solo a mano (escribiendo PUBLICAR) |

Cambiar solo la web **no** dispara ninguna compilación móvil.
Los archivos quedan en la pestaña **Actions › (la ejecución) › Artifacts** por 30 días.

## iPhone sin Mac y sin pagar Apple Developer

1. GitHub compila en un Mac para iPhone físico (`-sdk iphoneos`), **sin firma** (`CODE_SIGNING_ALLOWED=NO`).
2. Empaqueta `Payload/COLBily.app` en un `.ipa` (revisa que no sea de simulador).
3. Descargas el `.ipa` y lo abres con **SideStore** en el iPhone: SideStore lo firma con tu cuenta Apple gratis.

**Límites de la cuenta Apple gratis** (son de Apple, no de COLBily):
- Las apps duran **7 días**; SideStore las renueva desde el iPhone.
- Máximo **3 apps** activas (SideStore cuenta como una).
- Máximo **10 identificadores de app** por semana.
- No hay notificaciones push remotas, Apple Wallet, iCloud ni "Iniciar sesión con Apple".
  Las notificaciones de COLBily en iPhone serán **locales** (las programa la app).

**Actualizar sin perder datos:** instala el `.ipa` nuevo encima, desde SideStore, con la misma cuenta Apple.
No borres la app antes.

## Firma de Android

Las versiones **release** se firman con una llave tuya (keystore). **Si se pierde, no se puede
actualizar la app sin desinstalarla** (y se pierden sus datos). Por eso:

- La llave vive **fuera del repo** (`C:\Users\<tú>\COLBily-firma\`) y debes guardar una copia aparte.
- GitHub la recibe por **Secrets** del repo: `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`,
  `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`.
- Si faltan, el APK release no se compila (a propósito) y solo sale el Dev.

## Seguridad

- Nunca van en el repo ni en las apps: `service_role`, contraseñas, llaves de firma, archivos de emparejamiento.
- La sesión de Supabase se guardará cifrada (Keychain en iPhone, Keystore en Android).
- MFA, AAL2 y RLS funcionan igual que en la web: es la misma base de datos.
