-- =====================================================================
--  COLBILY 2 · SEGURIDAD: INICIO DE SESIÓN CON CORREO, CONTRASEÑA Y 2 PASOS
--
--  Cómo queda la base:
--  · La llave pública (anon/publishable) ya NO lee ni escribe nada. Lo único
--    que puede hacer es preguntar colbily_estado() (si la base es de COLBily
--    y si ya tiene dueño), para que la app sepa qué pantalla mostrar.
--  · La base tiene UN dueño: la primera cuenta que se crea con el CÓDIGO DE
--    INSTALACIÓN (sale al final de este SQL). Después nadie más se puede
--    registrar, ni desde la app ni desde ningún otro lado.
--  · Todas las tablas: solo el dueño, y solo con una sesión que ya pasó el
--    código de 2 pasos (aal2). Con solo la contraseña no se ve nada.
--  · Las vistas y funciones respetan esas reglas (security invoker).
--  · Lo privado (dueño, código) vive en el esquema colbily_privado, que la API
--    no publica.
--  Se puede correr varias veces. No borra ni cambia tus movimientos.
--  OJO: reemplaza TODAS las políticas de las tablas del esquema public.
-- =====================================================================
create extension if not exists pgcrypto with schema extensions;

create schema if not exists colbily_privado;
revoke all on schema colbily_privado from public, anon, authenticated;

create table if not exists colbily_privado.dueno (
  id      smallint primary key default 1 check (id = 1),          -- una sola fila: un solo dueño
  user_id uuid not null unique references auth.users(id) on delete cascade,
  desde   timestamptz not null default now()
);
create table if not exists colbily_privado.instalacion (
  id          smallint primary key default 1 check (id = 1),
  codigo_hash text,                       -- sha256 del código; null = no hay código pendiente
  creado      timestamptz,
  usado       timestamptz
);
alter table colbily_privado.dueno       enable row level security;
alter table colbily_privado.instalacion enable row level security;
revoke all on all tables in schema colbily_privado from public, anon, authenticated;

-- ---------- ¿quien pide es el dueño, con sesión de 2 pasos? (lo usan todas las políticas)
create or replace function public.colbily_es_dueno()
returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
     and exists (select 1 from colbily_privado.dueno d where d.user_id = auth.uid());
$$;

-- ---------- lo único que la llave pública puede preguntar
create or replace function public.colbily_estado()
returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'app', 'COLBily',
    'version', 2,
    'tiene_dueno', exists (select 1 from colbily_privado.dueno),
    'codigo_listo', exists (select 1 from colbily_privado.instalacion where codigo_hash is not null));
$$;

-- ---------- registro: solo con el código de instalación, y solo si todavía no hay dueño
create or replace function colbily_privado.antes_de_registrar()
returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_cod text; v_hash text;
begin
  if exists (select 1 from colbily_privado.dueno) then
    raise exception 'COLBily: esta base ya tiene dueño; no se pueden crear más cuentas';
  end if;
  v_cod := upper(regexp_replace(coalesce(new.raw_user_meta_data ->> 'codigo_instalacion', ''), '[^A-Za-z0-9]', '', 'g'));
  select i.codigo_hash into v_hash from colbily_privado.instalacion i where i.id = 1;
  if v_hash is null or v_cod = '' or encode(sha256(convert_to(v_cod, 'UTF8')), 'hex') <> v_hash then
    raise exception 'COLBily: código de instalación incorrecto';
  end if;
  new.raw_user_meta_data := coalesce(new.raw_user_meta_data, '{}'::jsonb) - 'codigo_instalacion';   -- no se guarda
  return new;
end;
$$;
create or replace function colbily_privado.al_registrar()
returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into colbily_privado.dueno (id, user_id) values (1, new.id);        -- si dos llegan a la vez, el segundo falla
  update colbily_privado.instalacion set codigo_hash = null, usado = now() where id = 1;   -- el código ya no sirve
  return null;
end;
$$;
-- el código no se queda guardado en la cuenta (Supabase copia los datos del registro en dos lugares)
create or replace function colbily_privado.quitar_codigo()
returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'identities' then
    new.identity_data := new.identity_data - 'codigo_instalacion';
  else
    new.raw_user_meta_data := new.raw_user_meta_data - 'codigo_instalacion';
  end if;
  return new;
end;
$$;
drop trigger if exists colbily_quitar_codigo on auth.users;
create trigger colbily_quitar_codigo before update on auth.users
  for each row when ((new.raw_user_meta_data ->> 'codigo_instalacion') is not null)
  execute function colbily_privado.quitar_codigo();
do $$
begin
  drop trigger if exists colbily_quitar_codigo on auth.identities;
  create trigger colbily_quitar_codigo before insert or update on auth.identities
    for each row when ((new.identity_data ->> 'codigo_instalacion') is not null)
    execute function colbily_privado.quitar_codigo();
exception when insufficient_privilege then
  raise notice 'No se pudo poner el trigger en auth.identities (no pasa nada: el código ya no sirve después de usarlo).';
end $$;
drop trigger if exists colbily_antes_de_registrar on auth.users;
create trigger colbily_antes_de_registrar before insert on auth.users
  for each row execute function colbily_privado.antes_de_registrar();
drop trigger if exists colbily_al_registrar on auth.users;
create trigger colbily_al_registrar after insert on auth.users
  for each row execute function colbily_privado.al_registrar();

-- ---------- herramientas para ti, desde el SQL Editor de Supabase (la app no las puede llamar)
-- un código de instalación nuevo (el anterior deja de servir)
create or replace function colbily_privado.nuevo_codigo()
returns text
language plpgsql set search_path = '' as $$
declare
  a text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';     -- 32 letras y números, sin I, O, 0 ni 1
  b bytea := extensions.gen_random_bytes(16);
  c text := '';
