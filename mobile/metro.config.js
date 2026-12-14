// Metro (el empaquetador de JavaScript) también mira la carpeta del repo, para que la app
// use EXACTAMENTE los mismos archivos de la web (ej. ../excel.js) sin copiarlos.
const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
const repo = path.resolve(__dirname, '..');
config.watchFolders = [...(config.watchFolders || []), repo];
// Solo se buscan librerías en mobile/node_modules (la web no tiene node_modules)
config.resolver.nodeModulesPaths = [path.resolve(__dirname, 'node_modules')];
// No mirar carpetas pesadas o generadas del repo
config.resolver.blockList = [
  /[\\/]cloudflare[\\/].*/,
  /[\\/]\.git[\\/].*/,
  /[\\/]mobile[\\/](android|ios)[\\/].*/,
];
module.exports = config;
