# Pasar tu base a COLBily 5

Para quien ya tiene datos: una base de **COLBily 2**, **COLBily 1** o de la app **Finanzas**
(la original).

## Si ya tienes COLBily 2, 3 o 4

Es corto: en Supabase › *SQL Editor › New query* pega **todo**
[`sql/actualizar.sql`](../sql/actualizar.sql) y toca **Run**. Al final dice *Esta base ya
tiene cuenta dueña*: recarga COLBily y entra como siempre. (La app te avisa en Cartera
cuando le falta, con un botón para copiar el SQL.)

Agrega las notificaciones, los cobros que se marcan solos y los días del 1 al 31 (y, si venías
de antes, los préstamos, pagar con varias carteras, los intereses automáticos y contar
monedas). Para que lleguen las notificaciones, después instala la función de Supabase:
[notificaciones.md](notificaciones.md). No borra ni
cambia movimientos, cuentas, saldos, billetes ni cobros, y tu cuenta y tu código de 2 pasos
siguen iguales. Se probó con una base de COLBily 2 de 570 movimientos: tablas, saldos y todos
los resultados de Datos, categorías y buscador dieron idénticos antes y después.

El resto de esta guía es para pasar de **COLBily 1** o de **Finanzas**.
Tus movimientos, cuentas, tarjetas, categorías, bolsillos y cobros **se quedan donde
están**: no hay que copiar nada a otra base.

## Antes de empezar

**1. Qué cambia.** Después de migrar, la base **solo** le muestra datos a tu cuenta (correo,
contraseña y código de 2 pasos). Eso significa que:

- La app vieja (la de Finanzas, o COLBily 1) **deja de entrar**: entraba solo con la llave pública.
- Cualquier **atajo** (por ejemplo un atajo del iPhone) o script que anote con la llave
  pública **deja de funcionar**.
- Desde ese momento entras por COLBily: en [colbily.com](https://colbily.com) o en tu propio servidor.

**2. Haz una copia.** Cualquiera de estas:
- Descarga tus movimientos en Excel desde tu app actual (*Ajustes › Descargar … todos*).
- Toma una foto de tus saldos de hoy, para comparar después.
- En Supabase › *Database › Backups* revisa que haya una copia reciente (en el plan gratis
  Supabase guarda copias diarias, pero no se pueden descargar).

**3. Ten a mano** tu app de códigos de 2 pasos (Google Authenticator, Microsoft
Authenticator, 1Password…).

## Los pasos

1. **Ajusta Supabase** (Authentication › Sign In / Providers › Email): apaga *Confirm email*
   (o usa el mismo correo de tu cuenta de Supabase) y pon *Minimum password length* en 10.
2. **Corre el SQL** en *SQL Editor › New query*: pega todo el archivo y toca **Run**.

   | Tu base es de… | Archivo |
   |---|---|
   | COLBily 1 | [`sql/actualizar.sql`](../sql/actualizar.sql) |
   | La app Finanzas | [`sql/migrar-a-colbily.sql`](../sql/migrar-a-colbily.sql) |

   Abajo, en **Results**, sale **tu código de instalación**. Cópialo.
   > Si sale *A esta base le falta la tabla …*, tu base es de una versión vieja de Finanzas:
   > primero ponla al día con el SQL de esa app.
3. **Abre COLBily** y conecta tu base con tu **llave pública** (la misma de siempre).
4. **Crea tu cuenta**: correo, contraseña (mínimo 10, con letras y números) y el código de instalación.
5. **Activa el código de 2 pasos** con tu app de códigos.
6. **Revisa**: tus saldos, tus movimientos del mes y una búsqueda. Tienen que estar iguales
   a la foto del paso de la copia.

Si tu base es de Finanzas, COLBily la marca con el tutorial ya visto (lo repites en
*Ajustes › Ver el tutorial otra vez*). Tus colores y tu estilo se quedan. La app se llama
**COLBily**; si quieres tu propio nombre y logo, activa **Business** en *Ajustes*.

## Qué hace el SQL (y qué no)

- ✅ Agrega la tabla `movimiento_partes` y actualiza las funciones de Datos, categorías y
  buscador para los **movimientos divididos**. Sin partes, dan exactamente lo mismo que antes.
- ✅ Pone la **seguridad**: el dueño, el código de instalación, las reglas de "solo el dueño
  con 2 pasos" en **todas** las tablas, y quita los permisos de la llave pública.
- ✅ (Finanzas) Agrega las columnas de configuración de COLBily (`edicion`, `onboarding`, …).
- ✅ Agrega lo de COLBily 3: `movimientos.pago_grupo` (pago con varias carteras), los
  intereses de las cuentas (`cuentas.interes_*`, `intereses_liq`) y las monedas
  (`config.contar_monedas`, `cuentas.guarda_monedas`, `monedero_inicial`). Todo apagado
  hasta que lo actives en la app.
- ❌ **No** borra ni cambia movimientos, cuentas, saldos, billetes, categorías, bolsillos ni cobros.
- Se puede correr otra vez sin problema: si ya tienes cuenta, al final solo dice
  *Esta base ya tiene cuenta dueña*.

Antes de publicarlo, este SQL se probó con una base de ejemplo de 570 movimientos: las
tablas, los saldos y todos los resultados de Datos, categorías y buscador dieron
idénticos antes y después.

## Si algo sale mal

- **"El código de instalación no coincide"** → cópialo otra vez de *Results*, o en el SQL
  Editor corre `select colbily_privado.nuevo_codigo();` y usa el nuevo.
- **"Esta base ya tiene cuenta"** → ya creaste la cuenta: toca *Entrar*.
- **No te llega el correo de confirmación** → apaga *Confirm email* (paso 1), o en
  *Authentication › Users* abre tu usuario y confírmalo.
- **Los saldos no se ven** → revisa que entraste con el código de 2 pasos (en *Ajustes* dice
  *código de 2 pasos activo*). Con la contraseña sola la base no muestra nada.

### Volver a abrir la base (no recomendado)

Solo si necesitas que una app vieja vuelva a entrar mientras tanto. **Esto deja tu base
abierta para cualquiera que tenga la llave pública.** En el SQL Editor:

```sql
do $$
declare t record;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('create policy abierta_temporal on public.%I for all to anon using (true) with check (true)', t.tablename);
    execute format('grant select, insert, update, delete on public.%I to anon', t.tablename);
  end loop;
end $$;
grant execute on all functions in schema public to anon;
```

Para cerrarla otra vez, corre de nuevo `sql/actualizar.sql`: quita esas políticas y
los permisos (tu cuenta sigue igual).
