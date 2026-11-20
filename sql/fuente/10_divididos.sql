-- =====================================================================
--  COLBILY 2 · MOVIMIENTOS DIVIDIDOS
--  Un gasto o un ingreso se puede repartir en varias categorías.
--    Ej: "Gastos de la casa" $300.000 = Celular e internet $80.000
--                                      + Servicios del hogar $220.000
--  · movimientos.monto sigue siendo el TOTAL y movimientos.categoria la de
--    la parte más grande: lo que no sabe de partes sigue funcionando igual.
--  · Lo que cuenta por categoría (Datos, Excel, buscador) usa las partes.
--  · Borrar una categoría (papelera) NO toca las partes: siguen con su nombre.
--  · Borrar el movimiento sí borra sus partes (son parte de él).
--  Se puede correr varias veces: no cambia ni borra datos.
-- =====================================================================
create table if not exists public.movimiento_partes (
  id            uuid primary key default gen_random_uuid(),
  movimiento_id uuid not null references public.movimientos(id) on delete cascade,
  orden         smallint not null default 0,
  categoria     text not null check (length(btrim(categoria)) between 1 and 40),
  monto         numeric(12,2) not null check (monto > 0),
  nota          text check (nota is null or length(nota) <= 120),
  created_at    timestamptz not null default now()
);
create index if not exists idx_partes_movimiento on public.movimiento_partes (movimiento_id);
create index if not exists idx_partes_categoria  on public.movimiento_partes (categoria);
comment on table public.movimiento_partes is
  'Partes de un movimiento dividido: cada una con su categoría y su monto. Suman el monto del movimiento.';

alter table public.movimiento_partes enable row level security;
grant select, insert, update, delete on public.movimiento_partes to authenticated;
do $$
declare v_segura boolean := to_regprocedure('public.colbily_es_dueno()') is not null;
begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'movimiento_partes') then
    if v_segura then
      create policy colbily_solo_dueno on public.movimiento_partes for all to authenticated
        using ((select public.colbily_es_dueno())) with check ((select public.colbily_es_dueno()));
    else
      -- base todavía sin inicio de sesión: mismas reglas que sus otras tablas
      create policy todo_movimiento_partes on public.movimiento_partes for all using (true) with check (true);
    end if;
  end if;
  if not v_segura then
    grant select, insert, update, delete on public.movimiento_partes to anon;
  end if;
end $$;

-- ---------- cada línea con su categoría: una por parte, o el movimiento entero si no está dividido.
-- Si alguna vez las partes no suman el total (no debería pasar), la diferencia queda en la categoría del
-- movimiento: así lo que se suma por categoría siempre da igual que el total.
create or replace view public.v_lineas with (security_invoker = true) as
select m.id as movimiento_id,
       coalesce(p.categoria, m.categoria) as categoria,
       coalesce(p.monto, m.monto)         as monto,
       p.id is not null                   as dividido
from public.movimientos m
left join public.movimiento_partes p on p.movimiento_id = m.id
union all
select s.movimiento_id, m.categoria, m.monto - s.suma, true
from (select movimiento_id, sum(monto) as suma from public.movimiento_partes group by 1) s
join public.movimientos m on m.id = s.movimiento_id
where s.suma <> m.monto;

-- ---------- cuántos movimientos usan una categoría (contando las partes)
create or replace function public.usos_categoria(p_nombre text)
returns bigint
language sql stable set search_path = public as $$
  select (select count(*) from movimientos m
           where m.categoria = p_nombre
             and not exists (select 1 from movimiento_partes p where p.movimiento_id = m.id))
       + (select count(distinct p.movimiento_id) from movimiento_partes p where p.categoria = p_nombre);
$$;

-- ---------- guardar (o quitar) la división de un movimiento
-- p_partes: [{"categoria":"Salud","monto":80000,"nota":"opcional"}, …]  ·  [] = ya no está dividido
create or replace function public.guardar_partes(p_movimiento uuid, p_partes jsonb)
returns jsonb
language plpgsql set search_path = public as $$
declare
  v        movimientos;
  v_n      int;
  v_suma   numeric;
  v_mayor  text;
  v_mal    text;
