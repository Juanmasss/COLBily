-- ---------- la app la llama ya con la sesión abierta: confirma que la base es de COLBily y cuánto se ha anotado
create or replace function public.colbily_info()
returns jsonb
language sql stable set search_path = public as $$
  select jsonb_build_object(
    'app', 'COLBily',
    'version', 5,
    'cuentas', (select count(*) from cuentas where borrada_en is null),
    'movimientos', (select count(*) from movimientos where not historico),
    'primer_movimiento', (select min(fecha) from movimientos where not historico));
$$;
revoke all on function public.colbily_info() from anon, public;
grant execute on function public.colbily_info() to authenticated;

-- =====================================================================
--  TU CÓDIGO DE INSTALACIÓN
--  Sale aquí abajo, en Results. Cópialo: COLBily te lo pide UNA vez, cuando
--  creas tu cuenta. Si lo pierdes antes de crearla, corre:
--      select colbily_privado.nuevo_codigo();
-- =====================================================================
select case when exists (select 1 from colbily_privado.dueno)
            then 'Esta base ya tiene cuenta dueña: entra a COLBily con tu correo, tu contraseña y tu código de 2 pasos.'
            else colbily_privado.nuevo_codigo() end
       as "Tu código de instalación (cópialo)";
