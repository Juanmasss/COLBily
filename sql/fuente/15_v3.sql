-- =====================================================================
--  COLBILY 3 · LO NUEVO EN LA BASE
--  1. Un gasto o un ingreso pagado con VARIAS carteras (ej. el pasaje: una
--     parte en efectivo y otra con Bancolombia).
--  2. Intereses automáticos de las cuentas que rinden (Nequi, Bancolombia…).
--  3. Contar monedas en las cuentas en efectivo (opcional, en Ajustes).
--  Se puede correr varias veces: no borra ni cambia lo que ya está anotado.
-- =====================================================================

-- ---------------------------------------------------------------------
--  1. PAGO CON VARIAS CARTERAS
--  Cada parte es un movimiento de verdad (sale de su cuenta, con sus billetes
--  si es en efectivo), y todas comparten movimientos.pago_grupo. Así los saldos,
--  los billetes, los bolsillos y las sumas por categoría no cambian en nada.
--  Lo que cuenta "cuántos movimientos" cuenta el grupo una sola vez.
--  · La fecha, la categoría y la descripción son del pago: si cambian en una
--    parte, cambian en todas (trigger pago_grupo_sincronizar).
--  · Una parte que deja de ser gasto o ingreso sale del grupo.
--  · Borrar una parte no daña las otras: siguen siendo movimientos completos.
-- ---------------------------------------------------------------------
alter table public.movimientos add column if not exists pago_grupo uuid;
create index if not exists idx_movimientos_pago_grupo on public.movimientos (pago_grupo) where pago_grupo is not null;
comment on column public.movimientos.pago_grupo is
  'Las partes de un mismo pago hecho con varias cuentas comparten este id. null = un movimiento normal.';

create or replace function public.pago_grupo_antes()
returns trigger
language plpgsql set search_path = public as $$
begin
  if new.pago_grupo is not null and new.tipo not in ('gasto', 'ingreso') then
    new.pago_grupo := null;
  end if;
  return new;
end;
$$;
drop trigger if exists movimientos_pago_grupo_antes on public.movimientos;
create trigger movimientos_pago_grupo_antes before insert or update of tipo, pago_grupo on public.movimientos
  for each row execute function public.pago_grupo_antes();

create or replace function public.pago_grupo_sincronizar()
returns trigger
language plpgsql set search_path = public as $$
begin
  update movimientos m
     set fecha = new.fecha, categoria = new.categoria, nota = new.nota
   where m.pago_grupo = new.pago_grupo and m.id <> new.id
     and (m.fecha, m.categoria, m.nota) is distinct from (new.fecha, new.categoria, new.nota);
  return null;
end;
$$;
drop trigger if exists movimientos_pago_grupo_sync on public.movimientos;
create trigger movimientos_pago_grupo_sync after update of fecha, categoria, nota on public.movimientos
  for each row when (new.pago_grupo is not null
                     and (new.fecha, new.categoria, new.nota) is distinct from (old.fecha, old.categoria, old.nota))
  execute function public.pago_grupo_sincronizar();

-- una parte de un pago con varias carteras no se divide en categorías (y al revés)
create or replace function public.partes_sin_pago_grupo()
returns trigger
language plpgsql set search_path = public as $$
begin
  if exists (select 1 from movimientos m where m.id = new.movimiento_id and m.pago_grupo is not null) then
    raise exception 'Un pago con varias carteras no se puede dividir en categorías';
  end if;
  return new;
end;
$$;
drop trigger if exists movimiento_partes_sin_grupo on public.movimiento_partes;
create trigger movimiento_partes_sin_grupo before insert on public.movimiento_partes
  for each row execute function public.partes_sin_pago_grupo();

-- ---------- cuántos movimientos usan una categoría: un pago con varias carteras cuenta una vez
create or replace function public.usos_categoria(p_nombre text)
returns bigint
language sql stable set search_path = public as $$
  select (select count(distinct coalesce(m.pago_grupo, m.id)) from movimientos m
           where m.categoria = p_nombre
             and not exists (select 1 from movimiento_partes p where p.movimiento_id = m.id))
       + (select count(distinct p.movimiento_id) from movimiento_partes p where p.categoria = p_nombre);