begin
  if exists (select 1 from colbily_privado.dueno) then
    raise exception 'Esta base ya tiene cuenta dueña. Para empezar con otra, primero borra la actual en Authentication › Users.';
  end if;
  for i in 0..15 loop c := c || substr(a, get_byte(b, i) % 32 + 1, 1); end loop;
  insert into colbily_privado.instalacion (id, codigo_hash, creado, usado)
  values (1, encode(sha256(convert_to(c, 'UTF8')), 'hex'), now(), null)
  on conflict (id) do update set codigo_hash = excluded.codigo_hash, creado = now(), usado = null;
  return substr(c, 1, 4) || '-' || substr(c, 5, 4) || '-' || substr(c, 9, 4) || '-' || substr(c, 13, 4);
end;
$$;
-- perdiste el celular del código de 2 pasos: quita el 2FA (lo vuelves a configurar al entrar)
create or replace function colbily_privado.quitar_2fa(p_correo text)
returns text
language plpgsql set search_path = '' as $$
declare v uuid;
begin
  select u.id into v from auth.users u where lower(u.email) = lower(btrim(p_correo));
  if v is null then raise exception 'No hay ninguna cuenta con el correo %', p_correo; end if;
  delete from auth.mfa_factors where user_id = v;
  delete from auth.sessions where user_id = v;            -- y cierra la sesión en todos los aparatos
  return 'Listo. Entra con tu correo y contraseña: la app te pide configurar otra vez el código de 2 pasos.';
end;
$$;
-- olvidaste la contraseña: pon una nueva (mínimo 10 caracteres)
create or replace function colbily_privado.cambiar_clave(p_correo text, p_clave text)
returns text
language plpgsql set search_path = '' as $$
declare v uuid;
begin
  if length(coalesce(p_clave, '')) < 10 then raise exception 'La contraseña tiene que tener mínimo 10 caracteres'; end if;
  select u.id into v from auth.users u where lower(u.email) = lower(btrim(p_correo));
  if v is null then raise exception 'No hay ninguna cuenta con el correo %', p_correo; end if;
  update auth.users set encrypted_password = extensions.crypt(p_clave, extensions.gen_salt('bf', 10)), updated_at = now()
   where id = v;
  delete from auth.sessions where user_id = v;            -- cierra la sesión en todos los aparatos
  return 'Listo. Entra con la contraseña nueva (y tu código de 2 pasos).';
end;
$$;
-- cerrar la sesión en todos los aparatos (por si perdiste uno)
create or replace function colbily_privado.cerrar_sesiones(p_correo text)
returns text
language plpgsql set search_path = '' as $$
declare v uuid; n int;
begin
  select u.id into v from auth.users u where lower(u.email) = lower(btrim(p_correo));
  if v is null then raise exception 'No hay ninguna cuenta con el correo %', p_correo; end if;
  delete from auth.sessions where user_id = v;
  get diagnostics n = row_count;
  return format('Listo: se cerraron %s sesiones. Las llaves de acceso que ya estaban abiertas vencen en máximo 1 hora.', n);
end;
$$;
revoke all on all functions in schema colbily_privado from public, anon, authenticated;

-- ---------- todas las tablas: solo el dueño con 2 pasos (se quitan las políticas abiertas de antes)
do $$
declare t record; p record;
begin
  for t in select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'public' and c.relkind in ('r', 'p') and pg_has_role(c.relowner, 'MEMBER')
              and not exists (select 1 from pg_depend d where d.objid = c.oid and d.deptype = 'e') loop
    execute format('alter table public.%I enable row level security', t.relname);
    for p in select policyname from pg_policies where schemaname = 'public' and tablename = t.relname loop
      execute format('drop policy %I on public.%I', p.policyname, t.relname);
    end loop;
    execute format('create policy colbily_solo_dueno on public.%I for all to authenticated '
                   'using ((select public.colbily_es_dueno())) with check ((select public.colbily_es_dueno()))', t.relname);
  end loop;
end $$;

-- ---------- vistas y funciones: con los permisos de quien pide (así también respetan las políticas)
do $$
declare v record; f record;
begin
  for v in select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'public' and c.relkind = 'v' and pg_has_role(c.relowner, 'MEMBER')
              and not exists (select 1 from pg_depend d where d.objid = c.oid and d.deptype = 'e') loop
    execute format('alter view public.%I set (security_invoker = true)', v.relname);
  end loop;
  for f in select p.oid::regprocedure as firma from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.prosecdef and pg_has_role(p.proowner, 'MEMBER')
              and p.proname not in ('colbily_es_dueno', 'colbily_estado')
              and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e') loop
    execute format('alter function %s security invoker', f.firma);
  end loop;
end $$;

-- ---------- permisos: la llave pública no toca nada; la sesión del dueño sí (y las políticas deciden)
revoke all on all tables    in schema public from anon, public;
revoke all on all sequences in schema public from anon, public;
revoke all on all functions in schema public from anon, public;
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant execute on all functions in schema public to authenticated;
revoke all on function public.colbily_es_dueno() from anon, public;
grant execute on function public.colbily_estado() to anon, authenticated;
-- lo que se cree después en esta base tampoco queda abierto para la llave pública
alter default privileges in schema public revoke all on tables    from anon;
alter default privileges in schema public revoke all on sequences from anon;
alter default privileges in schema public revoke all on functions from anon;
alter default privileges revoke execute on functions from public;