begin
  select * into v from movimientos where id = p_movimiento for update;
  if not found then raise exception 'Ese movimiento ya no existe'; end if;
  p_partes := coalesce(p_partes, '[]'::jsonb);
  if jsonb_typeof(p_partes) <> 'array' then raise exception 'Las partes tienen que ser una lista'; end if;
  v_n := jsonb_array_length(p_partes);

  delete from movimiento_partes where movimiento_id = p_movimiento;
  if v_n = 0 then return '[]'::jsonb; end if;

  if v.tipo not in ('gasto', 'ingreso') then raise exception 'Solo los gastos y los ingresos se pueden dividir'; end if;
  if v.categoria = 'Ajuste de cuadre' then raise exception 'Un cuadre de saldo no se puede dividir'; end if;
  if v_n < 2  then raise exception 'Para dividir hacen falta al menos 2 partes'; end if;
  if v_n > 20 then raise exception 'Máximo 20 partes por movimiento'; end if;

  -- cada parte: una categoría que exista y sea del mismo tipo, y un monto mayor que cero
  select e->>'categoria' into v_mal
  from jsonb_array_elements(p_partes) e
  where not exists (select 1 from categorias c
                     where c.nombre = btrim(coalesce(e->>'categoria', ''))
                       and c.tipo = v.tipo and c.nombre not in ('Ajuste de cuadre'))
  limit 1;
  if found then
    raise exception 'La categoría "%" no es de %', coalesce(v_mal, '(vacía)'), case v.tipo when 'gasto' then 'gastos' else 'ingresos' end;
  end if;
  if exists (select 1 from jsonb_array_elements(p_partes) e
              where jsonb_typeof(e->'monto') is distinct from 'number' or (e->>'monto')::numeric <= 0) then
    raise exception 'Cada parte necesita un monto mayor que cero';
  end if;

  insert into movimiento_partes (movimiento_id, orden, categoria, monto, nota)
  select p_movimiento, (t.o - 1)::smallint, btrim(t.e->>'categoria'), round((t.e->>'monto')::numeric, 2),
         nullif(left(btrim(coalesce(t.e->>'nota', '')), 120), '')
  from jsonb_array_elements(p_partes) with ordinality as t(e, o);

  select sum(monto) into v_suma from movimiento_partes where movimiento_id = p_movimiento;
  if v_suma <> v.monto then
    raise exception 'Las partes suman % y el movimiento es de %: tienen que dar lo mismo', v_suma, v.monto;
  end if;

  -- la categoría del movimiento queda siendo la de la parte más grande
  select categoria into v_mayor from movimiento_partes where movimiento_id = p_movimiento
  order by monto desc, orden limit 1;
  update movimientos set categoria = v_mayor where id = p_movimiento and categoria is distinct from v_mayor;

  return (select jsonb_agg(jsonb_build_object('id', p.id, 'categoria', p.categoria, 'monto', p.monto, 'nota', p.nota)
                           order by p.orden)
          from movimiento_partes p where p.movimiento_id = p_movimiento);
end;
$$;

-- ---------- si un movimiento deja de ser gasto o ingreso (o cambia de uno a otro), sus partes ya no aplican
create or replace function public.partes_al_cambiar_tipo()
returns trigger
language plpgsql set search_path = public as $$
begin
  delete from movimiento_partes where movimiento_id = new.id;
  return null;
end;
$$;
drop trigger if exists movimientos_partes_tipo on public.movimientos;
create trigger movimientos_partes_tipo after update of tipo on public.movimientos
  for each row when (new.tipo is distinct from old.tipo) execute function public.partes_al_cambiar_tipo();

-- ---------- renombrar una categoría también renombra las partes que la usan
create or replace function public.renombrar_categoria_en_partes()
returns trigger
language plpgsql set search_path = public as $$
begin
  if new.nombre is distinct from old.nombre then
    update movimiento_partes set categoria = new.nombre where categoria = old.nombre;
  end if;
  return new;
end;
$$;
drop trigger if exists categorias_renombrar_partes on public.categorias;
create trigger categorias_renombrar_partes after update of nombre on public.categorias
  for each row execute function public.renombrar_categoria_en_partes();

-- ---------- lo que cuenta por categoría, ahora con las partes ----------
create or replace function public.categorias_uso()
returns table (id uuid, nombre text, tipo text, icono text, orden int, usos bigint, borrada boolean)
language sql stable set search_path = public as $$
  select c.id, c.nombre, c.tipo, c.icono, c.orden, public.usos_categoria(c.nombre), c.borrada_en is not null
  from categorias c
  order by c.tipo, c.orden, c.nombre;
$$;