$$;

create or replace function public.gastos_por_categoria(p_mes date default null)
returns table (categoria text, total numeric, veces bigint, porcentaje numeric)
language sql stable set search_path = public as $$
  with base as (
    select coalesce(l.categoria, 'Sin categoría') as cat, l.monto, coalesce(m.pago_grupo, m.id) as id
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
  with m as (select mv.*, (k.tipo = 'tarjeta') as es_tc, coalesce(mv.pago_grupo, mv.id) as uno
             from movimientos mv join cuentas k on k.id = mv.cuenta
             where mv.fecha between p_desde and p_hasta),
  g as (select * from m where tipo = 'gasto'   and categoria is distinct from 'Ajuste de cuadre'),
  i as (select * from m where tipo = 'ingreso' and categoria is distinct from 'Ajuste de cuadre'),
  gl as (select l.categoria, l.monto, g.uno from g join v_lineas l on l.movimiento_id = g.id),
  il as (select l.categoria, l.monto, i.uno from i join v_lineas l on l.movimiento_id = i.id),
  -- los gastos más grandes: un pago con varias carteras cuenta entero
  gg as (select g.uno, min(g.id::text)::uuid as id, min(g.fecha) as fecha, min(g.categoria) as categoria,
                min(g.nota) as nota, sum(g.monto) as monto, bool_or(g.historico) as historico,
                count(*) as pago_n, jsonb_agg(g.cuenta order by g.created_at, g.id) as pago_cuentas
         from g group by g.uno)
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
      'movimientos',    (select count(distinct uno) from m),
      'n_gastos',       (select count(distinct uno) from g),
      'n_ingresos',     (select count(distinct uno) from i)
    ),
    'gasto_categorias', coalesce((
      select jsonb_agg(x order by x.total desc) from (
        select coalesce(categoria, 'Sin categoría') as categoria, sum(monto) as total, count(distinct uno) as veces
        from gl group by 1) x), '[]'::jsonb),
    'ingreso_categorias', coalesce((
      select jsonb_agg(x order by x.total desc) from (
        select coalesce(categoria, 'Sin categoría') as categoria, sum(monto) as total, count(distinct uno) as veces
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
        select extract(isodow from fecha)::int as dow, sum(monto) as total, count(distinct uno) as veces
        from g group by 1) x), '[]'::jsonb),
    'top_gastos', coalesce((
      select jsonb_agg(to_jsonb(x)) from (
        select gg.id, gg.fecha, (gg.pago_cuentas->>0) as cuenta, gg.categoria, gg.nota, gg.monto, gg.historico,
               (select count(*) from movimiento_partes p where p.movimiento_id = gg.id) as n_partes,
               gg.pago_n, case when gg.pago_n > 1 then gg.pago_cuentas end as pago_cuentas
        from gg order by gg.monto desc, gg.fecha desc limit 5) x), '[]'::jsonb),
    'saldo_diario', coalesce((
      select jsonb_agg(x order by x.fecha) from (
        select fecha, plata, deuda_tc from v_plata_diaria
        where fecha between p_desde and p_hasta) x), '[]'::jsonb)
  );
$$;

