import type { ExpoConfig } from 'expo/config';

/**
 * COLBily Mobile: configuración de la app.
 *
 * Hay dos variantes que pueden vivir juntas en el mismo teléfono:
 *   - "COLBily"      (release): la que usas a diario, funciona sin el computador.
 *   - "COLBily Dev"  (development): se conecta a Metro en tu PC para ver cambios al instante.
 *
 * La variante se escoge con la variable APP_VARIANT=development (los workflows de GitHub la ponen solos).
 * Las carpetas android/ e ios/ NO se guardan en el repo: Expo las genera a partir de este archivo
 * (`npx expo prebuild`). Todo lo nativo se configura aquí o en plugins/.
 */
const DEV = process.env.APP_VARIANT === 'development';

// La versión que ve la gente. Súbela en cada release (también en GitHub Releases).
const VERSION = '1.0.0';
// Número interno de compilación: Android exige que suba en cada actualización.
const BUILD = 5;

const config: ExpoConfig = {
  name: DEV ? 'COLBily Dev' : 'COLBily',
  slug: 'colbily',
  version: VERSION,
  orientation: 'portrait',
  icon: './assets/images/icon.png',
  scheme: DEV ? 'colbily-dev' : 'colbily',
  userInterfaceStyle: 'dark',
  backgroundColor: '#0A211D',
  ios: {
    bundleIdentifier: DEV ? 'com.juanmasss.colbily.dev' : 'com.juanmasss.colbily',
    buildNumber: String(BUILD),
    supportsTablet: false,
    infoPlist: {
      ITSAppUsesNonExemptEncryption: false,
    },
  },
  android: {
    package: DEV ? 'com.juanmasss.colbily.dev' : 'com.juanmasss.colbily',
    versionCode: BUILD,
    adaptiveIcon: {
      backgroundColor: '#0A211D',
      foregroundImage: './assets/images/android-icon-foreground.png',
      monochromeImage: './assets/images/android-icon-monochrome.png',
    },
    predictiveBackGestureEnabled: true,
  },
  plugins: [
    'expo-router',
    [
      'expo-splash-screen',
      {
        backgroundColor: '#0A211D',
        image: './assets/images/splash-icon.png',
        imageWidth: 120,
      },
    ],
    [
      'expo-local-authentication',
      { faceIDPermission: 'COLBily usa Face ID para proteger tus finanzas.' },
    ],
    // Guardado cifrado; excluye sus llaves de las copias de seguridad de Android (si se restauran, no se pueden descifrar).
    ['expo-secure-store', { configureAndroidBackup: true }],
    // COLBily Business: escoger el logo de las fotos (sin cámara ni micrófono).
    ['expo-image-picker', { photosPermission: 'COLBily usa tus fotos solo para que escojas el logo de tu app.', cameraPermission: false, microphonePermission: false }],
    // Notificaciones LOCALES (las programa la app). Sin push remoto: la cuenta Apple gratis no lo permite.
    // (va ANTES de expo-notifications: los cambios nativos se aplican en orden inverso)
    './plugins/with-sin-push',
    ['expo-notifications', { color: '#29C795' }],
    './plugins/with-android-signing',
  ],
  experiments: {
    typedRoutes: true,
    reactCompiler: true,
  },
  extra: {
    variante: DEV ? 'development' : 'release',
  },
};

export default config;
