<p align="center">
  <img src="docs/img/banner.png" alt="COLBily · Toda tu plata en un solo lugar." width="100%">
</p>

# COLBily

**Toda tu plata en un solo lugar.**
*Tu dinero. Tus cuentas. Tu control.*

COLBily es una app web para organizar tus finanzas personales: cuentas y billeteras
(también en efectivo, billete por billete y, si quieres, moneda por moneda), bolsillos,
tarjetas de crédito con sus cortes y cuotas, gastos e ingresos por categoría —un mismo pago
**dividido en varias categorías** o **pagado con varias carteras**—, **intereses
automáticos** de las cuentas que rinden, cobros y deudas de cada mes, gráficas y descarga
en Excel.

Cada persona guarda sus datos en **su propia base de datos de Supabase** (gratis) y
entra con **su cuenta**: correo, contraseña y un **código de 2 pasos** de su celular.
Sin esas tres cosas nadie ve ni cambia nada, aunque tenga la llave pública de la base.

---

## Contenido

1. [Identidad de la marca](#1-identidad-de-la-marca)
2. [Instalación: crea tu base de datos y tu cuenta](#2-instalación-crea-tu-base-de-datos-y-tu-cuenta)
3. [El primer uso: la configuración y el tutorial](#3-el-primer-uso-la-configuración-y-el-tutorial)
4. [Dónde usar COLBily: colbily.com o tu propio servidor](#4-dónde-usar-colbily-colbilycom-o-tu-propio-servidor)
5. [Movimientos divididos, varias carteras, préstamos, intereses, monedas y notificaciones](#5-movimientos-divididos-varias-carteras-préstamos-intereses-monedas-y-notificaciones)
6. [COLBily Business](#6-colbily-business)
7. [Seguridad](#7-seguridad)
8. [¿Ya tenías COLBily 1 o la app Finanzas?](#8-ya-tenías-colbily-1-o-la-app-finanzas)
9. [Qué hay en esta carpeta](#9-qué-hay-en-esta-carpeta)
10. [Preguntas frecuentes](#10-preguntas-frecuentes)

Para quien va a cambiar el código: **[docs/configuracion.md](docs/configuracion.md)** explica
cómo está armado y cómo se configura cada parte.

---

## 1. Identidad de la marca

### Identidad principal

| | |
|---|---|
| **Nombre oficial** | COLBily |
| **Eslogan** | Toda tu plata en un solo lugar. |
| **Mensaje secundario** | Tu dinero. Tus cuentas. Tu control. |
| **Personalidad** | Moderna, amigable, colombiana, confiable y tecnológica. |
| **Público** | Personas que quieren organizar gastos, ingresos, cuentas, tarjetas, deudas y cobros personales. |

**De dónde sale el nombre.** *COL* representa a Colombia y *Bily* es un nombre de marca
inspirado en la palabra *billetera*. Se escribe siempre **COLBily**: COL en mayúsculas,
B mayúscula, *ily* en minúsculas, sin espacios.

### Logo

<p>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/img/logo-fondo-oscuro.png">
    <img src="docs/img/logo-horizontal.png" alt="Logo horizontal de COLBily" width="420">
  </picture>
  &nbsp;&nbsp;
  <img src="icons/icon-192.png" alt="Ícono de la app" width="96">
</p>

| Recurso | Archivo | Uso |
|---|---|---|
| Isotipo (C + B con la billetera) | `docs/img/isotipo.png` | Sobre fondos claros, sin texto |
| Logo horizontal | `docs/img/logo-horizontal.png` | Documentos, web, fondos claros |
| Versión para fondos oscuros | `docs/img/logo-fondo-oscuro.png` | Fondos oscuros |
| Ícono de la app (iOS / Android) | `icons/icon-512.png`, `icons/icon-192.png`, `icons/apple-touch-icon.png` | Pantalla de inicio del celular |
| Favicon | `icons/favicon.ico`, `icons/favicon-32.png`, `icons/favicon-16.png` | Pestaña del navegador |

> El logo no se deforma, no se recolorea con colores fuera de la marca y siempre lleva
> aire alrededor (como mínimo, la altura de la letra *C* del isotipo).

### Colores de marca

<img src="docs/img/colores.png" alt="Colores de COLBily" width="100%">

| Color | Hex | Para qué |
|---|---|---|
| **Verde COLBily** | `#29C795` | El color principal: botones, acentos, lo que se escoge |
| **Verde oscuro** | `#102E29` | Fondos y tarjetas de la identidad, texto sobre verde |
| **Blanco suave** | `#F5F8F6` | Texto sobre fondos oscuros, fondos claros |
| **Gris pizarra** | `#65746F` | Textos secundarios, bordes, notas |
| **Turquesa** | `#55DDE0` | Segundo acento: degradados, gráficas, detalles |

Estos colores son **exclusivos de la identidad corporativa predeterminada** y de ciertos
elementos de marca (logo, ícono, pantalla de bienvenida, la paleta **★ COLBily**, que es la
que viene puesta). **No sustituyen** las 20 paletas que cada persona puede escoger en
*Ajustes › Colores*: esas siguen iguales.

### Tipografía

| Para | Letra | Pesos |
|---|---|---|
| Títulos y cifras | **Manrope** (alternativa: Plus Jakarta Sans) | 600 · 700 · 800 |
| Textos | **Inter** | 400 · 500 · 600 |
| Datos técnicos y etiquetas pequeñas | JetBrains Mono | 400 · 500 |

Algunos estilos de la interfaz (*Ajustes › Estilo de la interfaz*) usan su propia letra; el
estilo **Original** usa las de la marca.

### Tono de comunicación

Español colombiano natural, pero profesional. Frases cortas, claras y en positivo. Se
tutea. Pocos emojis, y ninguno en los mensajes importantes (errores, plata, seguridad).

| ✅ Así | ❌ Así no |
|---|---|
| «Tu plata, de un vistazo.» | «¡¡Mira tu billete parcero!! 🤑🤑» |
| «Registra tu movimiento.» | «Ingrese la transacción.» |
| «Tus cuentas están al día.» | «Operación exitosa.» |
| «Movimiento guardado correctamente.» | «¡Listo, pana! 🎉🎉» |
| «No encontramos movimientos para este período.» | «Error 404: sin resultados.» |
| «No pudimos guardar los cambios. Inténtalo de nuevo.» | «Falló todo 😵.» |

---

## 2. Instalación: crea tu base de datos y tu cuenta

Lo haces **una sola vez** y toma unos 15 minutos. Necesitas:

- 📧 Un correo para crear tu cuenta en [supabase.com](https://supabase.com) (es gratis).
- 📄 El archivo **`sql/instalar.sql`** de esta carpeta.
- 📱 Una app de códigos de 2 pasos en tu celular: **Google Authenticator**, **Microsoft
  Authenticator**, **1Password**, Authy… (en el iPhone sirve también *Contraseñas*).
- 🌐 COLBily abierta: en [colbily.com](https://colbily.com) o en tu propio servidor (sección 4).

### Paso 1 · Crea un proyecto nuevo en Supabase

1. Entra a [supabase.com](https://supabase.com), toca **Start your project** y crea tu cuenta.
   Protégela con su propio código de 2 pasos (*Account › Security*): quien entra a tu
   Supabase puede ver tu base.
2. Toca **New project**.
3. Ponle un nombre (por ejemplo `colbily`), escribe una contraseña para la base de datos
   (guárdala en un lugar seguro, aunque COLBily no la pide) y escoge la región más cercana
   (por ejemplo *South America (São Paulo)*).
4. Toca **Create new project** y espera uno o dos minutos mientras se crea.

<img src="docs/img/paso-1-proyecto.png" alt="Crear un proyecto nuevo en Supabase" width="100%">

### Paso 2 · Pega el SQL de instalación, toca Run y copia tu código

1. Consigue el SQL, de cualquiera de estas formas:
   - **Desde GitHub:** abre [`sql/instalar.sql`](sql/instalar.sql), toca **Copy raw file**
     (📋, arriba a la derecha del archivo) o **Download raw file** (⬇).
   - **Desde la app:** en la pantalla *Primero, lee la guía* toca **📋 Copiar el SQL de instalación**
     o **⬇ Descargar instalar.sql**.
   - **Desde esta carpeta:** abre `sql/instalar.sql` con el Bloc de notas y copia todo (Ctrl + A, Ctrl + C).
2. En tu proyecto de Supabase abre **SQL Editor** (el ícono de la barra izquierda) y toca **New query**.
3. Pega **todo** el contenido (Ctrl + V) y toca **Run** (o Ctrl + Enter).
4. Abajo, en **Results**, sale una sola fila: **Tu código de instalación**, algo como
   `K7QM-2XPA-9RDT-4HWN`. **Cópialo**: la app te lo pide una vez, al crear tu cuenta.

<img src="docs/img/paso-2-sql.png" alt="Pegar el SQL en el SQL Editor y tocar Run" width="100%">

> ⚠️ Pégalo en un **proyecto nuevo y vacío**. Si lo corres otra vez en una base que ya
> tiene COLBily, falla al principio (*relation "movimientos" already exists*) y no cambia
> nada: tus datos quedan iguales.
>
> ¿Perdiste el código antes de crear tu cuenta? En el SQL Editor corre
> `select colbily_privado.nuevo_codigo();` y sale uno nuevo (el anterior deja de servir).

### Paso 3 · Ajusta dos cosas de Supabase (1 minuto)

En tu proyecto ve a **Authentication › Sign In / Providers › Email**:

| Opción | Qué poner | Por qué |
|---|---|---|
| **Confirm email** | **Apagado**, a menos que tu cuenta de COLBily use el **mismo correo** de tu cuenta de Supabase | Sin un correo propio (SMTP), Supabase solo le manda correos a los miembros de tu equipo de Supabase. Tu cuenta igual queda protegida por la contraseña, el código de instalación y los 2 pasos. |
| **Minimum password length** | **10** (o más) | La app ya pide 10, con letras y números; así la base también lo exige. |

Y en **Authentication › Multi-Factor** revisa que **TOTP** esté *Enabled* (viene así de fábrica).

### Paso 4 · Copia la llave pública

1. En tu proyecto ve a **Project Settings** (⚙️ abajo a la izquierda) › **API Keys**.
2. Copia la **llave pública**: la **`anon` `public`** (un texto largo que empieza por `eyJ…`)
   o la **Publishable key** (`sb_publishable_…`).
   - Con la *anon*, la app reconoce sola tu proyecto.
   - Con la *Publishable key*, la app te pide además la **Project URL**
     (*Project Settings › Data API*, o el botón **Connect** arriba del proyecto).
3. **Nunca** copies la `service_role` ni la *secret key* (`sb_secret_…`): esas abren toda la
   base y no van en ninguna app. Si la pegas por error, COLBily la rechaza y la borra.

<img src="docs/img/paso-3-llave.png" alt="Copiar la llave pública en Project Settings › API Keys" width="100%">

> Las imágenes de Supabase son ilustraciones: los nombres de los botones son los reales,
> pero la pantalla puede verse un poco distinta.

### Paso 5 · Conecta la base y crea tu cuenta

1. Abre COLBily. La primera vez sale la **bienvenida** → **Empezar** → **Ya tengo mi llave**.
2. Pega la llave y toca **Conectar**.
   - ✅ *¡Conectado!* → sigue a crear tu cuenta.
   - 🟡 *Tu base está vacía* → te faltó el paso 2: toca **📋 Copiar SQL**, pégalo, **Run** y otra vez **Conectar**.
   - 🔴 *Esa llave no funciona* → copia otra vez la llave pública de ese mismo proyecto.
3. **Crea tu cuenta:** tu correo, una contraseña (mínimo 10 caracteres, con letras y
   números; mejor una frase larga), repítela y pega el **código de instalación**.
   La cuenta se crea **una sola vez**: después nadie más se puede registrar en tu base.
4. **Activa el código de 2 pasos:** abre tu app de códigos, toca **＋**, escanea el QR (o
   copia la clave; en el celular, **📲 Abrir en mi app de códigos**) y escribe los 6 números.
   Guarda la clave en un lugar seguro.

<p>
  <img src="docs/img/app-cuenta.png" alt="Crear tu cuenta" width="31%">
  <img src="docs/img/app-2pasos.png" alt="Activar el código de 2 pasos" width="31%">
  <img src="docs/img/app-codigo.png" alt="Pedir el código al entrar" width="31%">
</p>

**Desde ahí, cada vez que entras** (en este o en otro aparato): correo, contraseña y el
código de 6 números. En *Ajustes › Tu base de datos* tienes **🔒 Cerrar sesión** y
**Cerrar sesión en todos mis aparatos**. Si al entrar quitas *Recordar este aparato*, la
sesión se cierra al cerrar la pestaña (úsalo en aparatos prestados).

> **¿Olvidaste la contraseña o perdiste el celular?** Se arregla desde tu Supabase, donde
> solo entras tú: mira [Preguntas frecuentes](#10-preguntas-frecuentes).

---

## 3. El primer uso: la configuración y el tutorial

Después de crear tu cuenta, la app te lleva de la mano:

| # | Paso | ¿Se puede omitir? |
|---|---|---|
| 1 | **Conectar tu base** (la llave pública) | No |
| 2 | **Crear tu cuenta** y **activar el código de 2 pasos** | No |
| 3 | **¿Cómo quieres que te llamemos?** (el nombre del saludo) | No |
| 4 | **Tu app:** *COLBily personal* o *Business app* (con código, ver la sección 6) | No |
| 5 | **Tus colores:** la paleta ★ COLBily o cualquiera de las otras 20 | No (puedes dejar la de COLBily) |
| 6 | **Estilo de la interfaz:** el Original o cualquiera de los 20 estilos | No (puedes dejar el Original) |

Luego empieza el **recorrido guiado**: la pantalla se oscurece y solo queda visible lo que
tienes que tocar, con una tarjeta que explica qué hacer. No puedes tocar nada más hasta
terminar el paso. Los pasos que no son indispensables tienen un botón grande
**Omitir este paso** (*lo puedes hacer después cuando quieras*).

| # | Paso del recorrido | ¿Se puede omitir? |
|---|---|---|
| 1 | Crear tu **primera cuenta** (banco, Nequi o efectivo) | **No** |
| 2 | **Dividir la plata en bolsillos** | Sí |
| 3 | Agregar una **tarjeta de crédito** (día de corte, cortes y cuotas) | Sí |
| 4 | **Registrar tu primer movimiento** | No |
| 5 | **Ver tus movimientos** del mes | No |
| 6 | **Buscar el movimiento** que acabas de crear | No |
| 7 | Ver tus **datos y gráficas** | No |
| 8 | Agregar un **cobro** (alguien que te paga cada mes, o una deuda) | Sí |
| 9 | Crear una **categoría** | Sí |
| 10 | **Ajustar tu plata** (*Cuadrar saldos*): cómo dejar los saldos iguales a la realidad | No |
| 11 | **Cómo funciona una cuenta en efectivo:** billetes, vueltas, monedas y traslados | No |
| 12 | **Tus cuentas que rinden:** los intereses automáticos | No (solo se explica) |
| 13 | **Descargar tu Excel** | No (se explica; se desbloquea después) |

En el paso 4 el recorrido presenta **el pie** de la app: las cuatro pestañas de abajo
(**Cartera**, **Anotar**, **Movimientos** y **Más**), que están siempre a la mano.

**El Excel se desbloquea con el tiempo.** Para que traiga datos que de verdad sirvan, la
descarga en Excel se habilita cuando llevas **30 movimientos y 14 días** desde el primero.
Mientras tanto, *Ajustes* muestra cuánto te falta, y el día que se cumple la app te guía
para descargar tu primer Excel (una sola vez).

El avance se guarda en tu base: si cierras la app a mitad del recorrido, sigue donde
ibas. Para verlo otra vez: *Ajustes › Tu base de datos › Ver el tutorial otra vez*.

---

## 4. Dónde usar COLBily: colbily.com o tu propio servidor

COLBily es una **página estática**: no tiene servidor propio ni guarda datos. Tus datos
viven en tu Supabase y la página solo se conecta a él desde tu aparato. Por eso da igual
desde dónde la abras: los datos son los mismos.

### Opción 1 · Usarla en colbily.com

Abre **[colbily.com](https://colbily.com)** y toca **Entrar a COLBily web** (la app está en
[colbily.com/app](https://colbily.com/app); si ya la usas en ese navegador, entras directo). Conecta tu base (paso 5) y listo. Es la forma
más fácil: siempre tienes la última versión. Tu llave pública queda **solo en tu aparato**;
el sitio no la recibe ni la guarda.

### Opción 2 · Montarla en tu propio servidor

Para tener tu propia dirección (o tu propia marca con Business). Escoge una:

**A · Subir la carpeta (Cloudflare Pages)**

1. Entra a [dash.cloudflare.com](https://dash.cloudflare.com) › **Workers & Pages** › **Create** ›
   pestaña **Pages** › **Upload assets** (*Use direct upload*).
2. Ponle nombre al proyecto (por ejemplo `colbily`) y toca **Create project**.
3. Arrastra la carpeta **`cloudflare/sitio`** completa (o `cloudflare/sitio.zip`) y toca **Deploy site**.
4. Queda en `https://colbily.pages.dev` (o el nombre que escogiste). La carpeta trae su
   archivo `_headers` con los encabezados de seguridad.

Para actualizarla: *Create deployment* y vuelves a arrastrar la carpeta.

**B · Un solo archivo (Cloudflare Worker)**

1. **Workers & Pages** › **Create** › **Worker** (*Start with Hello World*) › ponle nombre › **Deploy**.
2. Toca **Edit code**, borra todo lo que trae, abre **`cloudflare/worker.js`**, copia **todo**
   y pégalo. Toca **Deploy**.
3. Queda en `https://<nombre>.<tu-subdominio>.workers.dev`.

`worker.js` trae la app completa adentro (página, librerías, Excel, emojis, íconos y los
SQL) con los encabezados de seguridad. Pesa ~1,7 MB (≈ 650 KB comprimido), dentro del
límite del plan gratis.

**C · Conectada al repositorio de GitHub (recomendada)**

Cada `git push` publica sola, y solo sube lo que la página necesita.

1. **Workers & Pages** › **Create** › pestaña **Workers** › **Import a repository** › conecta
   GitHub y escoge el repositorio `COLBily`.
2. Deja todo como viene: *Build command* vacío y *Deploy command* `npx wrangler deploy`.
   Toca **Deploy**.
3. Queda en `https://colbily.<tu-subdominio>.workers.dev`. Para usar tu dominio (ej. colbily.com):
   en el Worker › **Settings › Domains & Routes › Add › Custom domain**.

Lo que lo hace funcionar está en la raíz del repositorio:

| Archivo | Qué hace |
|---|---|
| `wrangler.jsonc` | Le dice a Cloudflare que publique esta carpeta como página estática. |
| `.assetsignore` | Lo que **no** se publica (como un `.gitignore`): `README.md`, `docs/`, `herramientas/`, `cloudflare/`, `sql/fuente/`, `.git`… Se publican `index.html` (la página de inicio), `inicio.js`, `entrar.js`, `app.html` (la app), `excel.js`, `emojis.json`, `vendor/`, `icons/`, el manifiesto y los tres SQL de `sql/`. |
| `_headers` | Los encabezados de seguridad (lo escribe `empacar.py`). |

> Recuerda: si cambias `app.html`, corre `python herramientas/empacar.py` **antes** del `git push`.

**D · Cualquier otro servidor** (Nginx, Apache, Netlify, GitHub Pages, tu hosting…)

Sube el contenido de `cloudflare/sitio` y, si tu servidor lo permite, copia los
encabezados de `cloudflare/sitio/_headers`. Ejemplos en
[docs/configuracion.md](docs/configuracion.md#publicar-en-otro-servidor). Tiene que ser con **https**.

**¿Supabase en tu propio servidor (self-hosted)?** La app solo se conecta a direcciones
`*.supabase.co`. Agrega la tuya en `CONEXIONES_EXTRA` de `herramientas/empacar.py` y córrelo
(ver [docs/configuracion.md](docs/configuracion.md#supabase-en-tu-propio-servidor)).

### Si cambias algo de la app

1. Edita `app.html` (o `excel.js`). La página de inicio es `index.html` con su código en `inicio.js`.
2. Corre **`python herramientas/empacar.py`**: vuelve a calcular las huellas de seguridad de
   la página (sin esto el navegador no corre lo que cambiaste) y arma `cloudflare/sitio`,
   `sitio.zip` y `worker.js`.
3. Publica otra vez.

### Instalarla en el celular

- **iPhone:** abre el enlace en **Safari** › **Compartir** › **Añadir a pantalla de inicio**.
- **Android:** abre el enlace en **Chrome** › menú ⋮ › **Instalar app** (o *Añadir a pantalla principal*).

---

## 5. Movimientos divididos, varias carteras, préstamos, intereses, monedas y notificaciones

### Cómo se mueve uno por la app: el pie

Abajo siempre está **el pie**, con cuatro pestañas:

| Pestaña | Qué tiene |
|---|---|
| **Cartera** | El inicio: *Buenos días, Juanma*, **cuánto tienes en efectivo**, el saldo de cada cuenta, el total, tus tarjetas de crédito y un acceso al mes en Movimientos. El engrane ⚙️ abre *Ajustes*. |
| **Anotar** | Anotar un gasto, un ingreso, un pago a la tarjeta o un traslado. |
| **Movimientos** | Los de este mes y el buscador. |
| **Más** | Datos, Cobros, Categorías, Cuentas y tarjetas, Cómo funciona la app y **Cuadrar saldos**. |

El pie se viste como el estilo que escojas (vidrio, relieve, brutalista, terminal…) con los
colores de tu paleta, y el ícono de la pestaña hace la animación de ese estilo.

<p>
  <img src="docs/img/app-cartera.png" alt="Cartera: el saludo, el efectivo, los saldos y el pie" width="47%">
  <img src="docs/img/app-varias-carteras.png" alt="Un pago con dos carteras" width="47%">
</p>

### Un pago dividido en varias categorías

Un solo pago puede tener varias cosas. Ej: **Gastos de la casa** por $300.000 =
**Celular e internet** $80.000 (Claro) + **Servicios del hogar** $220.000 (agua y luz).

1. En **Anotar** (gasto o ingreso), toca **➗ Dividir en varias categorías**.
2. En cada parte: la **categoría**, el **monto** y, si quieres, **qué fue**.
3. **＋ Agregar parte** suma otra (hasta 20). El **Monto** del movimiento se calcula solo: es la suma.
4. **Guardar movimiento**.

<p>
  <img src="docs/img/app-dividir.png" alt="Dividir un gasto en varias categorías" width="47%">
  <img src="docs/img/app-dividido-detalle.png" alt="El detalle de un movimiento dividido" width="47%">
</p>

- Queda **un solo movimiento** (un solo pago en tu cuenta o tarjeta, con sus billetes si
  es en efectivo). En la lista sale como **➗ 2 categorías**.
- En **Datos**, el **buscador** y el **Excel**, cada parte cuenta en su categoría. Buscar
  *Celular e internet* lo encuentra y suma solo los $80.000.
- En el **Excel con detalles**, un movimiento dividido ocupa una fila por parte (columna
  **Parte**: *1 de 2*, *2 de 2*); la columna **Mov.** vale 1 solo en la primera, para que
  el conteo de movimientos no se infle.
- Para cambiarlo: ábrelo › **✎ Editar movimiento** › cambia las partes, agrega otras o
  **Quitar división**.
- Mandar una categoría a la papelera **no toca** las partes que la usan.

### Un pago con varias carteras

Para cuando pagas algo con dos cuentas a la vez. Ej.: el **pasaje del bus**, $2.500 en
efectivo y $2.500 con Bancolombia.

1. En **Anotar** pon el gasto como siempre, con el **monto total** ($5.000) y la primera
   cartera arriba (Billetera).
2. Toca **＋ Pagar una parte con otra cartera**, escoge Bancolombia y escribe $2.500
   (**＋ Otra cartera** para una tercera). La cartera de arriba **pone el resto**.
3. **Guardar movimiento.** Si una parte es en efectivo, pregunta con qué billetes.

- En la lista y en Datos es **un solo movimiento** de $5.000 (*Billetera + Bancolombia*), y
  cuenta una vez. Por dentro cada parte sale de su cartera, con sus billetes.
- En el detalle sale **Pagado con 2 carteras**; cada parte se edita con su ✎. La fecha, la
  categoría y la descripción son de todo el pago (cambian en todas las partes); el monto y
  la cuenta, solo en esa. **Eliminar el pago** borra todas sus partes.
- En el **Excel** cada parte es una fila (columna **Pago**: *1 de 2*, *2 de 2*) y la columna
  **Mov.** cuenta el pago una sola vez.
- Igual con los ingresos (**＋ Recibir una parte en otra cartera**). No se mezcla con
  dividir en categorías.

### Intereses automáticos

Si una cuenta te da intereses (ej. Bancolombia **0,005 % E.A.**, liquidación diaria), en
**Más › Cuentas y tarjetas** ábrela y escoge **📈 Genera intereses**: la tasa, si es
**diaria, mensual o E.A.**, si el banco la paga **cada día** o **al final del mes**, y desde
cuándo.

La app calcula cada día, con el saldo con que cerró la cuenta, y lo anota sola como **un
ingreso por mes** (*Intereses de noviembre 2026*, categoría *Intereses*): con liquidación
diaria ese ingreso crece cada día; con mensual, aparece cuando termina el mes. Así tu saldo
no se descuadra por esos pesitos.

- Si **borras** ese ingreso, ese mes no se vuelve a anotar; si le **cambias el valor** (para
  dejarlo igual al extracto), la app ya no lo toca.
- Solo las cuentas **virtuales**: el efectivo y las tarjetas no generan intereses, ni un
  saldo negativo.

### Contar monedas

Normalmente las monedas no se guardan: lo que te devuelven en monedas se pierde y el
efectivo es solo billetes. Si tú sí las guardas, en **Ajustes › Efectivo** escoge
**Sí, contar monedas**:

- Las cuentas en efectivo guardan sus monedas ($50 a $1.000): las que **te devuelven
  entran** y puedes **pagar con las que tienes**. El saldo es **billetes + monedas**.
- Cuéntalas en **Más › Cuadrar saldos** o al editar la cuenta, donde también puedes
  apagarlo para una sola cuenta (**No guarda monedas**).
- Si lo apagas en Ajustes, el saldo baja en lo que valen las monedas. Tus movimientos no
  cambian.

### Los cobros con otro valor

¿Te pagaron menos, de más o con intereses? Marca el cobro **pagado** igual y después edita
ese movimiento en **Movimientos** y cámbiale el valor. Editar el movimiento de un cobro no
toca el cobro: **sigue pagado, con su valor**, y la persona y la lista quedan iguales.

### Préstamos: quién te debe

En **Más › Préstamos** anotas la plata que le prestas a alguien y cuándo te la devuelve.

1. **＋ Prestar o anotar una deuda**: a quién (te sugiere las personas que ya tienes), cuánto,
   la fecha y **de dónde salió**. Esa cuenta baja con un gasto en la categoría *Préstamos* (en
   efectivo, te pregunta con qué billetes). Si no salió plata (te deben un trabajo o una
   venta), escoge **No salió plata**: queda solo la deuda.
2. **＋ Abono**: cada vez que te paga una parte, cuánto y **a dónde entró la plata**. Entra un
   ingreso en la categoría *Abonos* con la nota *Abono de Sophia Artes a la deuda… · quedan
   $825.000*.
3. **Pagó todo**: el pago que termina la deuda. Entra en *Préstamos que me pagan* con la nota
   *Hannah pagó el préstamo…*. Siempre pregunta a dónde entró la plata, porque puede ser otra
   cuenta (le prestaste por Bancolombia y te pagó en efectivo). Si te paga menos, escoges si
   **te lo sigue debiendo** (es un abono) o **se lo regalas**.
4. **A cuotas:** si le compraste algo con la tarjeta a cuotas, escoge la tarjeta al prestar
   (cuotas y tasa, como una compra). Al pagarte escoges cuántas cuotas te pagó y el valor
   sale solo, con los intereses.

- Arriba sale **Te deben** en total y por persona, y en **Cartera** el mismo resumen.
- **Sin mover plata** sirve para anotar algo que ya estaba en tus movimientos.
- Las **personas** son como las categorías (para escribir rápido): quitarlas no toca nada.
  Quitar un pago o eliminar un préstamo **no borra sus movimientos**.

### Montos: el punto se pone solo

Escribe solo los números: al pasar de tres cifras aparece el punto de miles (3000 → **3.000**).
En las cuentas virtuales y las tarjetas puedes poner **centavos** con la coma
(**1.019.916,64**); si el teclado trae punto, el punto al final se vuelve coma. El efectivo va
sin centavos. Los saldos y los intereses se ven con sus centavos cuando los hay.

### Notificaciones

En **Ajustes › Notificaciones** activas las notificaciones en cada aparato (en iPhone, con
COLBily en la pantalla de inicio) y escoges cuáles te llegan, aunque la app esté cerrada:

- **Tus recordatorios**, con una nota (links, números de crédito…): cada mes (del 1 al
  **último día**), cada semana, cada día o una vez, a la hora que digas. Se pueden **repetir**
  cada 15 minutos, cada hora, cada 2 horas… hasta que toques **Listo**.
- **Avisos de la app**: el pago de la tarjeta (días antes de su día límite de pago), cobros y
  pagos del mes, cuotas y deudas de préstamos, el resumen del mes, anotar y seguridad.

Al tocar una notificación se abre COLBily con el motivo y la nota (cada línea se copia, los
links se abren). Las manda tu Supabase con la función `colbily-avisos`: instalarla toma dos
minutos y está explicado en **[docs/notificaciones.md](docs/notificaciones.md)**.

### Cobros que se marcan solos y días del 1 al 31

En **Más › Cobros**, un cobro o un pago puede **⚡ marcarse solo** su día, a su hora, en la
cuenta que digas (ej. la nómina del 15 a las 8 a. m.). Si un mes fue distinto, editas o
borras el movimiento y no se vuelve a crear. Los días van del 1 al 31: si el mes es más
corto, se toma el último (**Último día del mes** siempre es el último).

---

## 6. COLBily Business

| | COLBily personal | Business app |
|---|---|---|
| Nombre de la app | **COLBily** (no se cambia) | El que la empresa quiera |
| Logo | El de COLBily (no se cambia) | El que la empresa suba |
| Nombre del saludo | Lo escoge cada persona | Lo escoge cada persona |
| Colores y estilo | Las 21 paletas y los 21 estilos | Igual |
| Todas las funciones | ✅ | ✅ |

Para activarla hace falta el **código de activación Business** que entrega COLBily. Se
escribe en el paso *Tu app* del primer uso (opción **Business app**) o después en
*Ajustes › COLBily Business › Activar*. Con Business activo aparecen en *Ajustes* las
secciones **Logo** y **Nombre de la app**. *Volver a COLBily personal* devuelve la marca
COLBily y deja guardados el nombre y el logo de la empresa.

> El código no está escrito en la app: solo su huella (SHA-256), así que no se puede leer
> mirando el código de la página.

---

## 7. Seguridad

### Tu base

| Medida | Qué hace |
|---|---|
| **Una cuenta dueña** | La base tiene un solo dueño: la primera cuenta que se crea **con el código de instalación**. Después la base rechaza cualquier registro nuevo, venga de donde venga. El código se guarda solo como huella y deja de servir al usarse. |
| **2 pasos obligatorios** | Cada tabla tiene una regla (*Row Level Security*) que solo deja leer o escribir a la cuenta dueña **con una sesión que ya pasó el código de 2 pasos** (`aal2`). Con la contraseña sola no se ve nada. |
| **La llave pública ya no abre nada** | La llave `anon`/*publishable* no puede leer, escribir ni llamar funciones. Lo único que puede preguntar es `colbily_estado()`: si la base es de COLBily y si ya tiene dueño. |
| **Funciones y vistas seguras** | Todas corren con los permisos de quien pide (*security invoker*), así también respetan las reglas. Lo privado (el dueño, la huella del código) vive en el esquema `colbily_privado`, que la API no publica. |
| **Lo que se cree después** | Las tablas y funciones nuevas tampoco quedan abiertas para la llave pública (*default privileges*). |
| **Límites de intentos** | Supabase frena los intentos por dirección IP (inicio de sesión, verificación del código de 2 pasos: 15 por minuto). Se ajustan en *Authentication › Rate Limits*. |

### La app

| Medida | Qué hace |
|---|---|
| **Política de contenido (CSP)** | La página solo corre sus propios scripts (con su huella exacta) y solo se conecta a `*.supabase.co`. Un script inyectado no corre y no puede mandar tus datos a otro lado. No se puede meter en un marco de otra página. |
| **Sin librerías de otros sitios** | Supabase y Chart.js vienen dentro de la app (`vendor/`), con huella **SRI**: si alguien las cambia, el navegador no las corre. |
| **Nada de llaves secretas** | Solo se guarda la llave **pública**, que sola no abre nada. Una `service_role` o `sb_secret_` se rechaza y se borra; `empacar.py` revisa que ninguna llave secreta quede en lo que se publica. La contraseña nunca se guarda. |
| **Freno de intentos** | Después de 4 intentos malos (contraseña o código), este aparato espera 30 s, 1 min, 2 min… hasta 15 min. |
| **Sesión** | Se renueva sola mientras la usas. *Recordar este aparato* apagado = la sesión se borra al cerrar la pestaña. *Cerrar sesión en todos mis aparatos* invalida las demás. |
| **Lo que escribes** | Todo texto se muestra escapado (sin HTML), y la base solo recibe datos por funciones con parámetros (sin SQL armado con texto). |
| **Encabezados del servidor** | `_headers` y `worker.js` mandan HSTS, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy: no-referrer` y `Permissions-Policy`. |

### Lo que te toca a ti

- **Protege tu cuenta de Supabase** con su propio código de 2 pasos: quien entra ahí puede ver tu base.
- No compartas tu contraseña de COLBily ni la clave del código de 2 pasos.
- **Borrar nunca daña tus movimientos.** Cuentas, tarjetas, bolsillos, categorías y listas
  de cobros van a una papelera y se recuperan; los movimientos quedan iguales.
- En el plan gratis de Supabase un proyecto puede pausarse si no se usa en una semana;
  se reactiva desde el panel con **Restore**.

---

## 8. ¿Ya tenías COLBily 1, COLBily 2 o la app Finanzas?

No necesitas una base nueva: tus datos se quedan donde están.

| Tu base es de… | Corre en el SQL Editor | Qué hace |
|---|---|---|
| **COLBily 4** | [`sql/actualizar.sql`](sql/actualizar.sql) | Agrega las **notificaciones**, los cobros que se marcan solos y los días del 1 al 31 (COLBily 5). No borra nada. Después instala la función de notificaciones: [docs/notificaciones.md](docs/notificaciones.md). |
| **COLBily 3** | [`sql/actualizar.sql`](sql/actualizar.sql) | Agrega los **préstamos** (COLBily 4) y lo de COLBily 5. No borra nada. Tu cuenta sigue igual. |
| **COLBily 2** (ya entras con correo y código de 2 pasos) | [`sql/actualizar.sql`](sql/actualizar.sql) | Agrega lo de COLBily 3, 4 y 5: pagar con varias carteras, intereses automáticos, contar monedas, préstamos y notificaciones. No borra nada. Tu cuenta sigue igual. |
| **COLBily 1** (la instalaste antes de la versión 2) | [`sql/actualizar.sql`](sql/actualizar.sql) | Lo mismo, más los movimientos divididos y la seguridad. |
| **La app Finanzas** (la original) | [`sql/migrar-a-colbily.sql`](sql/migrar-a-colbily.sql) | Todo lo de arriba más lo que COLBily necesita en la configuración. No borra ni cambia tus movimientos. |

Si tu base es de COLBily 2, 3 o 4, la app te avisa en **Cartera** (*Tu base necesita ponerse al
día*) con un botón para copiar el SQL. Al correrlo dice *Esta base ya tiene cuenta dueña*:
entra como siempre.

Si venías de COLBily 1 o de Finanzas, al final sale tu **código de instalación**: con él
creas tu cuenta en la app.
Lee antes **[docs/migrar.md](docs/migrar.md)**: después de correrlo, cualquier app o atajo
que entre solo con la llave pública deja de funcionar (eso es lo que la hace segura).

---

## 9. Qué hay en esta carpeta

```
COLBily/
├── index.html              # la página de inicio de colbily.com (descargas y "Entrar a COLBily web")
├── inicio.js / entrar.js   # su código; entrar.js lleva directo a la app a quien ya la usa
├── app.html                # la app completa (un solo archivo), en colbily.com/app
├── sw.js                   # recibe las notificaciones y abre la app al tocarlas
├── excel.js                # arma el Excel de "Descargar en Excel" (se baja solo al pedirlo)
├── emojis.json             # todos los emojis con nombres en español (se baja solo al pedirlo)
├── manifest.webmanifest    # para instalarla como app en Android
├── vendor/                 # supabase-js y Chart.js, dentro de la app (con su licencia)
├── icons/                  # ícono de la app y favicons
├── sql/
│   ├── instalar.sql        # proyecto NUEVO de Supabase: crea todo y te da el código de instalación
│   ├── actualizar.sql      # una base de COLBily 1, 2, 3 o 4 → COLBily 5 (sin borrar nada)
│   ├── migrar-a-colbily.sql# una base de la app Finanzas → COLBily 5 (sin borrar nada)
│   └── fuente/             # las piezas con que se arman los tres de arriba
├── cloudflare/
│   ├── sitio/              # carpeta lista para subir (con _headers de seguridad)
│   ├── sitio.zip           # lo mismo en un .zip
│   └── worker.js           # la app en un solo archivo para un Worker
├── supabase/functions/colbily-avisos/
│   └── index.ts            # la función de Supabase que manda las notificaciones
├── herramientas/
│   ├── empacar.py          # sella la página (CSP y SRI) y arma cloudflare/
│   └── armar_sql.py        # arma los tres SQL desde sql/fuente/
└── docs/
    ├── configuracion.md    # cómo está armado el código y cómo se configura
    ├── migrar.md           # pasar tu base de COLBily 1, 2, 3, 4 o de Finanzas a COLBily 5
    ├── notificaciones.md   # instalar y entender las notificaciones y los cobros automáticos
    └── img/                # logos, colores e imágenes de esta guía
```

---

## 10. Preguntas frecuentes

**¿Cuánto cuesta?** Supabase y Cloudflare tienen planes gratis que alcanzan de sobra
para uso personal.

**¿Puedo usar la misma base en el celular y en el computador?** Sí: en cada uno pegas la
misma llave pública y entras con tu cuenta.

**¿La llave pública es un secreto?** Ya no: con esta versión, la llave sola no abre nada.
Igual no hay por qué publicarla. Si quieres cambiarla, en Supabase › *API Keys* generas
otra y la pegas en la app (*Ajustes › Desconectar* y conectar otra vez).

**Olvidé mi contraseña.** En tu Supabase › **SQL Editor** › **New query**, con tu correo y
una contraseña nueva (mínimo 10 caracteres), toca Run:
```sql
select colbily_privado.cambiar_clave('tu@correo.com', 'tu contraseña nueva');
```
Cierra tu sesión en todos los aparatos; tu código de 2 pasos sigue igual.

**Perdí el celular o borré la app de códigos.** En el SQL Editor:
```sql
select colbily_privado.quitar_2fa('tu@correo.com');
```
Entras con tu contraseña y la app te pide configurar otra vez el código de 2 pasos.

**Perdí un aparato con la sesión abierta.** Desde otro aparato: *Ajustes › Cerrar sesión
en todos mis aparatos*. O en el SQL Editor: `select colbily_privado.cerrar_sesiones('tu@correo.com');`

**Quiero empezar de cero con otra cuenta.** En Supabase › *Authentication › Users* borra
la cuenta (tus datos quedan), corre `select colbily_privado.nuevo_codigo();` y crea la
cuenta nueva con ese código.

**¿Puedo compartir mi app con mi familia?** La base tiene **un solo dueño**. Cada persona
debería tener su propio proyecto de Supabase. Si comparten la cuenta, comparten los datos.

**Corrí el SQL y salió un error.** Revisa que el proyecto sea nuevo y que hayas pegado
**todo** el archivo (empieza con `-- COLBily 5 · instalación de la base` y termina con el
código de instalación). Si el proyecto ya tenía tablas, crea uno nuevo.

**La app dice "Tu base está vacía".** La llave es correcta pero falta el paso 2.

**Al crear la cuenta dice "El código de instalación no coincide".** Cópialo otra vez de
*Results* (o saca uno nuevo con `select colbily_privado.nuevo_codigo();`).

**Al crear la cuenta dice que Supabase no pudo mandar el correo.** Apaga *Confirm email*
(paso 3) o usa el correo de tu cuenta de Supabase.

**Cambié de celular.** Abre COLBily, pega otra vez tu llave pública y entra con tu cuenta.
Si el código de 2 pasos estaba solo en el celular viejo, primero quítalo (ver arriba).

---

<p align="center"><sub>COLBily · Toda tu plata en un solo lugar.</sub></p>