-- el buscador: pagina por PAGO (las partes de un pago con varias carteras llegan juntas, nunca
-- partidas entre dos páginas) y 'total' cuenta pagos. Cada fila trae pago_n: cuántas partes tiene
-- su pago en total (si se filtró por cuenta pueden llegar menos).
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
    select m.*, coalesce(m.pago_grupo, m.id) as uno,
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
  u as (
    select f.uno, max(f.fecha) as fecha, max(f.created_at) as ca from f group by f.uno
  ),
  pu as (
    select u.uno from u
    order by u.fecha desc, u.ca desc, u.uno desc
    limit p_limite offset greatest(coalesce(p_offset, 0), 0)
  ),
  pag as (
    select f.*, u.fecha as u_fecha, u.ca as u_ca from f join pu on pu.uno = f.uno join u on u.uno = f.uno
  )
  select jsonb_build_object(
    'total', (select count(*) from u),
    'sumas', (select coalesce(jsonb_object_agg(t.tipo, t.s), '{}'::jsonb)
                from (select f.tipo, sum(f.monto_cat) as s from f group by f.tipo) t),
    'filas', coalesce((
      select jsonb_agg(
               (to_jsonb(p) - 'monto_cat' - 'uno' - 'u_fecha' - 'u_ca')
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
               || case when p.pago_grupo is not null
                       then jsonb_build_object('pago_n', (select count(*) from movimientos x where x.pago_grupo = p.pago_grupo))
                       else '{}'::jsonb end
               order by p.u_fecha desc, p.u_ca desc, p.uno desc, p.created_at, p.id)
      from pag p), '[]'::jsonb)
  );
$$;

-- ---------------------------------------------------------------------
--  2. INTERESES AUTOMÁTICOS (cuentas virtuales: Nequi, Bancolombia…)
--  En la cuenta se pone la tasa (ej. 0,005 % E.A.), si esa tasa es diaria,
--  mensual o efectiva anual, y si el banco liquida (paga) a diario o al mes.
--  liquidar_intereses() (la app la llama al abrir) calcula día por día, con el
--  saldo con que cerró cada día, hasta AYER, y lo anota como UN ingreso por mes
--  ("Intereses de noviembre") en la categoría Intereses:
--    · liquidación diaria: ese ingreso va creciendo cada día del mes;
--    · liquidación mensual: aparece cuando el mes termina.
--  Respeta lo que hagas: si borras ese ingreso, ese mes ya no se vuelve a
--  anotar; si le cambias el monto, la app ya no lo toca. Sin tasa no hace nada.
--  Los saldos negativos no generan intereses. El efectivo y las tarjetas, nunca.
-- ---------------------------------------------------------------------
alter table public.cuentas
  add column if not exists interes_tasa    numeric(10,6),
  add column if not exists interes_periodo text,
  add column if not exists interes_liquida text,
  add column if not exists interes_desde   date;
alter table public.cuentas drop constraint if exists cuentas_interes_ok;
alter table public.cuentas add constraint cuentas_interes_ok check (
  (interes_tasa is null or (interes_tasa >= 0 and interes_tasa <= 100))
  and (interes_periodo is null or interes_periodo in ('dia', 'mes', 'anio'))
  and (interes_liquida is null or interes_liquida in ('diaria', 'mensual')));
comment on column public.cuentas.interes_tasa is 'Tasa de interés en % (ej. 0.005 = 0,005 %). null o 0 = no genera.';
comment on column public.cuentas.interes_periodo is 'De qué periodo es la tasa: dia, mes o anio (efectiva anual, E.A.).';
comment on column public.cuentas.interes_liquida is 'Cuándo se paga: diaria (crece cada día) o mensual (al final del mes).';

create table if not exists public.intereses_liq (
  cuenta        text not null references public.cuentas(id) on update cascade on delete cascade,
  mes           date not null,                       -- primer día del mes
  acumulado     numeric(18,6) not null default 0,    -- lo que va del mes, sin redondear
  hasta         date not null,                       -- último día ya contado
  movimiento_id uuid references public.movimientos(id) on delete set null,
  puesto        numeric(12,2),                       -- el monto que la app le puso al ingreso la última vez
  soltado       boolean not null default false,      -- lo borraste o lo editaste: ese mes ya no se toca
  primary key (cuenta, mes)
);
comment on table public.intereses_liq is 'Los intereses de cada cuenta, mes por mes, y el ingreso que los anota.';
alter table public.intereses_liq enable row level security;