create or replace function public.guardar_categoria(
  p_id uuid, p_nombre text, p_tipo text, p_icono text)
returns jsonb
language plpgsql set search_path = public as $$
declare
  v_old    categorias;
  v_new    categorias;
  v_otra   categorias;
  v_nombre text := btrim(coalesce(p_nombre, ''));
  v_icono  text := coalesce(nullif(btrim(coalesce(p_icono, '')), ''), '•');
  v_usos   bigint;
  v_orden  int;
begin
  if v_nombre = '' then raise exception 'La categoría necesita un nombre'; end if;
  if length(v_nombre) > 40 then raise exception 'El nombre es muy largo (máximo 40 letras)'; end if;
  if length(v_icono) > 16 then raise exception 'El ícono tiene que ser un solo emoji'; end if;
  if p_tipo is null or p_tipo not in ('gasto', 'ingreso') then raise exception 'El tipo tiene que ser gasto o ingreso'; end if;
  select * into v_otra from categorias c where lower(c.nombre) = lower(v_nombre) and c.id is distinct from p_id;
  if found then
    raise exception 'Ya existe una categoría llamada "%"%', v_otra.nombre,
      case when v_otra.borrada_en is not null then ' en la papelera: recupérala desde ahí' else '' end;
  end if;

  if p_id is null then
    select coalesce(max(c.orden), 0) + 1 into v_orden
    from categorias c
    where c.tipo = p_tipo and c.nombre not in ('Otro', 'Otro ingreso', 'Ajuste de cuadre');
    insert into categorias (nombre, tipo, icono, orden)
    values (v_nombre, p_tipo, v_icono, v_orden)
    returning * into v_new;
    update categorias c set orden = v_orden + 1
    where c.tipo = p_tipo and c.nombre in ('Otro', 'Otro ingreso') and c.orden <= v_orden;
    return to_jsonb(v_new);
  end if;

  select * into v_old from categorias c where c.id = p_id for update;
  if not found then raise exception 'Esa categoría ya no existe'; end if;
  if v_old.nombre in ('Ajuste de cuadre', 'Cobro suscripciones')
     and (v_nombre <> v_old.nombre or p_tipo <> v_old.tipo) then
    raise exception '"%" la usa la app por dentro: solo se le puede cambiar el ícono', v_old.nombre;
  end if;
  v_usos := public.usos_categoria(v_old.nombre);
  if p_tipo <> v_old.tipo and v_usos > 0 then
    raise exception 'No se puede pasar de % a % porque ya tiene % movimientos', v_old.tipo, p_tipo, v_usos;
  end if;

  update categorias c set nombre = v_nombre, tipo = p_tipo, icono = v_icono
  where c.id = p_id returning * into v_new;
  if v_nombre <> v_old.nombre then
    update movimientos m set categoria = v_nombre where m.categoria = v_old.nombre;
    -- las partes las renombra el trigger categorias_renombrar_partes
  end if;
  return to_jsonb(v_new) || jsonb_build_object('usos', v_usos);
end;
$$;

create or replace function public.gastos_categoria_por_mes()
returns table (mes date, categoria text, total numeric)
language sql stable set search_path = public as $$
  select date_trunc('month', m.fecha)::date, coalesce(l.categoria, 'Sin categoría'), sum(l.monto)
  from movimientos m
  join v_lineas l on l.movimiento_id = m.id
  where m.tipo = 'gasto' and m.categoria is distinct from 'Ajuste de cuadre'
  group by 1, 2
  order by 1, 3 desc;
$$;

create or replace function public.gastos_por_categoria(p_mes date default null)
returns table (categoria text, total numeric, veces bigint, porcentaje numeric)
language sql stable set search_path = public as $$
  with base as (
    select coalesce(l.categoria, 'Sin categoría') as cat, l.monto, m.id
    from movimientos m
    join v_lineas l on l.movimiento_id = m.id
    where m.tipo = 'gasto'
      and m.categoria is distinct from 'Ajuste de cuadre'
      and date_trunc('month', m.fecha) = date_trunc('month', coalesce(p_mes, current_date))
  )
  select cat, sum(monto), count(distinct id),
         round(100 * sum(monto) / nullif((select sum(monto) from base), 0), 1)
  from base group by cat order by 2 desc;
$$;

