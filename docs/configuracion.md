# COLBily · cómo está armado el código y cómo se configura

Esta guía es para quien va a cambiar o publicar COLBily. Para instalarla y usarla basta el
[README](../README.md).

- [1. Cómo está armado](#1-cómo-está-armado)
- [2. Lo que se configura en app.html](#2-lo-que-se-configura-en-apphtml)
- [3. Después de cada cambio: empacar.py](#3-después-de-cada-cambio-empacarpy)
- [4. La seguridad de la página (CSP, SRI, encabezados)](#4-la-seguridad-de-la-página-csp-sri-encabezados)
- [5. La base de datos](#5-la-base-de-datos)
- [6. El inicio de sesión](#6-el-inicio-de-sesión)
- [7. Los movimientos divididos](#7-los-movimientos-divididos)
- [8. Publicar en otro servidor](#publicar-en-otro-servidor)
- [9. Supabase en tu propio servidor](#supabase-en-tu-propio-servidor)
- [10. Actualizar las librerías](#10-actualizar-las-librerías)
- [11. Probar que todo está seguro](#11-probar-que-todo-está-seguro)

---

## 1. Cómo está armado

COLBily es **una página estática**. No hay servidor de COLBily: el navegador baja la página y
habla directo con el Supabase de cada persona.

```
navegador ──(llave pública + sesión de la cuenta)──▶ Supabase de la persona
   │                                                   ├── Auth: correo, contraseña, código de 2 pasos
   │                                                   └── Base: tablas con RLS "solo el dueño con 2 pasos"
   └── la página (app.html + excel.js + vendor/) sale de colbily.com/app, Cloudflare o tu servidor
```

| Archivo | Qué es |
|---|---|
| `app.html` | Toda la app: estilos (`<style>`), la pantalla y la lógica (dos `<script>` escritos en el archivo). Se abre en `/app`. |
| `index.html` | La página de inicio (descargas y "Entrar a COLBily web"), con su código en `inicio.js` y `entrar.js`. No tiene scripts escritos adentro. |
| `excel.js` | Arma el `.xlsx` (tablas, fórmulas y gráficas nativas) sin librerías. Se baja solo cuando se pide un Excel. |
| `vendor/supabase-X.js` | El cliente de Supabase (supabase-js), con su versión en el nombre. |
| `vendor/chart-X.umd.min.js` | Chart.js para las gráficas de *Datos*. Se baja solo al abrir *Datos*. |
| `emojis.json` | Los emojis con nombres en español (para escoger íconos). |
| `sql/fuente/*.sql` | Las piezas de la base. `herramientas/armar_sql.py` las junta en los tres SQL de `sql/`. |
| `herramientas/empacar.py` | Sella la página (CSP y SRI) y arma lo que se publica en `cloudflare/`. |

Dentro de `app.html` el código está por bloques, cada uno con un título así:
`/* ================= NOMBRE ================= */`. Los más importantes:

| Bloque | Qué hace |
|---|---|
| *la conexión con la base de este aparato* | `CONX`, `ALMACEN` y `sb`: lee la URL y la llave pública guardadas, rechaza llaves secretas y crea el cliente de Supabase con la sesión en `localStorage` o `sessionStorage` (*Recordar este aparato*). |
| `PRIMER USO Y TUTORIAL` (`INI`) | La bienvenida, conectar la base, **crear la cuenta / entrar / código de 2 pasos**, la configuración y el recorrido guiado. |
| `INICIO DE SESIÓN` (dentro de `INI`) | `sesion()`, `pantallaCrear()`, `pantallaEntrar()`, `config2fa()`, `paso2fa()`, `FRENO` (intentos), `errAuth()` (mensajes). |
| `páginas` | `PAGS`, `RAIZ` (las cuatro del pie: `main`, `anotar`, `movs`, `mas`), `PIE_DE` (a qué pestaña pertenece cada página), `mostrar()` e `irA()`. Ver la sección 7. |
| `DIVIDIR UN MOVIMIENTO…` | `crearDivision()` (el editor de partes, se usa en Anotar y en Editar) y `partesDe()`. |
| `pagar con varias carteras` | `PGA` (el editor de Anotar), `billetesEnCadena()`, `guardarFilas()`, `agrupar()` (une las partes en la lista) y `partesPago()` (el detalle). |
| `PRÉSTAMOS` | `pTotal()`, `pSaldo()`, `deudores()`, `pintarPrestamos()`, `abrirPrestamo()` / `guardarPrestamo()`, `abrirPPago()` / `guardarPPago()`, `abrirPDet()`, `pintarTeDeben()` (Cartera). |
| `COLBily 5` | Días: `diaEn()`, `opcionesDia()`, `diaTxt()`. Cobros automáticos: `autoDe()`, `pintarAutoPersona()`, `autoSiToca()`. Notificaciones: `pushIniciar()`, `activarPush()`, `probarPush()`, `funcionAvisos()`, `pintarAvisos()`, `abrirAviso()`, `verAviso()`, `avisoDeURL()`, `pintarAvPend()` (Cartera). |
| `montos en pesos` | `pesoCampo()` (los `<input class="pesos">`, con `data-dec="1"` para centavos), `pesoTexto()`, `pesoLimpio()`, `pesoDec()` y `money()` con centavos. |
| `intereses` / `monedas` | `liquidarSiToca()`, `tasaDia()`, `guardaMon()`, `monDe()`, `pintarMonAjustes()`; en el modal de billetes, `BM.gm` y `MW()`. |
| `ARRANQUE` (al final) | Sin base: la bienvenida. Con base: primero `INI.sesion()`; cuando hay sesión de 2 pasos, `cargar()`. |

## 2. Lo que se configura en app.html

| Qué | Dónde | Para qué |
|---|---|---|
| `README_URL` | al principio del `<script>` principal | El enlace de *📖 Abrir la guía*. Cámbialo si el repositorio tiene otro dueño o nombre. |
| `BIZ_HUELLA` | bloque *COLBily: EDICIÓN* | La huella SHA-256 del código Business. Para cambiar el código: calcula la huella del código nuevo **en mayúsculas** y reemplázala. En Python: `python -c "import hashlib;print(hashlib.sha256('MI-CODIGO'.upper().encode()).hexdigest())"`. El código nunca se escribe en la app. |
| `EXCEL_MIN` | bloque del Excel | Cuándo se desbloquea el Excel: `{movs:30, dias:14}`. |
| `PALETAS`, `ESTILOS` | bloque de apariencia | Las 21 paletas de colores y los 21 estilos. |
| `MARCA` | bloque *EDICIÓN* | El nombre de la app en la edición personal (`COLBily`). |
| Los textos de ayuda | lista de artículos de *Cómo funciona la app* (`{tema:…, t:…, h:…}`) | Cada artículo: tema, título, palabras para buscar (`k`) y el HTML. |
| Contraseña mínima | `claveMala()` en *INICIO DE SESIÓN* | 10 caracteres, letras y números. Pon lo mismo en Supabase › *Authentication › Sign In / Providers › Email › Minimum password length*. |
| Freno de intentos | `FRENO` en *INICIO DE SESIÓN* | Desde el 4.º intento malo: 30 s, 1, 2, 4… hasta 15 min. |

> Después de cambiar cualquiera de estas cosas, corre `python herramientas/empacar.py`.

## 3. Después de cada cambio: empacar.py

```bash
python herramientas/empacar.py
```

1. **Sella `app.html`:** calcula la huella SRI de `vendor/supabase-*.js` (en su
   `<script integrity="…">`), las de Chart.js y `excel.js` (en `const SRI={…}`) y el
   `sha256` de cada `<script>` escrito en la página (en la `<meta>` de
   *Content-Security-Policy*).
2. **Revisa** que no quede ninguna llave secreta (`service_role` o `sb_secret_`) en lo que
   se va a publicar. Si encuentra una, se detiene sin empacar nada.
3. **Arma** `cloudflare/sitio/` (con `_headers`), `cloudflare/sitio.zip` y `cloudflare/worker.js`.

> ⚠️ Si editas `app.html` y **no** corres `empacar.py`, el navegador no corre el script
> que cambiaste: la consola dice *Refused to execute inline script because it violates
> the following Content Security Policy directive*. Es la CSP haciendo su trabajo.

## 4. La seguridad de la página (CSP, SRI, encabezados)

**Content-Security-Policy** (en la `<meta id="csp">` y repetida en los encabezados del servidor):

| Regla | Por qué |
|---|---|
| `script-src 'self' 'sha256-…'` | Solo corren los archivos de la misma página y los `<script>` con esa huella exacta. Un script inyectado (por ejemplo en una nota) no corre. No hay `unsafe-inline` ni `unsafe-eval`. |
| `connect-src 'self' https://*.supabase.co wss://*.supabase.co` | La página solo puede mandar datos a Supabase. Un script malicioso no podría mandar tu sesión a otro sitio. |
| `style-src 'self' 'unsafe-inline' https://fonts.googleapis.com`, `font-src … https://fonts.gstatic.com` | Los estilos (y las letras de Google Fonts de cada estilo de interfaz). |
| `img-src 'self' data: blob:` | El logo (se guarda como imagen en texto), el QR del código de 2 pasos y los billetes. |
| `object-src 'none'; base-uri 'none'; frame-src 'none'; form-action 'none'` | Nada de plugins, de cambiar la base de los enlaces, de marcos, ni de formularios que manden datos a otra parte. |
| `frame-ancestors 'none'` (solo en el encabezado) | Nadie puede meter COLBily en un marco para engañarte (*clickjacking*). |

**SRI:** `vendor/supabase-X.js` lleva `integrity="sha384-…"`; Chart.js y `excel.js` se
cargan con `s.integrity=SRI.chart` / `SRI.excel`. Si un archivo no coincide con su huella,
el navegador no lo corre.

**Encabezados del servidor** (`cloudflare/sitio/_headers` y dentro de `worker.js`):
`Content-Security-Policy`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`,
`Referrer-Policy: no-referrer`, `Permissions-Policy` (sin cámara, micrófono, ubicación ni
pagos), `Strict-Transport-Security`, `Cross-Origin-Opener-Policy` y
`Cross-Origin-Resource-Policy`. El Worker además solo acepta `GET` y `HEAD` y pasa todo
a `https`.

**Lo que escribe la gente:** todo texto que viene de la base se muestra con `esc()` (sin
HTML). Lo que viene de Supabase y se pone en una imagen (el QR) se revisa antes
(`data:image/…`). A la base solo se le habla con el cliente de Supabase (filtros y `rpc`
con parámetros): ningún SQL se arma con texto, y las funciones de la base no usan SQL
dinámico.

**Llaves:** la app solo guarda la URL y la llave **pública** (`colbily.conexion` en
`localStorage`). `llaveSecreta()` rechaza una `service_role` (JWT con otro rol) o una
`sb_secret_…`, al pegarla y también si apareciera guardada. La sesión de Supabase se guarda
como `colbily.sesion` (en `localStorage` o, sin *Recordar*, en `sessionStorage`).

## 5. La base de datos

Los tres SQL de `sql/` (`instalar.sql`, `actualizar.sql` y `migrar-a-colbily.sql`) se arman
con `python herramientas/armar_sql.py` a partir de:

| Pieza (`sql/fuente/`) | Qué tiene | Va en |
|---|---|---|
| `00_base_v1.sql` | Todas las tablas y funciones de la app (la base de Finanzas) y la parte *BASE EN BLANCO* de COLBily (categorías generales, marca, tutorial). | instalar |
| `05_marca.sql` | Solo las columnas de configuración que COLBily necesita, **sin borrar nada**. | migrar |
| `10_divididos.sql` | Tabla `movimiento_partes`, vista `v_lineas`, `guardar_partes()` y las funciones de categorías, Datos y buscador que cuentan por partes. | los tres |
| `16_prestamos.sql` | COLBily 4: `prestamo_personas`, `prestamos`, `prestamo_pagos` y `prestamos_estado()`. | los tres |
| `17_avisos.sql` | COLBily 5: días 1–31 (`colbily_dia_en()`), cobros automáticos (`personas.auto_*`, `cobro_auto_hechos`, `cobros_auto_ejecutar()`), `cuentas.dia_pago`, notificaciones (`avisos`, `aviso_envios`, `push_suscripciones`, `avisos_revisar()`, `avisos_tomar()`, `colbily_privado.push`, `colbily_privado.tic()` con `pg_cron`/`pg_net`). | los tres |
| `15_v3.sql` | COLBily 3: `movimientos.pago_grupo` (pago con varias carteras) y las versiones de `datos_periodo`, `buscar_movimientos`, `usos_categoria` y `gastos_por_categoria` que lo cuentan una vez; los intereses (`cuentas.interes_*`, `intereses_liq`, `liquidar_intereses()`); las monedas (`config.contar_monedas`, `cuentas.guarda_monedas`, `monedero_inicial`, `monederos()`, `guardar_monedas()`, `contar_monedas()`). | los tres |
| `20_seguridad.sql` | El dueño, el código de instalación, las reglas RLS, los permisos y las herramientas de recuperación. | los tres |
| `30_final.sql` | `colbily_info()` y la línea final que muestra el código de instalación. | los tres |

Todas las piezas (menos la base) se pueden correr varias veces sin dañar nada.

### Las piezas de seguridad

| Objeto | Qué es |
|---|---|
| `colbily_privado` (esquema) | No lo publica la API y `anon`/`authenticated` no tienen permiso. |
| `colbily_privado.dueno` | Una sola fila: el `user_id` dueño. Se borra sola si se borra esa cuenta en *Authentication › Users*. |
| `colbily_privado.instalacion` | La huella SHA-256 del código de instalación (null cuando ya se usó). |
| `public.colbily_es_dueno()` | `true` solo para el dueño con sesión `aal2`. La usan todas las reglas: `using ((select public.colbily_es_dueno()))`. |
| `public.colbily_estado()` | Lo único que puede llamar la llave pública: `{app, version, tiene_dueno, codigo_listo}`. |
| Triggers en `auth.users` | `colbily_antes_de_registrar` (rechaza si ya hay dueño o si el código no coincide, y quita el código de los datos de la cuenta), `colbily_al_registrar` (lo vuelve dueño y quema el código), `colbily_quitar_codigo`. |
| `colbily_privado.nuevo_codigo()` | Un código nuevo (si todavía no hay dueño). |
| `colbily_privado.cambiar_clave(correo, clave)` | Contraseña nueva + cierra todas las sesiones. |
| `colbily_privado.quitar_2fa(correo)` | Quita el código de 2 pasos + cierra todas las sesiones. |
| `colbily_privado.cerrar_sesiones(correo)` | Cierra todas las sesiones. |

Las herramientas `colbily_privado.*` solo se pueden correr en el **SQL Editor** de Supabase
(como `postgres`); la app no las ve.

### Si agregas una tabla o una función

- **Tabla nueva en `public`:** nace sin permisos para la llave pública, pero necesita su
  regla. Vuelve a correr `sql/actualizar.sql` (pone la regla del dueño en todas las
  tablas), o créala a mano:
  ```sql
  alter table public.mi_tabla enable row level security;
  create policy colbily_solo_dueno on public.mi_tabla for all to authenticated
    using ((select public.colbily_es_dueno())) with check ((select public.colbily_es_dueno()));
  ```
- **Función nueva:** escríbela `security invoker` (lo normal) con `set search_path = public`.
  Nunca `security definer` en `public`, salvo que sepas exactamente por qué.
- **Vista nueva:** `create view … with (security_invoker = true) as …`.

## 6. El inicio de sesión

```
sin sesión ──▶ colbily_estado() ──▶ ¿tiene dueño?
                                    ├─ no ─▶ Crear cuenta (correo, contraseña, código) ─▶ Activar 2 pasos ─▶ app
                                    └─ sí ─▶ Entrar (correo, contraseña) ─▶ ¿tiene 2 pasos?
                                                                            ├─ sí ─▶ Código de 6 números ─▶ app
                                                                            └─ no ─▶ Activar 2 pasos ─▶ app
con sesión ──▶ getUser() la confirma con Supabase ──▶ aal2: app · aal1: pide el código
```

- El registro manda el código en `options.data.codigo_instalacion`; la base lo revisa en el
  trigger y lo borra de la cuenta.
- El código de 2 pasos es **TOTP** (`supabase.auth.mfa`). Antes de inscribir uno nuevo se
  quitan los que quedaron sin verificar.
- Si la sesión se cierra (aquí, en otro aparato o se vence), `onAuthStateChange('SIGNED_OUT')`
  recarga la página y vuelve a pedir la cuenta.
- *Confirm email* prendido en Supabase: el registro no trae sesión; la app pide confirmar
  el correo y luego entrar.

## 7. Los movimientos divididos

- **Base:** `movimiento_partes (movimiento_id, orden, categoria, monto, nota)`. El movimiento
  guarda el **total** en `monto` y en `categoria` la de la **parte más grande**, así todo lo
  que no sabe de partes sigue funcionando.
- **`guardar_partes(p_movimiento, p_partes)`** borra y vuelve a escribir las partes:
  mínimo 2, máximo 20, categorías del mismo tipo, montos > 0 y que sumen el total. Con `[]`
  quita la división.
- **`v_lineas`**: una fila por parte (o el movimiento entero si no está dividido). La usan
  `datos_periodo`, `gastos_categoria_por_mes`, `gastos_por_categoria`, `categorias_uso` y
  `buscar_movimientos`. Si alguna vez las partes no sumaran el total, la diferencia queda en
  la categoría del movimiento, para que las sumas por categoría siempre den el total.
- **Triggers:** renombrar una categoría renombra las partes; si el movimiento cambia de tipo,
  sus partes se quitan. Borrar una categoría (papelera) no las toca.
- **App:** `crearDivision()` es el editor (Anotar y Editar). Al guardar: primero el movimiento
  y luego `guardar_partes`; si las partes fallan, el movimiento vuelve a como estaba.
- **Excel:** con detalles, `planoExcel()` devuelve una fila por parte; `excel.js` agrega las
  columnas **Parte** y **Mov.** y cuenta movimientos sumando **Mov.**

## 7b. La navegación: el pie

- **Cuatro pestañas** en `<nav class="pie" id="pie">`: `main` (Cartera), `anotar`, `movs` y
  `mas`. Están en `RAIZ`. Cambiar de pestaña **no apila historial** (`history.replaceState`).
- Las demás páginas (`cobros`, `datos`, `cats`, `ctas`, `ayuda`, `apariencia`, `estilos`,
  `estilo`) se abren **encima** con `history.pushState({p, n})`: `n` es cuántas hay encima de
  la pestaña. Tocar una pestaña desde una página de encima hace `history.go(-n)` y luego pone
  la pestaña (`POP_FIJO`), para que el botón atrás del celular no se llene.
- `PIE_DE` dice qué pestaña queda encendida en cada página (ej. `datos` → `mas`).
- `irA('movs',{encima:true})` abre una pestaña como página encima (con ←): lo usa Datos.
- **Estilo:** el pie usa los tokens de las tarjetas (`--card-bg`, `--card-bd`, `--card-sh`) y
  lo escogido (`--on-*`); está en `PESTANAS`, así que el indicador se desliza como en las
  pestañas del estilo. Cada estilo pone `--an-pie` (la animación del ícono: `pie-brillo`,
  `pie-glitch`, `pie-gelatina`…), y si quiere `--pie-r`, `--pie-br`, `--pie-bf`, `--pie-tt`,
  `--pie-fs` y `--pie-sombra`. Con *reducir movimiento* no hay animación.
- En el celular, con el teclado abierto el pie se esconde (`.pie.oculto`).

## 7c. Pago con varias carteras

- **Base:** cada parte es un movimiento normal con el mismo `pago_grupo` (uuid). Los saldos,
  billetes, bolsillos y sumas por categoría no cambian en nada.
- **Triggers:** `pago_grupo_sincronizar` copia `fecha`, `categoria` y `nota` a las otras
  partes; `pago_grupo_antes` saca del grupo una parte que deja de ser gasto o ingreso;
  `partes_sin_pago_grupo` no deja dividir en categorías una parte de un pago.
- **Contar una vez:** `datos_periodo` (`n_gastos`, `veces`, `top_gastos` con `pago_n` y
  `pago_cuentas`), `usos_categoria`, `gastos_por_categoria` y `buscar_movimientos` usan
  `coalesce(pago_grupo, id)`. El buscador **pagina por pago** (las partes nunca quedan en
  páginas distintas), `total` cuenta pagos y cada fila trae `pago_n`.
- **App:** se guardan todas las partes en **un solo insert** (`defaultToNull:false`, todo o
  nada). Borrar el pago borra todas las partes; borrar una sola (desde la base) no daña las
  otras.

## 7d. Intereses

- `cuentas.interes_tasa` (en %), `interes_periodo` (`dia`, `mes`, `anio` = E.A.),
  `interes_liquida` (`diaria`, `mensual`) e `interes_desde`.
- `liquidar_intereses(p_hoy)`: por cada cuenta virtual con tasa, cuenta los días que faltan
  hasta **ayer** con el saldo de cierre de cada día (`saldos_iniciales` + `v_efectos_propios`
  hasta ese día, sin negativos) y la tasa diaria equivalente (`(1+t)^(1/365)−1` para E.A.,
  `(1+t)^(12/365)−1` mensual). Lo acumula en `intereses_liq` (cuenta, mes) y lo anota como
  un ingreso por mes en la categoría *Intereses* (la crea si no existe).
- Respeta al usuario: si el ingreso se borró (`movimiento_id` queda null con `puesto` lleno)
  o su monto ya no es el que puso la app, el mes queda `soltado` y no se toca más.
- La app la llama una vez al día (`liquidarSiToca()`) y recarga si hubo cambios. Es segura
  de correr varias veces (`pg_advisory_xact_lock`).

## 7e. Monedas

- `config.contar_monedas` (Ajustes) y `cuentas.guarda_monedas` (cada cuenta en efectivo).
- `monedero_inicial` = las monedas contadas; `monederos()` = contadas + `monedas_det` de los
  movimientos posteriores (como `billeteras()` con `billetes`).
- En una cuenta que guarda monedas, `movimientos.monedas` se guarda en **0** (no se pierde
  nada) y `monedas_det` lleva cuáles entraron (+) o salieron (−). El saldo queda billetes +
  monedas.
- `guardar_monedas(cuenta, guarda, monedas)` y `contar_monedas(on)` ajustan
  `saldos_iniciales` en lo que valen las monedas al prender o apagar, para que el saldo siga
  siendo lo que hay en la mano.

## 7f. Préstamos

- `prestamo_personas`: los nombres (como las categorías, se borran con `borrada_en`; quitar
  una persona no toca nada). `prestamos.persona` guarda el nombre por si se borra.
- `prestamos`: monto, fecha, cuenta y `movimiento_id` (el gasto *Préstamos* que la sacó; null si
  fue "sin mover plata"). A cuotas: `cuotas`, `cuota_valor`, `tasa_mensual` (los de la compra).
  `perdonado` = lo que se le regaló.
- `prestamo_pagos`: monto, fecha, `cuotas` pagadas, cuenta y `movimiento_id` (el ingreso
  *Préstamos que me pagan*).
- Lo que debe = (cuotas × cuota si hay intereses, si no el monto) − pagos − perdonado
  (`prestamos_estado()` y `pSaldo()` en la app).
- Todo con `on delete set null` hacia `movimientos`: borrar un movimiento no borra el
  préstamo, y borrar un préstamo (o un pago) no borra sus movimientos.

## 7g. Montos en pesos

- `<input class="pesos">` muestra el punto de miles mientras se escribe; con `data-dec="1"`
  deja dos decimales con coma. Un `MutationObserver` prepara los campos que se crean después.
- Por dentro, `.value` devuelve el número sin formato (`"1019916.64"`) y acepta números al
  escribirlo, así que el resto del código no cambió.
- `pesoDec(campo, sí/no)` prende o apaga los centavos (Anotar y Editar: solo si no es efectivo).
- `money()` muestra centavos solo cuando los hay: `$1.019.916,64`, `$3.000`.

## 7h. Notificaciones y cobros automáticos

Todo está en **[notificaciones.md](notificaciones.md)**. En corto:

- La base decide qué avisar: `avisos_revisar()` (cada 5 minutos con `pg_cron`, desde
  `colbily_privado.tic()`) deja filas en `aviso_envios` con `pendiente = true`. Cada fila es
  una vez de un aviso (`clave`: la fecha, el mes, la cuota…); `avisos_tocar()` la repite cada
  `repetir_min` hasta `listo_en`.
- Si hay pendientes, `tic()` llama con `pg_net` a la Edge Function `colbily-avisos`
  (`supabase/functions/colbily-avisos/index.ts`) con el secreto de `colbily_privado.push`;
  la función toma los pendientes (`avisos_tomar()`) y los manda con Web Push a cada fila de
  `push_suscripciones`. Las llaves VAPID las crea la función (acción `activar`, solo la cuenta
  dueña con 2 pasos) y quedan en `colbily_privado.push`.
- `sw.js` (service worker) muestra la notificación y al tocarla abre `./?aviso=<id>`;
  `avisoDeURL()` abre `verAviso()`. La CSP tiene `worker-src 'self'` por eso.
- `cobros_auto_ejecutar()` marca los cobros con `auto_cuenta`: crea el movimiento y el
  `pagos_suscripcion` y deja la marca en `cobro_auto_hechos` (por eso borrar el movimiento no
  lo vuelve a crear). La app la llama al cargar por si la base no tiene cron.
- Las funciones del servidor (`avisos_revisar`, `avisos_tomar`, `avisos_llaves`,
  `avisos_guardar_llaves`) revisan `avisos_es_servidor()`: solo `postgres` o `service_role`.

<a id="publicar-en-otro-servidor"></a>
## 8. Publicar en otro servidor

Sube el contenido de `cloudflare/sitio/` (después de `empacar.py`). Siempre con **https**.
Copia los encabezados de `cloudflare/sitio/_headers`; por ejemplo:

**Nginx**
```nginx
location / {
  add_header Content-Security-Policy "…la línea de _headers…" always;
  add_header X-Frame-Options "DENY" always;
  add_header X-Content-Type-Options "nosniff" always;
  add_header Referrer-Policy "no-referrer" always;
  add_header Permissions-Policy "camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()" always;
  add_header Strict-Transport-Security "max-age=31536000" always;
}
location = /index.html { add_header Cache-Control "no-cache"; }
location = /app { try_files /app.html =404; add_header Cache-Control "no-cache"; }   # la app, sin / al final
```

**Netlify:** el archivo `_headers` funciona tal cual. **GitHub Pages** no permite
encabezados: la `<meta>` de la página igual aplica la CSP (menos `frame-ancestors`).

<a id="supabase-en-tu-propio-servidor"></a>
## 9. Supabase en tu propio servidor

La página solo se conecta a `*.supabase.co`. Para un Supabase propio:

1. En `herramientas/empacar.py` agrega tu dirección:
   `CONEXIONES_EXTRA = ['https://supabase.midominio.com', 'wss://supabase.midominio.com']`
2. Corre `python herramientas/empacar.py` y publica.
3. En la app usa la llave pública y la URL de tu servidor (la pide sola si la llave no la trae).

En tu servidor activa MFA TOTP (`GOTRUE_MFA_TOTP_ENROLL_ENABLED=true`,
`GOTRUE_MFA_TOTP_VERIFY_ENABLED=true`) y corre `sql/instalar.sql` como en Supabase.

## 10. Actualizar las librerías

1. Baja la versión nueva desde npm (por ejemplo `npm pack @supabase/supabase-js@2.x.y` y
   `npm pack chart.js@4.x.y`) y saca `dist/umd/supabase.js` y `dist/chart.umd.min.js`.
2. Guárdalas en `vendor/` con la versión en el nombre (`supabase-2.x.y.js`,
   `chart-4.x.y.umd.min.js`) y borra las viejas (en `vendor/` tiene que quedar una de cada una).
3. Cambia el nombre en `app.html` (`<script src="vendor/supabase-…">`); el de Chart.js lo
   pone `empacar.py`.
4. Corre `python herramientas/empacar.py` y prueba entrar, anotar y abrir *Datos*.

## 11. Probar que todo está seguro

Con tu URL y tu llave pública (cambia los valores):

```bash
URL=https://TU-PROYECTO.supabase.co; KEY=TU_LLAVE_PUBLICA
# la llave sola NO lee: debe responder 401 (permission denied)
curl -s -o /dev/null -w "%{http_code}\n" "$URL/rest/v1/movimientos?select=id" -H "apikey: $KEY" -H "Authorization: Bearer $KEY"
# lo único que responde: el estado
curl -s -X POST "$URL/rest/v1/rpc/colbily_estado" -H "apikey: $KEY" -H "Authorization: Bearer $KEY" -H "Content-Type: application/json" -d '{}'
```

En Supabase › **Advisors › Security Advisor**, la única función *security definer* que la
llave pública puede llamar es `colbily_estado`: es a propósito (solo dice si la base es de
COLBily y si tiene dueño). Avisos como *Leaked Password Protection* son opcionales (esa
opción es de los planes pagos).

En el navegador: abre la consola (F12) y revisa que no salga ningún aviso de
*Content Security Policy* ni de *integrity*.