create or replace function public.liquidar_intereses(p_hoy date default null)
returns jsonb
language plpgsql set search_path = public as $$
declare
  v_hoy   date := coalesce(p_hoy, (now() at time zone 'America/Bogota')::date);
  v_fin   date := v_hoy - 1;          -- hoy todavía no termina: se cuenta hasta ayer
  k       record;
  r       record;
  v_ini   date;
  v_rd    numeric;
  v_cat   text;
  v_monto numeric;
  v_fecha date;
  v_mov   movimientos;
  v_id    uuid;
  v_n     int := 0;
  MESES   text[] := array['enero','febrero','marzo','abril','mayo','junio','julio','agosto',
                          'septiembre','octubre','noviembre','diciembre'];
begin
  perform pg_advisory_xact_lock(hashtext('colbily.intereses'));
  for k in select c.id, c.nombre, c.interes_tasa, c.interes_periodo, c.interes_liquida, c.interes_desde,
                  coalesce((select si.monto from saldos_iniciales si where si.cuenta = c.id), 0) as ini
           from cuentas c
           where c.tipo = 'virtual' and c.borrada_en is null
             and coalesce(c.interes_tasa, 0) > 0 and c.interes_periodo is not null loop
    -- desde dónde falta contar
    select max(l.hasta) + 1 into v_ini from intereses_liq l where l.cuenta = k.id;
    v_ini := greatest(coalesce(v_ini, k.interes_desde, v_hoy), coalesce(k.interes_desde, v_hoy));
    -- la tasa de UN día, equivalente a la que se puso
    v_rd := case k.interes_periodo
              when 'dia' then k.interes_tasa / 100
              when 'mes' then power(1 + k.interes_tasa / 100, 12.0 / 365) - 1
              else            power(1 + k.interes_tasa / 100, 1.0 / 365) - 1 end;
    if v_ini <= v_fin then
      insert into intereses_liq as l (cuenta, mes, acumulado, hasta)
      select k.id, date_trunc('month', x.d)::date, sum(greatest(x.saldo, 0) * v_rd), max(x.d)
      from (select dd.d::date as d,
                   k.ini + coalesce((select sum(e.delta) from v_efectos_propios e
                                      where e.cuenta = k.id and e.fecha <= dd.d::date), 0) as saldo
            from generate_series(v_ini, v_fin, interval '1 day') as dd(d)) x
      group by 1, 2
      on conflict (cuenta, mes) do update
        set acumulado = l.acumulado + excluded.acumulado, hasta = greatest(l.hasta, excluded.hasta);
    end if;

    -- anotarlo: un ingreso por mes
    for r in select * from intereses_liq l where l.cuenta = k.id and not l.soltado order by l.mes loop
      v_monto := round(r.acumulado, 2);
      continue when v_monto < 0.01;
      if coalesce(k.interes_liquida, 'diaria') = 'mensual' then
        continue when r.hasta < (r.mes + interval '1 month' - interval '1 day')::date;
        v_fecha := (r.mes + interval '1 month' - interval '1 day')::date;
      else
        v_fecha := r.hasta;
      end if;
      if r.movimiento_id is not null then
        select * into v_mov from movimientos m where m.id = r.movimiento_id;
        if v_mov.monto is distinct from r.puesto then
          -- le cambiaste el monto: es tuyo, la app ya no lo toca
          update intereses_liq set soltado = true where cuenta = r.cuenta and mes = r.mes;
          continue;
        end if;
        if v_mov.monto <> v_monto or (v_mov.fecha <> v_fecha and date_trunc('month', v_mov.fecha) = r.mes) then
          update movimientos set monto = v_monto,
                 fecha = case when date_trunc('month', fecha) = r.mes then v_fecha else fecha end
           where id = r.movimiento_id;
          update intereses_liq set puesto = v_monto where cuenta = r.cuenta and mes = r.mes;
          v_n := v_n + 1;
        end if;
      elsif r.puesto is not null then
        -- ya se había anotado y no está: lo borraste. Ese mes no se vuelve a anotar.
        update intereses_liq set soltado = true where cuenta = r.cuenta and mes = r.mes;
      else
        if v_cat is null then
          select c.nombre into v_cat from categorias c
           where c.tipo = 'ingreso' and c.nombre in ('Intereses', 'Rendimientos')
           order by c.nombre = 'Intereses' desc limit 1;
          if v_cat is null then
            v_cat := case when exists (select 1 from categorias c where lower(c.nombre) = 'intereses')
                          then 'Rendimientos' else 'Intereses' end;
            insert into categorias (nombre, tipo, icono, orden)
            values (v_cat, 'ingreso', '📈',
                    coalesce((select max(c.orden) from categorias c where c.tipo = 'ingreso'), 0) + 1)
            on conflict do nothing;
          end if;
        end if;
        insert into movimientos (tipo, cuenta, monto, fecha, categoria, nota)
        values ('ingreso', k.id, v_monto, v_fecha, v_cat,
                'Intereses de ' || MESES[extract(month from r.mes)::int] || ' ' || extract(year from r.mes)::int)
        returning id into v_id;
        update intereses_liq set movimiento_id = v_id, puesto = v_monto where cuenta = r.cuenta and mes = r.mes;
        v_n := v_n + 1;
      end if;
    end loop;
  end loop;
  return jsonb_build_object('cambios', v_n, 'hasta', v_fin);
