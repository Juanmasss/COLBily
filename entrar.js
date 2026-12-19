/* COLBily · Si ya usas COLBily web en este navegador (o la abriste desde la pantalla de inicio,
   una notificación o un correo de tu Supabase), entras directo a la app: colbily.com/app.
   Para ver esta página de todas formas: colbily.com/?inicio */
(function () {
  try {
    var q = location.search, h = location.hash;
    if (/[?&]inicio\b/.test(q)) return;
    var instalada = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
    var deLaApp = /[?&](aviso|code|token_hash|type|error_description)=/.test(q) || /(access_token|refresh_token|error_description|type)=/.test(h);
    var conectada = !!localStorage.getItem('colbily.conexion');
    if (instalada || deLaApp || conectada) location.replace('app' + q + h);
  } catch (e) { /* sin acceso a localStorage: se queda en la página */ }
})();