create or replace function public.datos_periodo(p_desde date, p_hasta date)
returns jsonb
language sql stable set search_path = public as $$
  with m as (select mv.*, (k.tipo = 'tarjeta') as es_tc
             from movimientos mv join cuentas k on k.id = mv.cuenta
             where mv.fecha between p_desde and p_hasta),
  g as (select * from m where tipo = 'gasto'   and categoria is distinct from 'Ajuste de cuadre'),
  i as (select * from m where tipo = 'ingreso' and categoria is distinct from 'Ajuste de cuadre'),
  gl as (select l.categoria, l.monto, l.movimiento_id from g join v_lineas l on l.movimiento_id = g.id),
  il as (select l.categoria, l.monto, l.movimiento_id from i join v_lineas l on l.movimiento_id = i.id)
  select jsonb_build_object(
    'desde', p_desde,
    'hasta', p_hasta,
    'resumen', jsonb_build_object(
      'entradas',       (select coalesce(sum(monto), 0) from i where not es_tc),
      'salidas',        (select coalesce(sum(monto), 0) from g where not es_tc)
                      + (select coalesce(sum(monto), 0) from m where tipo = 'pago_tc'),
      'gastos',         (select coalesce(sum(monto), 0) from g),
      'ingresos',       (select coalesce(sum(monto), 0) from i),
      'gastado_con_tc', (select coalesce(sum(monto), 0) from g where es_tc),
      'pagado_a_la_tc', (select coalesce(sum(monto), 0) from m where tipo = 'pago_tc'),
      'traslados',      (select coalesce(sum(monto), 0) from m where tipo = 'traslado'),
      'movimientos',    (select count(*) from m),
      'n_gastos',       (select count(*) from g),
      'n_ingresos',     (select count(*) from i)
    ),
    'gasto_categorias', coalesce((
      select jsonb_agg(x order by x.total desc) from (
        select coalesce(categoria, 'Sin categoría') as categoria, sum(monto) as total, count(distinct movimiento_id) as veces
        from gl group by 1) x), '[]'::jsonb),
    'ingreso_categorias', coalesce((
      select jsonb_agg(x order by x.total desc) from (
        select coalesce(categoria, 'Sin categoría') as categoria, sum(monto) as total, count(distinct movimiento_id) as veces
        from il group by 1) x), '[]'::jsonb),
    'gasto_cuentas', coalesce((
      select jsonb_agg(x order by x.total desc) from (
        select cuenta, sum(monto) as total, count(*) as veces from g group by 1) x), '[]'::jsonb),
    'por_dia', coalesce((
      select jsonb_agg(x order by x.fecha) from (
        select fecha,
               coalesce(sum(monto) filter (where tipo = 'gasto'   and categoria is distinct from 'Ajuste de cuadre'), 0) as gastos,
               coalesce(sum(monto) filter (where tipo = 'ingreso' and categoria is distinct from 'Ajuste de cuadre'), 0) as ingresos
        from m group by fecha) x), '[]'::jsonb),
    'por_mes', coalesce((
      select jsonb_agg(x order by x.mes) from (
        select date_trunc('month', fecha)::date as mes,
               coalesce(sum(monto) filter (where tipo = 'gasto'   and categoria is distinct from 'Ajuste de cuadre'), 0) as gastos,
               coalesce(sum(monto) filter (where tipo = 'ingreso' and categoria is distinct from 'Ajuste de cuadre'), 0) as ingresos,
               coalesce(sum(monto) filter (where tipo = 'ingreso' and not es_tc and categoria is distinct from 'Ajuste de cuadre'), 0) as entradas,
               coalesce(sum(monto) filter (where (tipo = 'gasto' and not es_tc and categoria is distinct from 'Ajuste de cuadre')
                                               or tipo = 'pago_tc'), 0) as salidas
        from m group by 1) x), '[]'::jsonb),
    'dia_semana', coalesce((
      select jsonb_agg(x order by x.dow) from (
        select extract(isodow from fecha)::int as dow, sum(monto) as total, count(*) as veces
        from g group by 1) x), '[]'::jsonb),
    'top_gastos', coalesce((
      select jsonb_agg(to_jsonb(x)) from (
        select g.id, g.fecha, g.cuenta, g.categoria, g.nota, g.monto, g.historico,
               (select count(*) from movimiento_partes p where p.movimiento_id = g.id) as n_partes
        from g order by g.monto desc, g.fecha desc limit 5) x), '[]'::jsonb),
    'saldo_diario', coalesce((
      select jsonb_agg(x order by x.fecha) from (
        select fecha, plata, deuda_tc from v_plata_diaria
        where fecha between p_desde and p_hasta) x), '[]'::jsonb)
  );
