#!/usr/bin/env python3
"""COLBily · arma los tres SQL de sql/ a partir de las piezas de sql/fuente/.
   Uso:  python herramientas/armar_sql.py
   Si cambias algo de la base, cámbialo en la pieza que toca (sql/fuente/) y corre esto:
   sql/instalar.sql          proyecto nuevo de Supabase (base en blanco + divididos + v3 + préstamos + avisos + seguridad)
   sql/actualizar.sql        una base de COLBily 1, 2, 3 o 4 que ya tiene datos (la deja en COLBily 5)
   sql/migrar-a-colbily.sql  una base de "Finanzas" (la app original) que pasa a COLBily sin perder nada
"""
import pathlib, sys
APP = pathlib.Path(__file__).resolve().parent.parent
AQUI = APP / 'sql' / 'fuente'
SALIDA = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else APP / 'sql'
leer = lambda n: (AQUI / n).read_text(encoding='utf-8')

base = leer('00_base_v1.sql').replace('\r\n', '\n')
div, v3, seg, fin, marca = (leer('10_divididos.sql'), leer('15_v3.sql'), leer('20_seguridad.sql'),
                            leer('30_final.sql'), leer('05_marca.sql'))
div = div + '\n' + v3 + '\n' + leer('16_prestamos.sql') + '\n' + leer('17_avisos.sql')   # COLBily 3, 4 y 5 van después de los divididos (reemplazan algunas funciones)

# ---------- instalar.sql ----------
CAB_INSTALAR = """-- =====================================================================
--  COLBily 5 · instalación de la base (Supabase)
--  Toda tu plata en un solo lugar.
--
--  Cómo se usa:
--    1. Crea un proyecto NUEVO en supabase.com.
--    2. Abre SQL Editor → New query, pega TODO este archivo y toca Run.
--    3. Abajo, en Results, sale TU CÓDIGO DE INSTALACIÓN (ej. K7QM-2XPA-9RDT-4HWN).
--       Cópialo: COLBily te lo pide una sola vez, cuando creas tu cuenta.
--  Se corre una sola vez, en una base vacía. Si lo corres otra vez en una base
--  que ya tiene COLBily, falla al principio y no cambia nada (tus datos quedan iguales).
--
--  Seguridad (sección SEGURIDAD, al final): la llave pública no lee ni escribe
--  nada; solo entra la cuenta dueña, con contraseña y código de 2 pasos.
-- =====================================================================
"""
ini = base.index('-- ---------------------------------------------------------------------\n--  MOVIMIENTOS')
cuerpo = base[ini:]
viejo_rls = """--  RLS
--  ⚠️ Políticas abiertas: cualquiera con la llave anon puede leer y
--     escribir. Es aceptable solo si el repo y el sitio son privados.
--     Cada persona usa su propio proyecto de Supabase y su llave queda solo en su aparato.
"""
assert viejo_rls in cuerpo
cuerpo = cuerpo.replace(viejo_rls, """--  RLS
--  Políticas provisionales mientras se instala: al final de este archivo
--  (SEGURIDAD) se cambian por "solo la cuenta dueña, con 2 pasos".
""")
fin_viejo = cuerpo.index('-- permisos para la llave pública (anon) de este proyecto')
cuerpo = cuerpo[:fin_viejo].rstrip() + '\n'
assert 'grant execute on all functions in schema public to anon' not in cuerpo
instalar = CAB_INSTALAR + '\n' + cuerpo + '\n' + div + '\n' + seg + '\n' + fin

# ---------- actualizar.sql ----------
CAB_ACT = """-- =====================================================================
--  COLBily · actualizar una base de COLBily 1, 2, 3 o 4 a COLBily 5
--  Para quien ya instaló COLBily antes y tiene datos. NO borra nada.
--  Agrega (lo que le falte a tu base):
--    · movimientos divididos en varias categorías            (COLBily 2)
--    · inicio de sesión con correo, contraseña y 2 pasos      (COLBily 2)
--    · un pago con varias carteras, intereses automáticos
--      de las cuentas que rinden y contar monedas             (COLBily 3)
--    · préstamos: a quién le prestaste y cuánto te debe       (COLBily 4)
--    · días del 1 al 31, cobros automáticos y notificaciones  (COLBily 5)
--
--  Cómo se usa:
--    1. Supabase › SQL Editor › New query: pega TODO este archivo y toca Run.
--    2. Si tu base era de COLBily 1: abajo, en Results, sale TU CÓDIGO DE
--       INSTALACIÓN. Cópialo y crea tu cuenta en COLBily con él.
--       Si ya tenías COLBily 2, 3 o 4: dice que la base ya tiene cuenta. Entra como siempre.
--  Se puede correr varias veces.
-- =====================================================================
do $$
begin
  if to_regclass('public.movimientos') is null or to_regclass('public.cuentas') is null
     or to_regprocedure('public.colbily_info()') is null then
    raise exception 'Esta base no tiene COLBily. Para una base nueva usa sql/instalar.sql; para la app Finanzas, sql/migrar-a-colbily.sql';
  end if;
end $$;
"""
actualizar = CAB_ACT + '\n' + div + '\n' + seg + '\n' + fin

# ---------- migrar-a-colbily.sql ----------
CAB_MIG = """-- =====================================================================
--  COLBily · pasar una base de la app "Finanzas" (la original) a COLBily 5
--  NO borra ni cambia tus movimientos, cuentas, categorías, bolsillos ni cobros.
--  Lee primero docs/migrar.md: después de correrlo, la app vieja y cualquier
--  atajo que use la llave pública dejan de entrar (eso es justo lo que lo
--  hace seguro). Entras por COLBily con tu cuenta.
--
--  Cómo se usa:
--    1. Haz una copia: Database › Backups, o descarga tus movimientos en Excel.
--    2. Supabase › SQL Editor › New query: pega TODO este archivo y toca Run.
--    3. Abajo, en Results, sale TU CÓDIGO DE INSTALACIÓN. Cópialo.
--    4. Abre COLBily, conecta esta base y crea tu cuenta con ese código.
--  Se puede correr varias veces.
-- =====================================================================
do $$
declare t text;
begin
  foreach t in array array['movimientos', 'cuentas', 'categorias', 'config', 'bolsillos', 'bolsillo_movs',
                           'cobro_listas', 'cobro_grupos', 'personas', 'servicios_persona', 'pagos_suscripcion',
                           'billetera_inicial', 'saldos_iniciales', 'saldos_apertura'] loop
    if to_regclass('public.' || t) is null then
      raise exception 'A esta base le falta la tabla %: primero ponla al día con el SQL de la app Finanzas', t;
    end if;
  end loop;
end $$;
"""
migrar = CAB_MIG + '\n' + marca + '\n' + div + '\n' + seg + '\n' + fin

SALIDA.mkdir(parents=True, exist_ok=True)
viejo = SALIDA / 'actualizar-a-v2.sql'          # se llamaba así hasta COLBily 2
if viejo.exists(): viejo.unlink()
for nombre, txt in [('instalar.sql', instalar), ('actualizar.sql', actualizar), ('migrar-a-colbily.sql', migrar)]:
    (SALIDA / nombre).write_text(txt.rstrip() + '\n', encoding='utf-8')
    print(f'{nombre}: {txt.count(chr(10))} líneas')
