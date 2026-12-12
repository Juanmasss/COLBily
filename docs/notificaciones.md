# Notificaciones y cobros automáticos (COLBily 5)

COLBily puede mandarte notificaciones al celular o al computador **aunque la app esté
cerrada**: tus recordatorios con nota (ej. “Pagar la moto”, el último día de cada mes, con
el link y el número del crédito) y los avisos de la app (la tarjeta, cobros, préstamos,
resumen del mes, anotar, seguridad). También puede **marcar solo** un cobro o un pago de
Cobros su día, a su hora (ej. la nómina del 15).

## Cómo funciona

```
tu base (Supabase)                                      tus aparatos
┌──────────────────────────────────────┐
│ cron cada 5 minutos                  │
│  · marca los cobros automáticos      │
│  · revisa qué avisos tocan           │   hay algo    ┌─────────────────────┐   push   📱 💻
│    (avisos_revisar)                  │ ───────────▶ │ función              │ ───────▶ (los que
│  · los deja en aviso_envios          │              │ colbily-avisos       │          activaste)
└──────────────────────────────────────┘              └─────────────────────┘
```

- **La base** decide qué toca y cuándo (`sql/fuente/17_avisos.sql`). El cron corre
  `colbily_privado.tic()` cada 5 minutos con `pg_cron`.
- **La función `colbily-avisos`** (Edge Function de Supabase, en
  `supabase/functions/colbily-avisos/index.ts`) manda las notificaciones con *Web Push*.
  La base la despierta con `pg_net` solo cuando hay algo que mandar.
- **La app** guarda cada aparato que activas (`push_suscripciones`) y tiene un
  *service worker* (`sw.js`) que muestra la notificación y abre la app al tocarla.

Las llaves de las notificaciones (VAPID) las crea la función la primera vez y se guardan en
el esquema privado de tu base (`colbily_privado.push`), que la API no publica. No hay que
configurar secretos.

## Instalarla (una vez)

1. **Pon tu base en COLBily 5:** si la instalaste antes, corre `sql/actualizar.sql` en el
   SQL Editor de Supabase (no borra nada). Prende `pg_cron` y `pg_net` solo; si tu
   proyecto no lo deja, préndelos en **Database › Extensions** y córrelo otra vez.
2. **Sube la función `colbily-avisos`.** Cualquiera de las dos:
   - **Desde el navegador:** Supabase › **Edge Functions** › **Deploy a new function** ›
     **Via Editor**. Nombre: `colbily-avisos`. Pega todo
     `supabase/functions/colbily-avisos/index.ts` y toca **Deploy**. Luego en la función,
     **Details** › apaga **Verify JWT with legacy secret** (*Enforce JWT verification*) y guarda.
     La función revisa ella misma quién la llama.
   - **Con la terminal:** `supabase functions deploy colbily-avisos --no-verify-jwt`
3. **Actívalas en tu celular:** COLBily › **Ajustes › Notificaciones** ›
   **🔔 Activar en este aparato** › **Permitir**. Toca **Probar**.
   - **iPhone:** primero agrega COLBily a la pantalla de inicio (Safari › Compartir ›
     **Agregar a inicio**), ábrela desde ese ícono y actívalas ahí. Necesita iOS 16.4 o más.
   - Cada aparato se activa aparte.

La primera vez que tocas **Activar**, la función crea sus llaves y deja el cron listo.

## Los avisos

| Aviso | Cuándo | Se edita |
|---|---|---|
| **Tus recordatorios** | cada mes (día 1–31 o el último), cada semana, cada día o una vez, a su hora | título, nota, cuándo, hora, repetir |
| **Pago de la tarjeta** | N días antes del *día límite de pago* de cada tarjeta, si debes algo del corte | días antes, hora, repetir |
| **Cobros y pagos del mes** | desde el día de cada cobro/pago que no está marcado, uno al día por lista | hora |
| **Préstamos** | el día de cada cuota; y una vez por semana si alguien lleva N días debiéndote | días, hora |
| **Cobros automáticos** | cuando algo se marcó solo | — |
| **Resumen del mes** | el último día del mes: gastos, ingresos e intereses | hora |
| **Anotar** (apagado) | en la noche, si ese día no anotaste nada | hora |
| **Seguridad** | cuando alguien entra a tu cuenta (sesión nueva) | — |

**Repetir hasta que esté listo:** un recordatorio (o el de la tarjeta) puede repetirse cada
15 min, 30 min, 1 h, 2 h, 4 h o cada día, entre su hora y las 10 de la noche. Al tocar la
notificación se abre la app con el título, la nota línea por línea (los links se abren, cada
línea se copia) y el botón **Listo**: ya no se repite. Los que no están listos salen también
en Cartera.

## Cobros automáticos (“Marcar solo”)

En Cobros, al editar un cobro o un pago: **⚡ Marcar solo**, la cuenta y la hora. Su día es
el del grupo (o el suyo si no tiene grupo con día). Ese día, a esa hora, queda marcado el mes
y se anota el movimiento, igual que si lo marcaras tú. Si un mes fue distinto, edita o borra
el movimiento: **no se vuelve a crear** (queda registrado en `cobro_auto_hechos`). Solo con
cuentas virtuales, y tarjetas para los pagos (el efectivo pide billetes). Si la base no tiene
cron, se marcan al abrir la app.

## Días del 1 al 31

Los grupos de Cobros, los cobros, los recordatorios y el día de pago de la tarjeta van del 1
al 31. Si el mes no tiene ese día, se toma el último (`colbily_dia_en()`): el 31 en febrero
es el 28 (o el 29), en abril el 30. Por eso el 31 se llama **Último día del mes**.

## Si algo no llega

- **Ajustes › Notificaciones** dice *Apagadas* o *Bloqueadas*: actívalas o da permiso en los
  ajustes del celular (Notificaciones › COLBily).
- Dice que **falta la función**: haz el paso 2.
- En el SQL Editor:
  `select * from cron.job_run_details order by start_time desc limit 5;` (¿corre el cron?) y
  `select status_code, content from net._http_response order by id desc limit 5;`
  (¿qué respondió la función?).
- Supabase › Edge Functions › colbily-avisos › **Logs**.
- Si un aparato ya no existe (desinstalaste la app), la función lo quita sola.
