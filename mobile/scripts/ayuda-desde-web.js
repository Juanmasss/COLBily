/* global __dirname */
/* COLBily Mobile: copia los artículos de Ayuda de la web (index.html) a src/core/ayuda-datos.ts.
   Así la app explica lo mismo que la web. Correr con: node scripts/ayuda-desde-web.js */
const fs = require('fs');
const path = require('path');

function ayudaDeLaWeb(html) {
  const i = html.indexOf('const AYUDA=['), j = html.indexOf('const TEMAS_AY=');
  if (i < 0 || j < 0) throw new Error('No encontré AYUDA en index.html');
  const uiB = (t) => `<span class="ui-b">${t}</span>`, uiG = (t) => `<span class="ui-g">${t}</span>`, uiC = (t, on) => `<span class="ui-c${on ? ' on' : ''}">${t}</span>`;
  const src = html.slice(i + 12, j).trim().replace(/;\s*$/, '');
  return new Function('uiB', 'uiG', 'uiC', `return ${src}`)(uiB, uiG, uiC).map((a) => ({ tema: a.tema, ico: a.ico, t: a.t, k: a.k, h: a.h.replace(/\s*\n\s*/g, ' ').trim() }));
}
module.exports = { ayudaDeLaWeb };

if (require.main === module) {
  const html = fs.readFileSync(path.join(__dirname, '..', '..', 'index.html'), 'utf8');
  const A = ayudaDeLaWeb(html);
  const out = `/* Generado por scripts/ayuda-desde-web.js desde index.html (la web). No editar a mano. */\n`
    + `export type Articulo = { tema: string; ico: string; t: string; k: string; h: string };\n`
    + `export const AYUDA_WEB: Articulo[] = ${JSON.stringify(A, null, 1)};\n`;
  fs.writeFileSync(path.join(__dirname, '..', 'src', 'core', 'ayuda-datos.ts'), out);
  console.log(`${A.length} artículos`);
}
