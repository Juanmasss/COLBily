/**
 * Firma de Android para las versiones release.
 *
 * Lee la llave (keystore) desde variables de entorno, nunca desde el repo:
 *   COLBILY_KEYSTORE           ruta al archivo .keystore (fuera del repo)
 *   COLBILY_KEYSTORE_PASSWORD  contraseña del keystore
 *   COLBILY_KEY_ALIAS          alias de la llave
 *   COLBILY_KEY_PASSWORD       contraseña de la llave
 *
 * Si faltan, la compilación release FALLA a propósito: firmar con otra llave haría que el
 * teléfono rechace la actualización (y habría que desinstalar, perdiendo los datos).
 * Las compilaciones debug (COLBily Dev) usan la llave de depuración normal.
 */
const { withAppBuildGradle } = require('expo/config-plugins');

const MARCA = '// colbily-firma';

function conFirma(gradle) {
  if (gradle.includes(MARCA)) return gradle;
  const bloque = `
    ${MARCA}
        release {
            def ks = System.getenv('COLBILY_KEYSTORE')
            if (ks) {
                storeFile file(ks)
                storePassword System.getenv('COLBILY_KEYSTORE_PASSWORD')
                keyAlias System.getenv('COLBILY_KEY_ALIAS')
                keyPassword System.getenv('COLBILY_KEY_PASSWORD')
            }
        }`;
  // 1) agregar la configuración "release" dentro de signingConfigs { ... }
  gradle = gradle.replace(/signingConfigs\s*\{/, (m) => `${m}${bloque}`);
  // 2) que el buildType release use esa firma (en la plantilla usa la de debug)
  gradle = gradle.replace(
    /(buildTypes\s*\{[\s\S]*?release\s*\{[\s\S]*?)signingConfig\s+signingConfigs\.debug/,
    '$1signingConfig signingConfigs.release'
  );
  // 3) si piden release sin llave, detener la compilación con un mensaje claro
  gradle += `
${MARCA}
gradle.taskGraph.whenReady { graph ->
    def pideRelease = graph.allTasks.any { it.name.toLowerCase().contains('release') && (it.name.startsWith('assemble') || it.name.startsWith('bundle') || it.name.startsWith('package')) }
    if (pideRelease && !System.getenv('COLBILY_KEYSTORE')) {
        throw new GradleException('COLBily: falta la llave de firma (COLBILY_KEYSTORE). Mira mobile/README.md, seccion Firma de Android.')
    }
}
`;
  return gradle;
}

module.exports = function withAndroidSigning(config) {
  return withAppBuildGradle(config, (c) => {
    c.modResults.contents = conFirma(c.modResults.contents);
    return c;
  });
};