end;
$$;

-- ---------------------------------------------------------------------
--  3. CONTAR MONEDAS (opcional: Ajustes › Contar monedas)
--  Normalmente las monedas no se guardan: lo que te devuelven en monedas se
--  pierde y la billetera es solo billetes. Con "contar monedas", una cuenta en
--  efectivo que guarda monedas las lleva como los billetes: las que te
--  devuelven entran, con las que pagas salen, y el saldo es billetes + monedas.
--  · config.contar_monedas: el interruptor de Ajustes.
--  · cuentas.guarda_monedas: cada cuenta en efectivo (se cambia al editarla).
--  · monedero_inicial: las monedas contadas (como billetera_inicial con los billetes).
--  · movimientos.monedas_det ya trae cuáles monedas entraron (+) o salieron (−).
--    En una cuenta que guarda monedas, movimientos.monedas queda en 0 (no se pierde nada).
-- ---------------------------------------------------------------------
alter table public.config  add column if not exists contar_monedas boolean not null default false;
alter table public.cuentas add column if not exists guarda_monedas boolean not null default false;

create table if not exists public.monedero_inicial (
  cuenta         text not null references public.cuentas(id) on update cascade on delete cascade,
  denominacion   int  not null check (denominacion in (50, 100, 200, 500, 1000)),
  cantidad       int  not null default 0 check (cantidad >= 0),
  actualizado_en timestamptz not null default now(),
  primary key (cuenta, denominacion)
);
comment on table public.monedero_inicial is 'Las monedas contadas de cada cuenta en efectivo que guarda monedas.';
alter table public.monedero_inicial enable row level security;

-- las monedas de cada cuenta que guarda monedas: las contadas + lo que entró y salió después
create or replace function public.monederos()
returns table (cuenta text, denominacion int, cantidad int)
language sql stable set search_path = public as $$
  with cajas as (select k.id from cuentas k where k.tipo = 'efectivo' and k.guarda_monedas),
  denoms(d) as (values (50),(100),(200),(500),(1000)),
  anclas as (select c.id as cuenta,
                    coalesce((select max(b.actualizado_en) from monedero_inicial b where b.cuenta = c.id),
                             '-infinity'::timestamptz) as ancla
             from cajas c),
  base as (select c.id as cuenta, dn.d, coalesce(mi.cantidad, 0) as c
           from cajas c cross join denoms dn
           left join monedero_inicial mi on mi.cuenta = c.id and mi.denominacion = dn.d),
  movs as (
    select public.caja_de(m.cuenta, m.cuenta_origen) as cuenta, m.monedas_det as det, 1 as signo, m.created_at
    from movimientos m where m.monedas_det is not null and not m.historico
    union all
    select m.cuenta, m.monedas_det, -1, m.created_at
    from movimientos m
    join cuentas o on o.id = m.cuenta_origen and o.tipo = 'efectivo'
    join cuentas t on t.id = m.cuenta and t.tipo = 'efectivo'
    where m.tipo = 'traslado' and m.monedas_det is not null and not m.historico),
  cambios as (
    select mv.cuenta, kv.key::int as den, sum(kv.value::int * mv.signo) as c
    from movs mv
    join anclas a on a.cuenta = mv.cuenta
    cross join lateral jsonb_each_text(mv.det) kv
    where mv.created_at > a.ancla and kv.key ~ '^[0-9]+$'
    group by 1, 2)
  select b.cuenta, b.d, greatest(b.c + coalesce(ch.c, 0), 0)::int
  from base b left join cambios ch on ch.cuenta = b.cuenta and ch.den = b.d
  order by 1, 2;
