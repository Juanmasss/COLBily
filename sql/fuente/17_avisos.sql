-- =====================================================================
--  COLBILY 5 · DÍAS DEL MES, COBROS AUTOMÁTICOS Y NOTIFICACIONES
--  1. Días del 1 al 31: los cobros y los grupos ya no se quedan en el 28.
--     El día se ajusta al mes: el 31 en febrero es el 28 (o el 29), en abril
--     el 30. Por eso el 31 es "el último día del mes".
--  2. Cobros automáticos: un cobro o un pago de Cobros (ej. la nómina del 15,
--     la cuota de la moto) se puede marcar solo, su día, a la hora que digas,
--     en la cuenta que digas. Queda su movimiento, como si lo marcaras tú.
--     Si borras ese movimiento o desmarcas el mes, NO se vuelve a crear.
--  3. Notificaciones (avisos): recordatorios tuyos con nota (ej. "Pagar la
--     moto" el último día de cada mes, con el link y el número del crédito)
--     que se repiten cada cuanto digas hasta que los marques listos, y avisos
--     de la app: la tarjeta antes del día de pago, cobros pendientes, cuotas
--     de préstamos, resumen del mes, anotar, seguridad y cobros automáticos.
--     Las manda la función colbily-avisos de Supabase (docs/notificaciones.md).
--  Borrar un aviso, un recordatorio o un cobro automático nunca borra movimientos.
--  Se puede correr varias veces: no borra ni cambia lo que ya está anotado.
-- =====================================================================

-- ---------- 1. días del 1 al 31
alter table public.personas     drop constraint if exists personas_dia_cobro_check;
alter table public.personas     add  constraint personas_dia_cobro_check check (dia_cobro between 1 and 31);
alter table public.cobro_grupos drop constraint if exists cobro_grupos_dia_check;
alter table public.cobro_grupos add  constraint cobro_grupos_dia_check check (dia between 1 and 31);

-- el día p_dia del mes de p_mes, sin pasarse del último día de ese mes (31 = el último)
create or replace function public.colbily_dia_en(p_mes date, p_dia int)
returns date language sql immutable set search_path = public as $$
  select (date_trunc('month', p_mes)::date
          + (least(greatest(coalesce(p_dia, 1), 1),
                   extract(day from date_trunc('month', p_mes) + interval '1 month' - interval '1 day')::int) - 1));
$$;

-- "diciembre" (o "diciembre 2027" si no es este año)
create or replace function public.colbily_mes_nombre(p_mes date)
returns text language sql stable set search_path = public as $$
  select (array['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre',
                'octubre','noviembre','diciembre'])[extract(month from p_mes)::int]
         || case when extract(year from p_mes) <> extract(year from (now() at time zone 'America/Bogota'))
                 then ' ' || extract(year from p_mes)::int else '' end;
$$;

-- $1.019.916,64 (los centavos solo si hay)
create or replace function public.colbily_pesos(p numeric)
returns text language sql immutable set search_path = public as $$
  select case when p < 0 then '-$' else '$' end
         || replace(to_char(trunc(abs(coalesce(p, 0))), 'FM999,999,999,990'), ',', '.')
         || case when round(abs(coalesce(p, 0)) - trunc(abs(coalesce(p, 0))), 2) > 0
                 then ',' || lpad((round((abs(p) - trunc(abs(p))) * 100))::int::text, 2, '0') else '' end;
$$;

-- guardar una persona o un pago de Cobros (igual que antes, ahora con días hasta el 31)
create or replace function public.guardar_persona(
  p_id uuid, p_nombre text, p_dia int, p_desde date, p_servicios jsonb)
returns uuid
language plpgsql set search_path = public as $$
declare
  v_id     uuid := p_id;
  v_desde  date := date_trunc('month', coalesce(p_desde, current_date))::date;
  v_dia    int  := least(greatest(coalesce(p_dia, 1), 1), 31);
  v_actual jsonb;
  v_nuevo  jsonb;
  v_hasta  date;
begin
  if btrim(coalesce(p_nombre, '')) = '' then raise exception 'Ponle un nombre'; end if;
  if v_id is null then
    insert into personas (nombre, dia_cobro, desde_mes, orden)
    values (btrim(p_nombre), v_dia, v_desde, coalesce((select max(orden) from personas), 0) + 1)
    returning id into v_id;
  else
    update personas set nombre = btrim(p_nombre), dia_cobro = v_dia where id = v_id;
    if not found then raise exception 'Esa persona ya no existe'; end if;
  end if;

  select coalesce(jsonb_agg(jsonb_build_object('s', s.servicio, 'm', s.monto::numeric)
                            order by s.servicio, s.monto), '[]'::jsonb)
    into v_actual
  from servicios_persona s
  where s.persona_id = v_id and s.desde_mes <= v_desde and (s.hasta_mes is null or s.hasta_mes > v_desde);

  select coalesce(jsonb_agg(jsonb_build_object('s', x.s, 'm', x.m) order by x.s, x.m), '[]'::jsonb)
    into v_nuevo
  from (select btrim(e->>'servicio') as s, coalesce((e->>'monto')::numeric, 0) as m
        from jsonb_array_elements(coalesce(p_servicios, '[]'::jsonb)) e
        where btrim(coalesce(e->>'servicio', '')) <> '') x;

  if v_actual = v_nuevo then return v_id; end if;

  select min(s.desde_mes) into v_hasta from servicios_persona s
  where s.persona_id = v_id and s.desde_mes > v_desde;
  delete from servicios_persona where persona_id = v_id and desde_mes = v_desde;
  update servicios_persona set hasta_mes = v_desde
  where persona_id = v_id and desde_mes < v_desde and (hasta_mes is null or hasta_mes > v_desde);
  insert into servicios_persona (persona_id, servicio, monto, desde_mes, hasta_mes)
  select v_id, x->>'s', (x->>'m')::numeric, v_desde, v_hasta from jsonb_array_elements(v_nuevo) x;
  return v_id;
end;
$$;

create or replace function public.guardar_grupo(
  p_id uuid, p_lista uuid, p_nombre text, p_dia int, p_miembros uuid[])
returns uuid
language plpgsql set search_path = public as $$
declare v_id uuid := p_id; v_lista uuid := p_lista; v_dia int := case when p_dia between 1 and 31 then p_dia end;
begin
  if btrim(coalesce(p_nombre, '')) = '' then raise exception 'Ponle un nombre al grupo'; end if;
  if v_id is null then
    if v_lista is null then raise exception 'Falta la lista'; end if;
    insert into cobro_grupos (lista_id, nombre, dia, orden)
    values (v_lista, btrim(p_nombre), v_dia,
            coalesce((select max(g.orden) from cobro_grupos g where g.lista_id = v_lista), 0) + 1)
    returning id into v_id;
  else
    update cobro_grupos set nombre = btrim(p_nombre), dia = v_dia
    where id = v_id and borrada_en is null returning lista_id into v_lista;
    if v_lista is null then raise exception 'Ese grupo ya no existe'; end if;
  end if;
  if p_miembros is not null then
    update personas set grupo_id = null where grupo_id = v_id and not (id = any(p_miembros));
    update personas set grupo_id = v_id, dia_cobro = coalesce(v_dia, dia_cobro)
    where id = any(p_miembros) and lista_id = v_lista;
  end if;
  return v_id;
end;
$$;

-- ---------- 2. cobros automáticos
alter table public.personas add column if not exists auto_cuenta text references public.cuentas(id) on update cascade on delete set null;
alter table public.personas add column if not exists auto_hora   time;
alter table public.personas add column if not exists auto_desde  date;
comment on column public.personas.auto_cuenta is 'Si tiene cuenta, el cobro o pago se marca solo su día (a auto_hora) en esa cuenta, desde auto_desde.';

-- cada mes que se marcó solo: así, si borras el movimiento o desmarcas el mes, no se vuelve a crear
create table if not exists public.cobro_auto_hechos (
  id            uuid primary key default gen_random_uuid(),
  persona_id    uuid not null references public.personas(id) on delete cascade,
  mes           date not null,
  fecha         date not null,
  monto         numeric(12,2) not null,
  cuenta        text,
  movimiento_id uuid references public.movimientos(id) on delete set null,
  creado_en     timestamptz not null default now(),
  unique (persona_id, mes)
);
comment on table public.cobro_auto_hechos is 'Los cobros y pagos que se marcaron solos. Borrar el movimiento no borra esto (y no se vuelve a crear).';
alter table public.cobro_auto_hechos enable row level security;

create or replace function public.cobros_auto_ejecutar(p_ahora timestamptz default now())
returns int
language plpgsql set search_path = public as $$
declare
  l   timestamp := p_ahora at time zone 'America/Bogota';
  hoy date := (p_ahora at time zone 'America/Bogota')::date;
  r record; mk date; d date; v uuid; h uuid; total numeric; n int := 0;
begin
  for r in
    select p.id, p.nombre, p.desde_mes, p.baja_mes, p.auto_cuenta, p.auto_desde,
           coalesce(p.auto_hora, time '08:00') as hora, li.tipo as ltipo,
           coalesce(p.categoria, li.categoria, case when li.tipo = 'gasto' then 'Otro' else 'Otro ingreso' end) as cat,
           coalesce(g.dia, p.dia_cobro, 1) as dia
    from personas p
    join cobro_listas li on li.id = p.lista_id and li.borrada_en is null
    join cuentas k on k.id = p.auto_cuenta and k.borrada_en is null
                  and (k.tipo = 'virtual' or (k.tipo = 'tarjeta' and li.tipo = 'gasto'))
    left join cobro_grupos g on g.id = p.grupo_id and g.borrada_en is null and g.lista_id = p.lista_id
    where p.auto_desde is not null
  loop
    -- este mes y, si el aparato estuvo apagado, hasta dos meses atrás (nunca antes de activarlo)
    mk := greatest(date_trunc('month', r.auto_desde)::date, (date_trunc('month', hoy) - interval '2 month')::date);
    while mk <= hoy loop
      d := colbily_dia_en(mk, r.dia);
      if d >= r.auto_desde and (d < hoy or (d = hoy and l::time >= r.hora))
         and (r.desde_mes is null or r.desde_mes <= mk) and (r.baja_mes is null or mk < r.baja_mes)
         and not exists (select 1 from pagos_suscripcion ps where ps.persona_id = r.id and ps.mes = mk)
         and not exists (select 1 from cobro_auto_hechos x where x.persona_id = r.id and x.mes = mk) then
        select coalesce(sum(s.monto), 0) into total from servicios_persona s
        where s.persona_id = r.id and coalesce(s.desde_mes, date '2000-01-01') <= mk and (s.hasta_mes is null or s.hasta_mes > mk);
        if total > 0 then
          h := null;
          insert into cobro_auto_hechos (persona_id, mes, fecha, monto, cuenta, creado_en)
          values (r.id, mk, d, total, r.auto_cuenta, p_ahora) on conflict (persona_id, mes) do nothing returning id into h;
          if h is not null then
            insert into movimientos (cuenta, tipo, monto, categoria, nota, fecha, monedas)
            values (r.auto_cuenta, case when r.ltipo = 'gasto' then 'gasto' else 'ingreso' end, total, r.cat,
                    r.nombre || ' · ' || colbily_mes_nombre(mk), d, 0)
            returning id into v;
            insert into pagos_suscripcion (persona_id, mes, monto, movimiento_id) values (r.id, mk, total, v);
            update cobro_auto_hechos set movimiento_id = v where id = h;
            n := n + 1;
          end if;
        end if;
      end if;
      mk := (mk + interval '1 month')::date;
    end loop;
  end loop;
  return n;
end;
$$;

-- ---------- 3. notificaciones
alter table public.cuentas add column if not exists dia_pago int check (dia_pago between 1 and 31);
comment on column public.cuentas.dia_pago is 'Tarjetas: el día límite de pago (31 = el último del mes). Lo usa el aviso de la tarjeta.';
alter table public.config  add column if not exists push_publica text;   -- llave pública de las notificaciones (la pone la función)

create table if not exists public.avisos (
  id          uuid primary key default gen_random_uuid(),
  tipo        text not null check (tipo in ('recordatorio','tarjeta','cobros','prestamos','resumen','anotar','seguridad','automaticos')),
  titulo      text not null check (length(btrim(titulo)) between 1 and 80),
  nota        text check (nota is null or length(nota) <= 2000),
  activo      boolean not null default true,
  cada        text not null default 'mes' check (cada in ('mes','semana','dia','una')),
  dia         int  check (dia between 1 and 31),             -- mes: el día (31 = el último); semana: 1 lunes … 7 domingo
  fecha       date,                                          -- "una vez"
  hora        time not null default '09:00',
  repetir_min int  check (repetir_min is null or repetir_min >= 15),   -- se repite hasta que lo marques listo
  dias_antes  int  check (dias_antes between 0 and 90),      -- tarjeta: días antes del pago; préstamos: días para avisar
  orden       int  not null default 99,
  creado_en   timestamptz not null default now(),
  borrado_en  timestamptz
);
comment on table public.avisos is 'Las notificaciones: los recordatorios tuyos y los avisos de la app (uno por tipo). Borrarlos no toca nada más.';
create unique index if not exists avisos_un_tipo on public.avisos (tipo) where tipo <> 'recordatorio';
alter table public.avisos enable row level security;

insert into public.avisos (id, tipo, titulo, activo, hora, dias_antes, repetir_min, orden) values
  ('00000000-0000-4000-8000-0000000000a1', 'tarjeta',     'Pago de la tarjeta',     true,  '09:00', 3,    1440, 1),
  ('00000000-0000-4000-8000-0000000000a2', 'cobros',      'Cobros y pagos del mes', true,  '09:00', null, null, 2),
  ('00000000-0000-4000-8000-0000000000a3', 'prestamos',   'Préstamos',              true,  '10:00', 30,   null, 3),
  ('00000000-0000-4000-8000-0000000000a4', 'automaticos', 'Cobros automáticos',     true,  '00:00', null, null, 4),
  ('00000000-0000-4000-8000-0000000000a5', 'resumen',     'Resumen del mes',        true,  '20:00', null, null, 5),
  ('00000000-0000-4000-8000-0000000000a6', 'anotar',      'Recordatorio de anotar', false, '21:00', null, null, 6),
  ('00000000-0000-4000-8000-0000000000a7', 'seguridad',   'Seguridad',              true,  '00:00', null, null, 7)
on conflict do nothing;

-- cada vez que un aviso salió (y si ya lo marcaste listo)
create table if not exists public.aviso_envios (
  id        uuid primary key default gen_random_uuid(),
  aviso_id  uuid not null references public.avisos(id) on delete cascade,
  clave     text not null,                       -- qué vez es (ej. la fecha, el mes, la cuota)
  titulo    text not null,
  cuerpo    text,
  primero   timestamptz not null default now(),
  ultimo    timestamptz not null default now(),
  veces     int  not null default 1,
  pendiente boolean not null default false,      -- falta mandarla al celular
  listo_en  timestamptz,                         -- lo marcaste listo: no se repite más
  unique (aviso_id, clave)
);
create index if not exists idx_aviso_envios_pend on public.aviso_envios (pendiente) where pendiente;
create index if not exists idx_aviso_envios_ultimo on public.aviso_envios (ultimo desc);
alter table public.aviso_envios enable row level security;

-- los aparatos que reciben las notificaciones
create table if not exists public.push_suscripciones (
  id        uuid primary key default gen_random_uuid(),
  endpoint  text not null unique,
  p256dh    text not null,
  auth      text not null,
  aparato   text,
  creada_en timestamptz not null default now(),
  ultimo_ok timestamptz
);
alter table public.push_suscripciones enable row level security;

-- las llaves para mandar notificaciones: en el esquema privado (la API no lo publica)
create schema if not exists colbily_privado;
revoke all on schema colbily_privado from public, anon, authenticated;
create table if not exists colbily_privado.push (
  id      smallint primary key default 1 check (id = 1),
  publica text,
  privada text,
  secreto text not null default encode(extensions.gen_random_bytes(24), 'hex'),
  url     text,
  creado  timestamptz not null default now()
);
alter table colbily_privado.push enable row level security;
revoke all on colbily_privado.push from public, anon, authenticated;
insert into colbily_privado.push (id) values (1) on conflict (id) do nothing;

-- quién llama: solo el servidor (la función colbily-avisos con su llave de servicio, o el cron)
create or replace function public.avisos_es_servidor()
returns boolean language sql stable set search_path = public as $$
  select current_user in ('postgres', 'service_role', 'supabase_admin');
$$;

-- las sesiones nuevas de la cuenta dueña (para el aviso de seguridad)
create or replace function colbily_privado.sesiones_nuevas(p_desde timestamptz)
returns table (id uuid, creada timestamptz, aparato text)
language plpgsql stable security definer set search_path = '' as $$
begin
  return query
    select s.id, s.created_at, coalesce(s.user_agent, '')::text
    from auth.sessions s join colbily_privado.dueno d on d.user_id = s.user_id
    where s.created_at >= p_desde order by s.created_at;
exception when others then
  return;                                        -- base sin dueño o sin auth.sessions: nada que avisar
end;
$$;

-- un aviso que toca: si es la primera vez se manda; si ya salió, se repite cada repetir_min
-- (entre su hora y las 10 de la noche) hasta que lo marques listo
create or replace function public.avisos_tocar(
  p_aviso uuid, p_clave text, p_titulo text, p_cuerpo text, p_repetir int, p_hora time,
  p_ahora timestamptz, p_push boolean)
returns int
language plpgsql set search_path = public as $$
declare e record; t time := (p_ahora at time zone 'America/Bogota')::time;
begin
  select * into e from aviso_envios where aviso_id = p_aviso and clave = p_clave;
  if not found then
    insert into aviso_envios (aviso_id, clave, titulo, cuerpo, primero, ultimo, pendiente)
    values (p_aviso, p_clave, left(p_titulo, 120), left(p_cuerpo, 400), p_ahora, p_ahora, p_push);
    return 1;
  end if;
  if e.listo_en is null and p_repetir is not null and p_ahora - e.ultimo >= make_interval(mins => p_repetir) - interval '1 minute'
     and t >= greatest(coalesce(p_hora, time '07:00'), time '07:00') and t < time '22:00' then
    update aviso_envios set ultimo = p_ahora, veces = veces + 1, titulo = left(p_titulo, 120), cuerpo = left(p_cuerpo, 400),
                            pendiente = p_push
    where id = e.id;
    return 1;
  end if;
  return 0;
end;
$$;

-- revisa qué avisos tocan ahora y los deja listos para mandar (lo corre el cron cada 5 minutos)
create or replace function public.avisos_revisar(p_ahora timestamptz default now())
returns int
language plpgsql set search_path = public as $$
declare
  l    timestamp := p_ahora at time zone 'America/Bogota';
  hoy  date := (p_ahora at time zone 'America/Bogota')::date;
  t    time := (p_ahora at time zone 'America/Bogota')::time;
  mk   date := date_trunc('month', (p_ahora at time zone 'America/Bogota'))::date;
  push boolean := exists (select 1 from push_suscripciones);
  a record; r record; o date; d date; ini date; n int := 0; v1 numeric; v2 numeric; v3 numeric; faltan int; venc int; cuota numeric;
begin
  if not avisos_es_servidor() then raise exception 'Solo el servidor revisa los avisos'; end if;
  for a in select * from avisos where activo and borrado_en is null order by orden loop

    if a.tipo = 'recordatorio' then
      o := null;
      if a.cada = 'dia' then
        o := case when t >= a.hora then hoy else hoy - 1 end;
      elsif a.cada = 'semana' then
        o := hoy - ((extract(isodow from hoy)::int - coalesce(a.dia, 1) + 7) % 7);
        if o = hoy and t < a.hora then o := o - 7; end if;
      elsif a.cada = 'mes' then
        o := colbily_dia_en(mk, a.dia);
        if o > hoy or (o = hoy and t < a.hora) then o := colbily_dia_en((mk - interval '1 month')::date, a.dia); end if;
      elsif a.fecha is not null and (a.fecha < hoy or (a.fecha = hoy and t >= a.hora)) then
        o := a.fecha;
      end if;
      if o is not null and (o + a.hora) >= (a.creado_en at time zone 'America/Bogota') - interval '1 minute' then
        n := n + avisos_tocar(a.id, o::text, a.titulo,
               coalesce(nullif(btrim(split_part(coalesce(a.nota, ''), E'\n', 1)), ''), 'Toca para ver los detalles y marcarlo listo'),
               a.repetir_min, a.hora, p_ahora, push);
      end if;

    elsif a.tipo = 'tarjeta' then
      for r in select c.id, c.nombre, c.dia_pago from cuentas c
               where c.tipo = 'tarjeta' and c.borrada_en is null and c.dia_pago is not null loop
        d := colbily_dia_en(mk, r.dia_pago);
        if d < hoy then d := colbily_dia_en((mk + interval '1 month')::date, r.dia_pago); end if;
        ini := d - coalesce(a.dias_antes, 3);
        if hoy > ini or (hoy = ini and t >= a.hora) then
          select s.corte_anterior, s.total_pagar into v1, v2 from saldos_cuentas(hoy) s where s.id = r.id;
          if coalesce(v1, 0) > 0 then
            faltan := d - hoy;
            n := n + avisos_tocar(a.id, 'tc:' || r.id || ':' || d,
                   '💳 ' || r.nombre || ': ' || case faltan when 0 then 'hoy es el último día para pagar'
                                                        when 1 then 'mañana es el último día para pagar'
                                                        else 'faltan ' || faltan || ' días para pagar' end,
                   'Del corte: ' || colbily_pesos(v1)
                     || case when coalesce(v2, 0) > v1 then ' · con lo de este mes: ' || colbily_pesos(v2) else '' end
                     || ' · paga antes del ' || extract(day from d)::int || ' de ' || colbily_mes_nombre(d),
                   a.repetir_min, a.hora, p_ahora, push);
          end if;
        end if;
      end loop;

    elsif a.tipo = 'cobros' and t >= a.hora then
      for r in
        select li.id, li.nombre, li.tipo, count(*) as cant, sum(x.monto) as total,
               string_agg(x.nombre || ' ' || colbily_pesos(x.monto), ', ' order by x.d, x.nombre) as quien
        from (select p.nombre, p.lista_id, colbily_dia_en(mk, coalesce(g.dia, p.dia_cobro, 1)) as d,
                     (select coalesce(sum(s.monto), 0) from servicios_persona s
                      where s.persona_id = p.id and coalesce(s.desde_mes, date '2000-01-01') <= mk
                        and (s.hasta_mes is null or s.hasta_mes > mk)) as monto
              from personas p
              left join cobro_grupos g on g.id = p.grupo_id and g.borrada_en is null and g.lista_id = p.lista_id
              where p.auto_cuenta is null
                and (p.desde_mes is null or p.desde_mes <= mk) and (p.baja_mes is null or mk < p.baja_mes)
                and not exists (select 1 from pagos_suscripcion ps where ps.persona_id = p.id and ps.mes = mk)) x
        join cobro_listas li on li.id = x.lista_id and li.borrada_en is null
        where x.d <= hoy and x.monto > 0
        group by li.id, li.nombre, li.tipo
      loop
        n := n + avisos_tocar(a.id, 'cobros:' || r.id || ':' || hoy,
               case when r.tipo = 'gasto'
                    then '📅 ' || r.cant || case when r.cant = 1 then ' pago por hacer' else ' pagos por hacer' end
                    else '💰 ' || r.cant || case when r.cant = 1 then ' cobro pendiente' else ' cobros pendientes' end end
                 || ' · ' || colbily_pesos(r.total),
               r.nombre || ': ' || r.quien, a.repetir_min, a.hora, p_ahora, push);
      end loop;

    elsif a.tipo = 'prestamos' and t >= a.hora then
      -- cuotas: el día de cada cuota (mismo día del préstamo, cada mes)
      for r in
        select pr.id, pr.persona, pr.nota, pr.fecha, pr.cuotas,
               coalesce(pr.cuota_valor, round(pr.monto / pr.cuotas, 2)) as cuota,
               coalesce((select sum(pp.cuotas) from prestamo_pagos pp where pp.prestamo_id = pr.id), 0) as pagadas
        from prestamos pr join prestamos_estado() e on e.id = pr.id
        where coalesce(pr.cuotas, 1) > 1 and e.saldo > 0
      loop
        venc := 0;
        for i in 1 .. r.cuotas loop
          if colbily_dia_en((date_trunc('month', r.fecha) + make_interval(months => i))::date,
                            extract(day from r.fecha)::int) <= hoy then venc := i; end if;
        end loop;
        if venc > r.pagadas then
          n := n + avisos_tocar(a.id, 'pcuota:' || r.id || ':' || venc,
                 '🤝 ' || r.persona || ': cuota ' || venc || ' de ' || r.cuotas,
                 'Recuérdale: ' || colbily_pesos(r.cuota) || coalesce(' · ' || nullif(btrim(r.nota), ''), '')
                   || case when venc - r.pagadas > 1 then ' (van ' || (venc - r.pagadas) || ' cuotas sin pagar)' else '' end,
                 a.repetir_min, a.hora, p_ahora, push);
        end if;
      end loop;
      -- los demás: si ya pasaron dias_antes días, un aviso por semana mientras deba
      for r in
        select pr.persona, sum(e.saldo) as saldo, min(pr.fecha) as desde
        from prestamos pr join prestamos_estado() e on e.id = pr.id
        where coalesce(pr.cuotas, 1) <= 1 and e.saldo > 0 and pr.fecha <= hoy - coalesce(a.dias_antes, 30)
        group by pr.persona
      loop
        n := n + avisos_tocar(a.id, 'pdebe:' || lower(r.persona) || ':' || to_char(hoy, 'IYYY-IW'),
               '🤝 ' || r.persona || ' te debe ' || colbily_pesos(r.saldo),
               'Desde el ' || extract(day from r.desde)::int || ' de ' || colbily_mes_nombre(r.desde)
                 || ' (' || (hoy - r.desde) || ' días). Toca para ver los préstamos.',
               a.repetir_min, a.hora, p_ahora, push);
      end loop;

    elsif a.tipo = 'resumen' and hoy = colbily_dia_en(mk, 31) and t >= a.hora then
      select coalesce(sum(m.monto) filter (where m.tipo = 'gasto' and coalesce(m.categoria, '') <> 'Ajuste de cuadre'), 0),
             coalesce(sum(m.monto) filter (where m.tipo = 'ingreso' and coalesce(m.categoria, '') not in ('Intereses', 'Rendimientos', 'Ajuste de cuadre')), 0),
             coalesce(sum(m.monto) filter (where m.tipo = 'ingreso' and m.categoria in ('Intereses', 'Rendimientos')), 0)
        into v1, v2, v3
      from movimientos m where not m.historico and m.fecha between mk and hoy;
      n := n + avisos_tocar(a.id, 'resumen:' || mk, '📊 Así te fue en ' || colbily_mes_nombre(mk),
             'Gastaste ' || colbily_pesos(v1) || ' · entraron ' || colbily_pesos(v2)
               || case when v3 > 0 then ' · intereses ' || colbily_pesos(v3) else '' end,
             a.repetir_min, a.hora, p_ahora, push);

    elsif a.tipo = 'anotar' and t >= a.hora
          and not exists (select 1 from movimientos m
                          where (m.created_at at time zone 'America/Bogota')::date = hoy
                            and coalesce(m.categoria, '') not in ('Intereses', 'Rendimientos')) then
      n := n + avisos_tocar(a.id, 'anotar:' || hoy, '✍️ ¿Anotaste lo de hoy?',
             'Hoy no has anotado nada en COLBily. Si gastaste algo, anótalo antes de que se te olvide.',
             a.repetir_min, a.hora, p_ahora, push);

    elsif a.tipo = 'seguridad' then
      for r in select * from colbily_privado.sesiones_nuevas(greatest(a.creado_en, p_ahora - interval '2 days')) loop
        n := n + avisos_tocar(a.id, 'ses:' || r.id, '🔐 Entraron a tu COLBily',
               'Desde ' || case when r.aparato ilike '%iphone%' then 'un iPhone'
                                when r.aparato ilike '%ipad%' then 'un iPad'
                                when r.aparato ilike '%android%' then 'un Android'
                                when r.aparato ilike '%windows%' then 'un computador con Windows'
                                when r.aparato ilike '%mac os%' or r.aparato ilike '%macintosh%' then 'un Mac'
                                else 'un aparato' end
                 || ' a las ' || lower(to_char(r.creada at time zone 'America/Bogota', 'HH12:MI am'))
                 || '. Si no fuiste tú, cambia tu contraseña ya.',
               null, null, p_ahora, push);
      end loop;

    elsif a.tipo = 'automaticos' then
      for r in
        select h.id, h.monto, p.nombre, coalesce(k.nombre, h.cuenta) as cta, li.tipo
        from cobro_auto_hechos h
        join personas p on p.id = h.persona_id
        left join cuentas k on k.id = h.cuenta
        left join cobro_listas li on li.id = p.lista_id
        where h.movimiento_id is not null and h.creado_en >= greatest(a.creado_en, p_ahora - interval '2 days')
      loop
        n := n + avisos_tocar(a.id, 'auto:' || r.id, '⚡ Se marcó solo: ' || r.nombre,
               colbily_pesos(r.monto) || case when r.tipo = 'gasto' then ' salió de ' else ' entró a ' end || r.cta
                 || '. Si no fue así, edita o borra el movimiento: no se vuelve a crear.',
               null, null, p_ahora, push);
      end loop;
    end if;
  end loop;
  return n;
end;
$$;

-- lo que falta mandar al celular (la función colbily-avisos lo toma y lo manda)
create or replace function public.avisos_tomar()
returns table (id uuid, aviso_id uuid, tipo text, titulo text, cuerpo text)
language plpgsql set search_path = public as $$
begin
  if not avisos_es_servidor() then raise exception 'Solo el servidor manda los avisos'; end if;
  return query
    update aviso_envios e set pendiente = false
    from avisos a
    where e.pendiente and a.id = e.aviso_id
    returning e.id, e.aviso_id, a.tipo, e.titulo, e.cuerpo;
end;
$$;

-- las llaves (solo el servidor)
create or replace function public.avisos_llaves()
returns jsonb
language plpgsql set search_path = public as $$
declare r record;
begin
  if not avisos_es_servidor() then raise exception 'Solo el servidor'; end if;
  insert into colbily_privado.push (id) values (1) on conflict (id) do nothing;
  select * into r from colbily_privado.push where id = 1;
  return jsonb_build_object('publica', r.publica, 'privada', r.privada, 'secreto', r.secreto, 'url', r.url);
end;
$$;

-- el cron: cobros automáticos, revisar avisos y, si hay qué mandar, despertar a la función
create or replace function colbily_privado.tic()
returns void
language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  perform public.cobros_auto_ejecutar();
  perform public.avisos_revisar();
  select * into r from colbily_privado.push where id = 1;
  if r.url is not null and exists (select 1 from public.aviso_envios where pendiente) then
    execute 'select net.http_post(url := $1, body := $2, headers := $3, timeout_milliseconds := 25000)'
      using r.url, '{"accion":"cron"}'::jsonb,
            jsonb_build_object('Content-Type', 'application/json', 'x-colbily', r.secreto);
  end if;
end;
$$;

-- deja el cron andando: cada 5 minutos corre colbily_privado.tic()
create or replace function colbily_privado.programar(p_url text default null)
returns text
language plpgsql security definer set search_path = '' as $$
begin
  if p_url is not null then update colbily_privado.push set url = p_url where id = 1; end if;
  if not exists (select 1 from pg_extension where extname = 'pg_cron') then
    return 'Falta la extensión pg_cron (Supabase › Database › Extensions).';
  end if;
  if not exists (select 1 from pg_extension where extname = 'pg_net') then
    return 'Falta la extensión pg_net (Supabase › Database › Extensions).';
  end if;
  execute $c$ select cron.schedule('colbily-avisos', '*/5 * * * *', 'select colbily_privado.tic()') $c$;
  begin execute $c$ select cron.unschedule('colbily-cobros-auto') $c$; exception when others then null; end;
  return 'ok';
end;
$$;

-- la función colbily-avisos guarda aquí sus llaves la primera vez y deja el cron andando
create or replace function public.avisos_guardar_llaves(p_publica text, p_privada text, p_url text)
returns text
language plpgsql set search_path = public as $$
begin
  if not avisos_es_servidor() then raise exception 'Solo el servidor'; end if;
  insert into colbily_privado.push (id) values (1) on conflict (id) do nothing;
  update colbily_privado.push set publica = coalesce(publica, p_publica), privada = coalesce(privada, p_privada)
  where id = 1;
  update config set push_publica = (select publica from colbily_privado.push where id = 1) where id = 1;
  return colbily_privado.programar(p_url);
end;
$$;

revoke all on all functions in schema colbily_privado from public, anon, authenticated;

-- pg_cron y pg_net (en Supabase vienen; si no se pueden prender, los cobros automáticos se
-- marcan cuando abres la app y las notificaciones esperan a que las prendas)
do $$
begin
  begin create extension if not exists pg_cron; exception when others then raise notice 'pg_cron: %', sqlerrm; end;
  begin create extension if not exists pg_net with schema extensions; exception when others then raise notice 'pg_net: %', sqlerrm; end;
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform colbily_privado.programar(null);   -- el cron ya corre los cobros automáticos (las notificaciones, al activarlas)
  end if;
exception when others then
  raise notice 'No se pudo programar el cron: % (los cobros automáticos se marcan al abrir la app)', sqlerrm;
end $$;

-- la llave de servicio (la de la función colbily-avisos) puede leer y escribir esto
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant usage on schema colbily_privado to service_role;
    grant select, insert, update on colbily_privado.push to service_role;
    grant execute on function colbily_privado.sesiones_nuevas(timestamptz) to service_role;
    grant execute on function colbily_privado.programar(text) to service_role;
    grant select, insert, update, delete on public.avisos, public.aviso_envios, public.push_suscripciones,
                                           public.cobro_auto_hechos to service_role;
    grant execute on function public.avisos_tomar(), public.avisos_llaves(), public.avisos_revisar(timestamptz),
                              public.avisos_guardar_llaves(text, text, text), public.avisos_tocar(uuid, text, text, text, int, time, timestamptz, boolean),
                              public.cobros_auto_ejecutar(timestamptz), public.avisos_es_servidor(),
                              public.colbily_dia_en(date, int), public.colbily_mes_nombre(date), public.colbily_pesos(numeric)
      to service_role;
  end if;
end $$;