$$;

-- el buscador: una categoría encuentra también los movimientos que la tienen en una de sus partes,
-- y en ese caso las sumas cuentan solo lo de esa categoría. Cada fila trae sus partes.
create or replace function public.buscar_movimientos(
  p_desde     date    default null,
  p_hasta     date    default null,
  p_tipos     text[]  default null,
  p_cuentas   text[]  default null,
  p_categoria text    default null,
  p_texto     text    default null,
  p_origen    text    default null,     -- 'mios' | 'extractos' | null = todos
  p_limite    int     default 5,
  p_offset    int     default 0)
returns jsonb
language sql stable set search_path = public as $$
  with f as (
    select m.*,
           case when p_categoria is null then m.monto
                else (select coalesce(sum(l.monto), 0) from v_lineas l
                       where l.movimiento_id = m.id and l.categoria = p_categoria) end as monto_cat
    from movimientos m
    where (p_desde is null or m.fecha >= p_desde)
      and (p_hasta is null or m.fecha <= p_hasta)
      and (coalesce(cardinality(p_tipos), 0) = 0 or m.tipo = any(p_tipos))
      and (coalesce(cardinality(p_cuentas), 0) = 0
           or m.cuenta = any(p_cuentas) or m.cuenta_origen = any(p_cuentas))
      and (p_categoria is null or exists (select 1 from v_lineas l
                                           where l.movimiento_id = m.id and l.categoria = p_categoria))
      and (p_origen is null
           or (p_origen = 'mios' and not m.historico)
           or (p_origen = 'extractos' and m.historico))
      and (nullif(btrim(p_texto), '') is null or not exists (
            select 1
            from unnest(string_to_array(public.sin_tildes(btrim(p_texto)), ' ')) w
            where w <> ''
              and strpos(public.sin_tildes(coalesce(m.nota, '') || ' ' || coalesce(m.categoria, '') || ' ' ||
                    coalesce((select string_agg(mp.categoria || ' ' || coalesce(mp.nota, ''), ' ')
                                from movimiento_partes mp where mp.movimiento_id = m.id), '')), w) = 0))
  ),
  pag as (
    select f.* from f
    order by f.fecha desc, f.created_at desc, f.id desc
    limit p_limite offset greatest(coalesce(p_offset, 0), 0)
  )
  select jsonb_build_object(
    'total', (select count(*) from f),
    'sumas', (select coalesce(jsonb_object_agg(t.tipo, t.s), '{}'::jsonb)
                from (select f.tipo, sum(f.monto_cat) as s from f group by f.tipo) t),
    'filas', coalesce((
      select jsonb_agg(
               (to_jsonb(p) - 'monto_cat')
               || jsonb_build_object('cobro_de',
                    (select pe.nombre from pagos_suscripcion ps
                       join personas pe on pe.id = ps.persona_id
                      where ps.movimiento_id = p.id limit 1))
               || case when p_categoria is not null and p.monto_cat <> p.monto
                       then jsonb_build_object('monto_cat', p.monto_cat) else '{}'::jsonb end
               || jsonb_build_object('partes',
                    (select jsonb_agg(jsonb_build_object('id', mp.id, 'categoria', mp.categoria,
                                                         'monto', mp.monto, 'nota', mp.nota) order by mp.orden)
                       from movimiento_partes mp where mp.movimiento_id = p.id))
               order by p.fecha desc, p.created_at desc, p.id desc)
      from pag p), '[]'::jsonb)
  );
$$;

do $$
begin
  -- en una base sin inicio de sesión todavía, la llave pública sigue pudiendo usarlas (como todo lo demás)
  if to_regprocedure('public.colbily_es_dueno()') is null then
    grant select on public.v_lineas to anon;
    grant execute on function public.usos_categoria(text), public.guardar_partes(uuid, jsonb),
      public.categorias_uso(), public.guardar_categoria(uuid, text, text, text),
      public.gastos_categoria_por_mes(), public.gastos_por_categoria(date), public.datos_periodo(date, date),
      public.buscar_movimientos(date, date, text[], text[], text, text, text, int, int) to anon;
  end if;
end $$;
grant select on public.v_lineas to authenticated;
grant execute on function public.usos_categoria(text), public.guardar_partes(uuid, jsonb) to authenticated;
