# COLBily Mobile — Plan y decisiones

## Fase 1 (comprobada el 13 dic 2026)
- [x] Android: compilar en el PC y en GitHub, instalar en el Redmi, Fast Refresh, release firmada.
- [x] iPhone: IPA sin firma en GitHub (Xcode 27) → SideStore (cuenta gratis) → iPhone 17 Pro.
- [x] Face ID / huella y vibración nativas.
- [x] Actualizar encima conserva los datos (iPhone y Android).
- [x] Renovar la firma de 7 días ("Refresh All" en SideStore).
- [x] Fase 1.5 (v0.2.0): Supabase con 2 pasos (AAL2), notificación local, Excel, gráfica (iPhone y Android).

## Decisiones de diseño (de Juanma)
- **Igual a la web en lo que hace y muestra** (mismas pantallas, textos, cálculos y datos).
- **Se migran las PALETAS** de Ajustes (las 21 de `PALETAS` en index.html), no los estilos.
- **Los ESTILOS de la web no se migran** (Gradient Classic, Bento, Aurora, Neo-brutalism…).
  En su lugar, cada plataforma usa su aspecto nativo con los colores de la paleta:
  - **iPhone:** Liquid Glass nativo (expo-glass-effect, pie/tabs nativos de iOS, SF Symbols, hojas).
  - **Android:** aspecto nativo de Android (Material: barra de navegación, botones, gesto de atrás).
- La paleta se guarda en la misma base (`config.tema`): la web y las apps comparten la elección.
- COLBily Business: sin código de activación en la app; lee nombre y logo de la base.

## Orden de migración
Estado: 1 y 2 hechos (14 dic 2026), sin compilar nada nuevo (todo llega por Metro a COLBily Dev 0.2.0).
Anotar completo: efectivo con billetes y monedas (hoja nativa con el motor de la web, `src/core/billetes.ts`, comparado con la web en 120 casos al azar), dividir en varias categorías (`guardar_partes`, y si falla no queda nada a medias) y pagar con varias carteras (`pago_grupo`, los billetes de cada parte en efectivo una tras otra). Probado contra una base local.

1. Base: lógica compartida (fechas, cálculos, saldos) con pruebas contra index.html; conexión
   Supabase (+2 pasos); paletas.
2. Cartera y Anotar.
3. Movimientos (incluye divididos y pagos con varias carteras). ✅ Este mes, buscador (los mismos filtros de la web), detalle (cuotas, billetes, carteras, cobro, préstamo), eliminar y editar (vuelve a preguntar los billetes con la billetera sin ese movimiento; si las partes fallan, todo vuelve a como estaba). Probado contra la web y una base local.
4. Cuentas, bolsillos, tarjetas, billetes y monedas. ✅ Cuentas y tarjetas (crear con saldo, billetes, intereses, monedas y día de pago; ordenar; papelera), la billetera de cada cuenta (bolsillos, pasar plata, billetes), Cuadrar saldos y contar monedas en Ajustes. Probado contra una base local.
5. Cobros, préstamos y abonos. ✅ Cobros (listas, grupos, personas con servicios y día, marcar pagado uno o varios meses en un solo movimiento, con billetes si es efectivo; quitar el pago borra su movimiento; marcar solo; dar de baja; papelera de listas) y Préstamos (prestar desde banco, efectivo, tarjeta a cuotas o sin mover plata; abono, pagó todo, regalar lo que falta; quitar un pago o borrar el préstamo NO borra movimientos; personas). Comparado con la web y probado contra una base local.
6. Datos y gráficas, Excel, notificaciones locales. ✅ Datos (el mes o el año: cifras, círculo del gasto, categorías, día a día, cómo se movió la plata, con qué pagas, ingresos, día de la semana, gastos más grandes; tocar una categoría o una cuenta busca esos movimientos) y "En el tiempo" (balance, entró vs. salió, neto, cuentas, categorías y la tabla por mes), con gráficas nativas (react-native-svg). Excel en Ajustes (el mismo excel.js y el mismo filtro del buscador; se desbloquea con 30 movimientos y 14 días; se entrega con la hoja de compartir y no queda copia). Avisos: recordatorios y avisos de la app como notificaciones LOCALES (el teléfono las programa con los mismos textos de la base y las reprograma al cambiar los datos); Listo también queda en la base para que la web no lo repita. Comparado con la web y probado contra una base local.
7. Tutoriales, ayuda, Business. ✅ Categorías (crear, editar con todos los emojis, subir y bajar, papelera y recuperar; renombrar cambia el nombre en sus movimientos, la papelera no los toca). Cómo funciona la app (los mismos artículos de la web, copiados con scripts/ayuda-desde-web.js, con buscador). Primer uso y recorrido (bienvenida, tu nombre, personal o Business, colores y los 15 pasos de la web, que avanzan solos); "Ver el tutorial otra vez" en Ajustes lo muestra sin guardar nada. COLBily Business en Ajustes (código, nombre y logo; el logo desde las fotos usa expo-image-picker y expo-image-manipulator, que llegan con la build 1.0.0).
8. Versión 1.0.0: subir la versión, compilar en GitHub (trae expo-image-picker y expo-image-manipulator para el logo), probar la actualización encima en los dos teléfonos, README con cómo instalar (Android, y iPhone con Sideloadly o SideStore) y el borrador del release en GitHub (se publica solo cuando Juanma escriba PUBLICAR). Se quitó "Pruebas de la fase 1" de Más.
9. La página de COLBily (como la de Discord): presentación con animaciones (el logo cambiando de paletas y estilos, alguien contando plata, capturas de la app), botón para instalar (Android: el APK del release; iPhone: los pasos con Sideloadly y el IPA) y botón para entrar a COLBily web. Se confirma con Juanma antes de armarla y antes de publicarla.
10. Después: extras nativos (widgets, Atajos de Siri…).

## Reglas que no cambian
- La web no se toca. Todo en la rama `feature/colbily-mobile` hasta que Juanma diga.
- Borrar personas, préstamos, cobros o avisos nunca cambia movimientos.
- Solo pesos colombianos.
- Nada secreto en el repo ni en las apps.