$$;

-- prender o apagar "guarda monedas" en una cuenta, con las monedas que tiene ahora.
-- El saldo cambia en lo que valen las monedas (entran al prender, salen al apagar):
-- así el saldo sigue siendo lo que de verdad tienes en la mano.
-- p_monedas: {"1000":2,"500":3,…} · null = las que ya tenía (o ninguna)
create or replace function public.guardar_monedas(p_cuenta text, p_guarda boolean, p_monedas jsonb default null)
returns jsonb
language plpgsql set search_path = public as $$
declare
  k       cuentas;
  v_antes numeric := 0;
  v_ahora numeric := 0;
begin
  select * into k from cuentas where id = p_cuenta for update;
  if not found then raise exception 'Esa cuenta ya no existe'; end if;
  if k.tipo <> 'efectivo' then raise exception 'Solo las cuentas en efectivo guardan monedas'; end if;
  if k.guarda_monedas then
    select coalesce(sum(m.cantidad * m.denominacion), 0) into v_antes from public.monederos() m where m.cuenta = p_cuenta;
  end if;
  if p_guarda then
    if p_monedas is not null or not k.guarda_monedas then
      insert into monedero_inicial as mi (cuenta, denominacion, cantidad, actualizado_en)
      select p_cuenta, dn.d, greatest(coalesce((p_monedas ->> dn.d::text)::int, 0), 0), clock_timestamp()
      from (values (50),(100),(200),(500),(1000)) dn(d)
      on conflict (cuenta, denominacion) do update set cantidad = excluded.cantidad, actualizado_en = excluded.actualizado_en;
    end if;
    update cuentas set guarda_monedas = true where id = p_cuenta;
    select coalesce(sum(m.cantidad * m.denominacion), 0) into v_ahora from public.monederos() m where m.cuenta = p_cuenta;
  else
    update cuentas set guarda_monedas = false where id = p_cuenta;
  end if;
  if v_ahora <> v_antes then
    insert into saldos_iniciales as s (cuenta, monto) values (p_cuenta, v_ahora - v_antes)
    on conflict (cuenta) do update set monto = s.monto + excluded.monto;
  end if;
  return jsonb_build_object('cuenta', p_cuenta, 'guarda', p_guarda, 'monedas', v_ahora, 'cambio', v_ahora - v_antes);
end;
$$;

-- el interruptor de Ajustes: prende (o apaga) las monedas en todas las cuentas en efectivo
create or replace function public.contar_monedas(p_on boolean)
returns jsonb
language plpgsql set search_path = public as $$
declare k record; v_n int := 0;
begin
  update config set contar_monedas = p_on where id = 1;
  for k in select id from cuentas where tipo = 'efectivo' and borrada_en is null
                                    and guarda_monedas is distinct from p_on loop
    perform public.guardar_monedas(k.id, p_on, null);
    v_n := v_n + 1;
  end loop;
  return jsonb_build_object('contar', p_on, 'cuentas', v_n);
end;
$$;
