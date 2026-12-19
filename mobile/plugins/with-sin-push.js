/**
 * Quita el permiso de notificaciones PUSH remotas de Apple (aps-environment).
 * COLBily en iPhone usa notificaciones LOCALES (las programa la app), que no lo necesitan,
 * y la cuenta Apple gratis (SideStore) no puede firmar ese permiso.
 * Si algún día hay cuenta de pago, se quita este plugin y listo.
 */
const { withEntitlementsPlist } = require('expo/config-plugins');

module.exports = function withSinPush(config) {
  return withEntitlementsPlist(config, (c) => {
    delete c.modResults['aps-environment'];
    return c;
  });
};
