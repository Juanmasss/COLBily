-- =====================================================================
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

-- ---------------------------------------------------------------------
--  MOVIMIENTOS
--  historico = true  ->  vino de un extracto del banco.
--                        No entra en los saldos actuales, solo en el
--                        historial y en plata_por_mes().
-- ---------------------------------------------------------------------
create table movimientos (
  id uuid primary key default gen_random_uuid(),
  fecha date not null default current_date,
  cuenta text not null check (cuenta in ('TC','efectivo','bancolombia','nequi')),
  tipo text not null check (tipo in ('gasto','ingreso','pago_tc','traslado')),
  categoria text,
  monto numeric(12,2) not null check (monto > 0),
  nota text,
  cuenta_origen text check (cuenta_origen in ('efectivo','bancolombia','nequi')),
  historico boolean not null default false,
  -- cambio neto de la billetera por denominación. Ej: {"50000":-1,"2000":1}
  billetes jsonb,
  -- plata que se fue en monedas y no se guarda (el usuario solo guarda billetes)
  monedas numeric(14,2) not null default 0,
  created_at timestamptz not null default now(),
  constraint movimientos_traslado_check
    check (tipo <> 'traslado' or cuenta_origen is distinct from cuenta)
);

comment on column movimientos.historico is
  'true = vino de los extractos del banco. No entra en los saldos actuales, solo en el historial.';

create index idx_movimientos_fecha     on movimientos (fecha);
create index idx_movimientos_cuenta    on movimientos (cuenta);
create index idx_movimientos_historico on movimientos (historico);

-- ---------------------------------------------------------------------
--  SALDOS Y CONFIGURACIÓN
--  saldos_iniciales -> desde dónde arranca lo que anota el usuario (hoy).
--  saldos_apertura  -> desde dónde arranca el historial de los extractos.
-- ---------------------------------------------------------------------
create table saldos_iniciales (
  cuenta text primary key check (cuenta in ('efectivo','bancolombia','nequi')),
  monto numeric(12,2) not null default 0,
  fecha date not null default current_date
);

insert into saldos_iniciales (cuenta, monto) values
  ('efectivo', 0), ('bancolombia', 0), ('nequi', 0);

create table saldos_apertura (
  cuenta text primary key check (cuenta in ('efectivo','bancolombia','nequi','TC')),
  fecha  date not null,
  monto  numeric(14,2) not null default 0
);

insert into saldos_apertura (cuenta, fecha, monto) values
  ('bancolombia','2025-12-31', 510890.20),
  ('nequi',      '2025-12-31',   4442.97),
  ('efectivo',   '2025-12-31',        0),
  ('TC',         '2025-12-31',        0);

-- ---------------------------------------------------------------------
--  BILLETERA
--  el usuario solo guarda billetes, nunca monedas. Esta tabla es la foto de
--  cuántos billetes hay; se vuelve a escribir desde Ajustes. La función
--  billetera() le suma los movimientos anotados después de esa foto.
--  Billetes en Colombia: 2.000 5.000 10.000 20.000 50.000 100.000
-- ---------------------------------------------------------------------
create table billetera_inicial (
  denominacion   int primary key
                 check (denominacion in (2000,5000,10000,20000,50000,100000)),
  cantidad       int not null default 0 check (cantidad >= 0),
  actualizado_en timestamptz not null default now()
);

insert into billetera_inicial (denominacion, cantidad) values
  (2000,0),(5000,0),(10000,0),(20000,0),(50000,0),(100000,0);

create table config (
  id int primary key default 1 check (id = 1),
  dia_corte_tc int not null default 15
);

insert into config (id, dia_corte_tc) values (1, 15);

-- ---------------------------------------------------------------------
--  CATEGORÍAS
-- ---------------------------------------------------------------------
create table categorias (
  id uuid primary key default gen_random_uuid(),
  nombre text not null unique,
  tipo text not null check (tipo in ('gasto','ingreso')),
  icono text not null default '•',
  orden int not null default 99
);

insert into categorias (nombre, tipo, icono, orden) values
  ('Suscripciones','gasto','📺',1),
  ('Seguro moto','gasto','🛡️',2),
  ('Deuda moto','gasto','🏍️',3),
  ('Mantenimiento moto','gasto','🔧',4),
  ('Gasolina','gasto','⛽',5),
  ('Servicios casa','gasto','🏠',6),
  ('Cuota celular','gasto','📲',7),
  ('Gimnasio','gasto','🏋️',8),
  ('Mercado','gasto','🛒',9),
  ('Salud / Farmacia','gasto','💊',10),
  ('Transporte','gasto','🚕',11),
  ('Comida','gasto','🍽️',12),
  ('Software / IA','gasto','🤖',13),
  ('Juegos','gasto','🎮',14),
  ('Salidas','gasto','🍔',15),
  ('Motiladas','gasto','💈',16),
  ('Claro / datos','gasto','📱',17),
  ('Ajuste de cuadre','gasto','⚖️',98),
  ('Otro','gasto','✳️',99),
  ('Cobro suscripciones','ingreso','💸',1),
  ('Desarrollo de software','ingreso','💻',2),
  ('Nómina','ingreso','🧾',3),
  ('Trabajos sueltos','ingreso','🛠️',4),
  ('Préstamos que me pagan','ingreso','🤝',5),
  ('Trabajos para mis papás','ingreso','👨‍👩‍👦',6),
  ('Ventas','ingreso','🏷️',7),
  ('Regalos / bonos','ingreso','🎁',8),
  ('Reembolsos','ingreso','↩️',9),
  ('Otro ingreso','ingreso','✳️',99);

-- ---------------------------------------------------------------------
--  COBROS DE SUSCRIPCIONES
-- ---------------------------------------------------------------------
create table personas (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  dia_cobro int not null default 1 check (dia_cobro between 1 and 28),
  activo boolean not null default true,
  orden int not null default 99,
  created_at timestamptz not null default now()
);

create table servicios_persona (
  id uuid primary key default gen_random_uuid(),
  persona_id uuid not null references personas(id) on delete cascade,
  servicio text not null,
  monto numeric(12,2) not null default 0
);
create index idx_serv_persona on servicios_persona(persona_id);

create table pagos_suscripcion (
  id uuid primary key default gen_random_uuid(),
  persona_id uuid not null references personas(id) on delete cascade,
  mes date not null,                                  -- primer día del mes
  monto numeric(12,2) not null,
  movimiento_id uuid references movimientos(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (persona_id, mes)
);
create index idx_pagos_mes on pagos_suscripcion(mes);

-- =====================================================================
--  VISTAS: cada movimiento partido en (fecha, cuenta, delta)
--  En cuentas de plata, delta > 0 = entra plata.
--  En la TC, delta > 0 = sube la deuda.
-- =====================================================================
create or replace view public.v_efectos as
  select fecha, cuenta,
         case when cuenta = 'TC'
              then case tipo when 'gasto' then monto when 'ingreso' then -monto else 0 end
              else case tipo when 'gasto' then -monto
                             when 'ingreso' then monto
                             when 'traslado' then monto
                             else 0 end
         end as delta
  from movimientos
  where tipo <> 'pago_tc'
union all
  select fecha, cuenta, -monto from movimientos where tipo = 'pago_tc'
union all
  select fecha, cuenta_origen, -monto
  from movimientos
  where cuenta_origen is not null and tipo in ('traslado','pago_tc')
union all
  -- lo que se fue en monedas también sale de la billetera
  select fecha, 'efectivo', -monedas from movimientos where monedas <> 0;

-- lo mismo pero SOLO con lo que anota el usuario (sin los extractos)
create or replace view public.v_efectos_propios as
  select fecha, cuenta,
         case when cuenta = 'TC'
              then case tipo when 'gasto' then monto when 'ingreso' then -monto else 0 end
              else case tipo when 'gasto' then -monto
                             when 'ingreso' then monto
                             when 'traslado' then monto
                             else 0 end
         end as delta
  from movimientos where tipo <> 'pago_tc' and not historico
union all
  select fecha, cuenta, -monto from movimientos where tipo = 'pago_tc' and not historico
union all
  select fecha, cuenta_origen, -monto from movimientos
  where cuenta_origen is not null and tipo in ('traslado','pago_tc') and not historico
union all
  select fecha, 'efectivo', -monedas from movimientos where monedas <> 0 and not historico;

-- saldo de cada cuenta, día por día, desde saldos_apertura
create or replace view public.v_saldos_diarios as
with cal as (
  select generate_series(
           (select min(fecha) from saldos_apertura),
           greatest(current_date, (select max(fecha) from movimientos)),
           interval '1 day')::date as fecha
),
ctas as (select cuenta, monto from saldos_apertura),
dia as (select fecha, cuenta, sum(delta) as delta from v_efectos group by 1,2)
select c.fecha,
       k.cuenta,
       k.monto + sum(coalesce(d.delta,0)) over (partition by k.cuenta order by c.fecha) as saldo
from cal c
cross join ctas k
left join dia d on d.fecha = c.fecha and d.cuenta = k.cuenta;

create or replace view public.v_plata_diaria as
select fecha,
       sum(saldo) filter (where cuenta <> 'TC') as plata,
       coalesce(max(saldo) filter (where cuenta = 'TC'), 0) as deuda_tc,
       coalesce(max(saldo) filter (where cuenta = 'efectivo'), 0) as efectivo,
       coalesce(max(saldo) filter (where cuenta = 'bancolombia'), 0) as bancolombia,
       coalesce(max(saldo) filter (where cuenta = 'nequi'), 0) as nequi
from v_saldos_diarios
group by fecha;

-- =====================================================================
--  PLATA POR MES — cuánta plata tuve, mi máximo, y qué entró y salió
-- =====================================================================
create or replace function public.plata_por_mes()
returns table (
  mes date, plata_max numeric, dia_del_max date, plata_min numeric,
  plata_fin numeric, plata_promedio numeric,
  entradas numeric, salidas numeric, neto numeric,
  efectivo_fin numeric, bancolombia_fin numeric, nequi_fin numeric,
  gastado_con_tc numeric, pagado_a_la_tc numeric, deuda_tc_fin numeric
)
language sql security definer set search_path = public as $$
with d as (select * from v_plata_diaria),
porm as (
  select date_trunc('month', fecha)::date as mes,
         max(plata) as plata_max, min(plata) as plata_min,
         round(avg(plata),2) as plata_promedio,
         (array_agg(plata       order by fecha desc))[1] as plata_fin,
         (array_agg(fecha       order by plata desc, fecha))[1] as dia_del_max,
         (array_agg(efectivo    order by fecha desc))[1] as efectivo_fin,
         (array_agg(bancolombia order by fecha desc))[1] as bancolombia_fin,
         (array_agg(nequi       order by fecha desc))[1] as nequi_fin,
         (array_agg(deuda_tc    order by fecha desc))[1] as deuda_tc_fin
  from d group by 1
),
flujo as (
  select date_trunc('month', fecha)::date as mes,
         coalesce(sum(monto) filter (where tipo='ingreso' and cuenta <> 'TC'
                                       and categoria is distinct from 'Ajuste de cuadre'),0) as entradas,
         coalesce(sum(monto) filter (where (tipo='gasto' and cuenta <> 'TC'
                                            and categoria is distinct from 'Ajuste de cuadre')
                                        or tipo='pago_tc'),0) as salidas,
         coalesce(sum(monto) filter (where tipo='gasto' and cuenta='TC'),0) as gastado_con_tc,
         coalesce(sum(monto) filter (where tipo='pago_tc'),0)               as pagado_a_la_tc
  from movimientos group by 1
)
select p.mes, p.plata_max, p.dia_del_max, p.plata_min, p.plata_fin, p.plata_promedio,
       coalesce(f.entradas,0), coalesce(f.salidas,0),
       coalesce(f.entradas,0) - coalesce(f.salidas,0),
       p.efectivo_fin, p.bancolombia_fin, p.nequi_fin,
       coalesce(f.gastado_con_tc,0), coalesce(f.pagado_a_la_tc,0), p.deuda_tc_fin
from porm p left join flujo f using (mes)
where p.mes >= date_trunc('month', (select min(fecha) from movimientos))
order by p.mes;
$$;

-- el día que más (y menos) plata tuve
create or replace function public.pico_plata()
returns table (resumen text)
language sql security definer set search_path = public as $$
  with m as (select fecha, plata from v_plata_diaria order by plata desc, fecha limit 1),
       h as (select fecha, plata from v_plata_diaria order by plata asc, fecha limit 1)
  select 'Máximo: $' || to_char((select plata from m),'FM999,999,999')
       || ' el ' || to_char((select fecha from m),'DD "de" TMMonth')
       || E'\nMínimo: $' || to_char((select plata from h),'FM999,999,999')
       || ' el ' || to_char((select fecha from h),'DD "de" TMMonth');
$$;

-- gastos por categoría de un mes ('2026-05-01' o null = mes actual)
create or replace function public.gastos_por_categoria(p_mes date default null)
returns table (categoria text, total numeric, veces bigint, porcentaje numeric)
language sql security definer set search_path = public as $$
  with base as (
    select coalesce(m.categoria,'Sin categoría') as cat, m.monto
    from movimientos m
    where m.tipo = 'gasto'
      and m.categoria is distinct from 'Ajuste de cuadre'
      and date_trunc('month', m.fecha) = date_trunc('month', coalesce(p_mes, current_date))
  )
  select cat, sum(monto), count(*),
         round(100 * sum(monto) / nullif((select sum(monto) from base),0), 1)
  from base group by cat order by 2 desc;
$$;

-- ---------------------------------------------------------------------
--  billetera() — cuántos billetes hay de cada uno, ahora mismo.
--  Arranca en la foto de billetera_inicial y le suma el campo `billetes`
--  de todo movimiento anotado después de esa foto.
-- ---------------------------------------------------------------------
create or replace function public.billetera()
returns table (denominacion int, cantidad int, subtotal numeric)
language plpgsql security definer set search_path = public as $$
declare v_ancla timestamptz;
begin
  select coalesce(max(actualizado_en), '-infinity'::timestamptz)
    into v_ancla from billetera_inicial;

  return query
  with denoms(d) as (values (2000),(5000),(10000),(20000),(50000),(100000)),
  base as (
    select dn.d as den, coalesce(bi.cantidad,0) as c
    from denoms dn left join billetera_inicial bi on bi.denominacion = dn.d
  ),
  cambios as (
    select kv.key::int as den, sum(kv.value::int) as c
    from movimientos m
    cross join lateral jsonb_each_text(m.billetes) kv
    where m.billetes is not null and not m.historico and m.created_at > v_ancla
    group by 1
  )
  select b.den,
         (b.c + coalesce(ch.c,0))::int,
         ((b.c + coalesce(ch.c,0)) * b.den)::numeric
  from base b left join cambios ch on ch.den = b.den
  order by b.den;
end;
$$;

-- ---------------------------------------------------------------------
--  SALDOS ACTUALES — la que consume el atajo del iPhone.
--  Solo cuenta lo que el usuario anota (historico = false).
-- ---------------------------------------------------------------------
create or replace function public.saldos()
returns table (resumen text)
language plpgsql security definer set search_path = public as $$
declare
  v_dia_corte int; v_fecha_corte date;
  v_ef numeric; v_ba numeric; v_ne numeric;
  v_tc_pend numeric; v_tc_corte numeric; v_tc_total numeric;
begin
  select dia_corte_tc into v_dia_corte from config where id = 1;
  v_fecha_corte := make_date(extract(year from current_date)::int,
                             extract(month from current_date)::int,
                             least(v_dia_corte, 28));
  if current_date < v_fecha_corte then
    v_fecha_corte := v_fecha_corte - interval '1 month';
  end if;

  select coalesce((select monto from saldos_iniciales where cuenta='efectivo'),0)
       + coalesce((select sum(delta) from v_efectos_propios where cuenta='efectivo'),0) into v_ef;
  select coalesce((select monto from saldos_iniciales where cuenta='bancolombia'),0)
       + coalesce((select sum(delta) from v_efectos_propios where cuenta='bancolombia'),0) into v_ba;
  select coalesce((select monto from saldos_iniciales where cuenta='nequi'),0)
       + coalesce((select sum(delta) from v_efectos_propios where cuenta='nequi'),0) into v_ne;
  select coalesce((select sum(delta) from v_efectos_propios where cuenta='TC'),0) into v_tc_pend;

  select coalesce(sum(monto),0) into v_tc_corte
  from movimientos
  where cuenta='TC' and tipo='gasto' and fecha >= v_fecha_corte and not historico;

  select coalesce((select saldo from v_saldos_diarios where cuenta='TC' order by fecha desc limit 1),0)
    into v_tc_total;

  return query select
    'Efectivo: $'    || to_char(v_ef,'FM999,999,999') || E'\n' ||
    'Bancolombia: $' || to_char(v_ba,'FM999,999,999') || E'\n' ||
    'Nequi: $'       || to_char(v_ne,'FM999,999,999') || E'\n' ||
    'Total: $'       || to_char(v_ef+v_ba+v_ne,'FM999,999,999') || E'\n\n' ||
    'TC anotada por ti: $'   || to_char(v_tc_pend,'FM999,999,999') || E'\n' ||
    'TC corte actual: $'     || to_char(v_tc_corte,'FM999,999,999') || E'\n' ||
    'TC real con extractos: $' || to_char(v_tc_total,'FM999,999,999');
end;
$$;

grant execute on function public.saldos()                    to anon;
grant execute on function public.billetera()                 to anon;
grant execute on function public.plata_por_mes()             to anon;
grant execute on function public.pico_plata()                to anon;
grant execute on function public.gastos_por_categoria(date)  to anon;
grant select on public.v_efectos, public.v_efectos_propios,
                public.v_saldos_diarios, public.v_plata_diaria to anon;

-- =====================================================================
--  MOVIMIENTOS, DATOS Y CATEGORÍAS (lo que usa el dashboard)
--  El navegador ya no baja todos los movimientos: los saldos, la
--  búsqueda y las gráficas se calculan aquí.
-- =====================================================================

-- quita tildes y pasa a minúscula, para buscar "almuerzo" = "Almuérzo"
create or replace function public.sin_tildes(t text)
returns text language sql immutable set search_path = public as $$
  select translate(lower(coalesce(t,'')), 'áéíóúüñàèìòùâêîôû', 'aeiouunaeiouaeiou');
$$;

-- ---------------------------------------------------------------------
--  saldos_actuales(hoy) — las tarjetas del inicio, en números.
--  Mismo cálculo que saldos() (solo lo anotado a mano, historico=false),
--  pero en columnas y con el "hoy" del teléfono para el corte de la TC.
-- ---------------------------------------------------------------------
create or replace function public.saldos_actuales(p_hoy date default null)
returns table (efectivo numeric, bancolombia numeric, nequi numeric, total numeric,
               tc_por_pagar numeric, tc_corte numeric, tc_real numeric, desde_corte date)
language plpgsql stable set search_path = public as $$
declare
  v_hoy date := coalesce(p_hoy, current_date);
  v_dc  int;
  v_fc  date;
begin
  select least(greatest(coalesce(c.dia_corte_tc, 15), 1), 28) into v_dc from config c where c.id = 1;
  v_fc := make_date(extract(year from v_hoy)::int, extract(month from v_hoy)::int, coalesce(v_dc, 15));
  if v_hoy < v_fc then v_fc := (v_fc - interval '1 month')::date; end if;

  return query
  with s as (
    select k.cta,
           coalesce((select si.monto from saldos_iniciales si where si.cuenta = k.cta), 0)
         + coalesce((select sum(e.delta) from v_efectos_propios e where e.cuenta = k.cta), 0) as saldo
    from unnest(array['efectivo','bancolombia','nequi','TC']) as k(cta)
  )
  select max(s.saldo) filter (where s.cta = 'efectivo'),
         max(s.saldo) filter (where s.cta = 'bancolombia'),
         max(s.saldo) filter (where s.cta = 'nequi'),
         sum(s.saldo) filter (where s.cta <> 'TC'),
         max(s.saldo) filter (where s.cta = 'TC'),
         (select coalesce(sum(m.monto), 0) from movimientos m
           where m.cuenta = 'TC' and m.tipo = 'gasto' and not m.historico and m.fecha >= v_fc),
         coalesce((select a.monto from saldos_apertura a where a.cuenta = 'TC'), 0)
         + coalesce((select sum(e.delta) from v_efectos e
                      where e.cuenta = 'TC' and e.fecha >= (select min(a.fecha) from saldos_apertura a)), 0),
         v_fc
  from s;
end;
$$;

-- ---------------------------------------------------------------------
--  buscar_movimientos(...) — la lista de Movimientos y su buscador.
--  Todos los filtros son opcionales (null = no filtra). Devuelve una
--  página (p_limite / p_offset; p_limite null = todos), el total que
--  coincide y la suma por tipo.
--  p_cuentas: 'efectivo','bancolombia','nequi','TC'. Un movimiento entra
--  si la cuenta es la de destino o la de origen (traslados, pagos TC).
--  p_texto busca en el resumen y en la categoría, sin tildes, y cada
--  palabra tiene que aparecer.
-- ---------------------------------------------------------------------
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
    select m.*
    from movimientos m
    where (p_desde is null or m.fecha >= p_desde)
      and (p_hasta is null or m.fecha <= p_hasta)
      and (coalesce(cardinality(p_tipos), 0) = 0 or m.tipo = any(p_tipos))
      and (coalesce(cardinality(p_cuentas), 0) = 0
           or m.cuenta = any(p_cuentas) or m.cuenta_origen = any(p_cuentas))
      and (p_categoria is null or m.categoria = p_categoria)
      and (p_origen is null
           or (p_origen = 'mios' and not m.historico)
           or (p_origen = 'extractos' and m.historico))
      and (nullif(btrim(p_texto), '') is null or not exists (
            select 1
            from unnest(string_to_array(public.sin_tildes(btrim(p_texto)), ' ')) w
            where w <> ''
              and strpos(public.sin_tildes(coalesce(m.nota, '') || ' ' || coalesce(m.categoria, '')), w) = 0))
  ),
  pag as (
    select f.* from f
    order by f.fecha desc, f.created_at desc, f.id desc
    limit p_limite offset greatest(coalesce(p_offset, 0), 0)
  )
  select jsonb_build_object(
    'total', (select count(*) from f),
    'sumas', (select coalesce(jsonb_object_agg(t.tipo, t.s), '{}'::jsonb)
                from (select f.tipo, sum(f.monto) as s from f group by f.tipo) t),
    'filas', coalesce((
      select jsonb_agg(
               to_jsonb(p) || jsonb_build_object('cobro_de',
                 (select pe.nombre from pagos_suscripcion ps
                    join personas pe on pe.id = ps.persona_id
                   where ps.movimiento_id = p.id limit 1))
               order by p.fecha desc, p.created_at desc, p.id desc)
      from pag p), '[]'::jsonb)
  );
$$;

-- ---------------------------------------------------------------------
--  datos_periodo(desde, hasta) — todo lo que pintan las gráficas de un
--  mes o un año, ya agrupado. Incluye lo de los extractos (como
--  plata_por_mes). "Ajuste de cuadre" no cuenta como gasto ni ingreso.
--  entradas / salidas usan la misma regla que plata_por_mes():
--    entradas = ingresos a cuentas de plata
--    salidas  = gastos desde cuentas de plata + pagos a la TC
-- ---------------------------------------------------------------------
create or replace function public.datos_periodo(p_desde date, p_hasta date)
returns jsonb
language sql stable set search_path = public as $$
  with m as (select * from movimientos where fecha between p_desde and p_hasta),
  g as (select * from m where tipo = 'gasto'   and categoria is distinct from 'Ajuste de cuadre'),
  i as (select * from m where tipo = 'ingreso' and categoria is distinct from 'Ajuste de cuadre')
  select jsonb_build_object(
    'desde', p_desde,
    'hasta', p_hasta,
    'resumen', jsonb_build_object(
      'entradas',       (select coalesce(sum(monto), 0) from i where cuenta <> 'TC'),
      'salidas',        (select coalesce(sum(monto), 0) from g where cuenta <> 'TC')
                      + (select coalesce(sum(monto), 0) from m where tipo = 'pago_tc'),
      'gastos',         (select coalesce(sum(monto), 0) from g),
      'ingresos',       (select coalesce(sum(monto), 0) from i),
      'gastado_con_tc', (select coalesce(sum(monto), 0) from g where cuenta = 'TC'),
      'pagado_a_la_tc', (select coalesce(sum(monto), 0) from m where tipo = 'pago_tc'),
      'traslados',      (select coalesce(sum(monto), 0) from m where tipo = 'traslado'),
      'movimientos',    (select count(*) from m),
      'n_gastos',       (select count(*) from g),
      'n_ingresos',     (select count(*) from i)
    ),
    'gasto_categorias', coalesce((
      select jsonb_agg(x order by x.total desc) from (
        select coalesce(categoria, 'Sin categoría') as categoria, sum(monto) as total, count(*) as veces
        from g group by 1) x), '[]'::jsonb),
    'ingreso_categorias', coalesce((
      select jsonb_agg(x order by x.total desc) from (
        select coalesce(categoria, 'Sin categoría') as categoria, sum(monto) as total, count(*) as veces
        from i group by 1) x), '[]'::jsonb),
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
               coalesce(sum(monto) filter (where tipo = 'ingreso' and cuenta <> 'TC' and categoria is distinct from 'Ajuste de cuadre'), 0) as entradas,
               coalesce(sum(monto) filter (where (tipo = 'gasto' and cuenta <> 'TC' and categoria is distinct from 'Ajuste de cuadre')
                                               or tipo = 'pago_tc'), 0) as salidas
        from m group by 1) x), '[]'::jsonb),
    'dia_semana', coalesce((
      select jsonb_agg(x order by x.dow) from (
        select extract(isodow from fecha)::int as dow, sum(monto) as total, count(*) as veces
        from g group by 1) x), '[]'::jsonb),
    'top_gastos', coalesce((
      select jsonb_agg(to_jsonb(x)) from (
        select id, fecha, cuenta, categoria, nota, monto, historico
        from g order by monto desc, fecha desc limit 5) x), '[]'::jsonb),
    'saldo_diario', coalesce((
      select jsonb_agg(x order by x.fecha) from (
        select fecha, plata, deuda_tc from v_plata_diaria
        where fecha between p_desde and p_hasta) x), '[]'::jsonb)
  );
$$;

-- gasto por categoría de cada mes (para "categorías mes a mes")
create or replace function public.gastos_categoria_por_mes()
returns table (mes date, categoria text, total numeric)
language sql stable set search_path = public as $$
  select date_trunc('month', fecha)::date, coalesce(categoria, 'Sin categoría'), sum(monto)
  from movimientos
  where tipo = 'gasto' and categoria is distinct from 'Ajuste de cuadre'
  group by 1, 2
  order by 1, 3 desc;
$$;

-- =====================================================================
--  CATEGORÍAS: crear, editar, ordenar y borrar
--  movimientos.categoria guarda el NOMBRE, así que renombrar actualiza
--  también los movimientos. "Ajuste de cuadre" y "Cobro suscripciones"
--  los usa la app por dentro: no se renombran ni se borran.
-- =====================================================================
create or replace function public.categorias_uso()
returns table (id uuid, nombre text, tipo text, icono text, orden int, usos bigint)
language sql stable set search_path = public as $$
  select c.id, c.nombre, c.tipo, c.icono, c.orden,
         (select count(*) from movimientos m where m.categoria = c.nombre)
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
  v_nombre text := btrim(coalesce(p_nombre, ''));
  v_icono  text := coalesce(nullif(btrim(coalesce(p_icono, '')), ''), '•');
  v_usos   bigint;
  v_orden  int;
begin
  if v_nombre = '' then raise exception 'La categoría necesita un nombre'; end if;
  if length(v_nombre) > 40 then raise exception 'El nombre es muy largo (máximo 40 letras)'; end if;
  if p_tipo is null or p_tipo not in ('gasto', 'ingreso') then raise exception 'El tipo tiene que ser gasto o ingreso'; end if;
  if exists (select 1 from categorias c where lower(c.nombre) = lower(v_nombre) and c.id is distinct from p_id) then
    raise exception 'Ya existe una categoría llamada "%"', v_nombre;
  end if;

  if p_id is null then
    select coalesce(max(c.orden), 0) + 1 into v_orden
    from categorias c
    where c.tipo = p_tipo and c.nombre not in ('Otro', 'Otro ingreso', 'Ajuste de cuadre');
    insert into categorias (nombre, tipo, icono, orden)
    values (v_nombre, p_tipo, v_icono, v_orden)
    returning * into v_new;
    -- "Otro" / "Otro ingreso" siguen de últimas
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
  select count(*) into v_usos from movimientos m where m.categoria = v_old.nombre;
  if p_tipo <> v_old.tipo and v_usos > 0 then
    raise exception 'No se puede pasar de % a % porque ya tiene % movimientos', v_old.tipo, p_tipo, v_usos;
  end if;

  update categorias c set nombre = v_nombre, tipo = p_tipo, icono = v_icono
  where c.id = p_id returning * into v_new;
  if v_nombre <> v_old.nombre then
    update movimientos m set categoria = v_nombre where m.categoria = v_old.nombre;
  end if;
  return to_jsonb(v_new) || jsonb_build_object('usos', v_usos);
end;
$$;

create or replace function public.borrar_categoria(p_id uuid, p_mover_a text default null)
returns integer                 -- cuántos movimientos se pasaron a la otra categoría
language plpgsql set search_path = public as $$
declare
  v      categorias;
  v_dest categorias;
  v_n    int;
begin
  select * into v from categorias c where c.id = p_id for update;
  if not found then raise exception 'Esa categoría ya no existe'; end if;
  if v.nombre in ('Ajuste de cuadre', 'Cobro suscripciones') then
    raise exception '"%" la usa la app por dentro y no se puede borrar', v.nombre;
  end if;
  if (select count(*) from categorias c where c.tipo = v.tipo) <= 1 then
    raise exception 'Tiene que quedar al menos una categoría de %', v.tipo;
  end if;

  select count(*) into v_n from movimientos m where m.categoria = v.nombre;
  if v_n > 0 then
    if p_mover_a is null then
      raise exception 'Tiene % movimientos: escoge a qué categoría pasarlos', v_n;
    end if;
    select * into v_dest from categorias c where c.nombre = p_mover_a;
    if not found or v_dest.id = v.id then
      raise exception 'Escoge otra categoría para pasar los movimientos';
    end if;
    if v_dest.tipo <> v.tipo then
      raise exception 'Los movimientos tienen que pasar a una categoría de %', v.tipo;
    end if;
    update movimientos m set categoria = v_dest.nombre where m.categoria = v.nombre;
  end if;

  delete from categorias c where c.id = p_id;
  return v_n;
end;
$$;

-- guarda el orden: el primero del arreglo queda de primero
create or replace function public.ordenar_categorias(p_ids uuid[])
returns void
language sql set search_path = public as $$
  update categorias c set orden = x.i
  from unnest(p_ids) with ordinality as x(id, i)
  where c.id = x.id;
$$;

grant execute on function public.sin_tildes(text)                          to anon;
grant execute on function public.saldos_actuales(date)                     to anon;
grant execute on function public.buscar_movimientos(date, date, text[], text[], text, text, text, int, int) to anon;
grant execute on function public.datos_periodo(date, date)                 to anon;
grant execute on function public.gastos_categoria_por_mes()                to anon;
grant execute on function public.categorias_uso()                          to anon;
grant execute on function public.guardar_categoria(uuid, text, text, text) to anon;
grant execute on function public.borrar_categoria(uuid, text)              to anon;
grant execute on function public.ordenar_categorias(uuid[])                to anon;

-- =====================================================================
--  MONEDAS, COMPRAS A CUOTAS CON LA TC Y COBROS POR MES (septiembre 2026)
--  Va después de todo lo anterior: agrega columnas y reemplaza vistas y
--  funciones (saldos_actuales, saldos) con la versión que usa el dashboard.
-- =====================================================================

-- ---------- MOVIMIENTOS: monedas y cuotas ----------
alter table public.movimientos
  add column if not exists monedas_det  jsonb,
  add column if not exists cuotas       int           check (cuotas between 1 and 72),
  add column if not exists cuota_valor  numeric(14,2) check (cuota_valor > 0),
  add column if not exists tasa_mensual numeric(9,4)  check (tasa_mensual >= 0);

comment on column public.movimientos.monedas is
  'Monedas recibidas − monedas entregadas (el usuario no guarda monedas: no entran a la billetera). '
  'Positivo = se fue plata en monedas; negativo = se pagó con monedas que no estaban en la billetera.';
comment on column public.movimientos.monedas_det is
  'Monedas por denominación, cuando se dijeron una por una. Ej: {"1000":-2} = entregué 2 de $1.000';
comment on column public.movimientos.cuotas is
  'Compras con la TC: a cuántas cuotas. null o 1 = una sola, sin intereses.';
comment on column public.movimientos.cuota_valor is
  'Valor de cada cuota (capital + intereses) cuando cuotas > 1.';
comment on column public.movimientos.tasa_mensual is
  'Tasa de interés mensual (%) de la compra a cuotas.';

-- lo que suma a la deuda de la TC una compra: con cuotas, lo que se termina pagando
create or replace view public.v_efectos as
  select fecha, cuenta,
         case when cuenta = 'TC'
              then case tipo when 'gasto' then case when coalesce(cuotas, 1) > 1 and cuota_valor is not null
                                                    then cuota_valor * cuotas else monto end
                             when 'ingreso' then -monto else 0 end
              else case tipo when 'gasto' then -monto
                             when 'ingreso' then monto
                             when 'traslado' then monto
                             else 0 end
         end as delta
  from movimientos
  where tipo <> 'pago_tc'
union all
  select fecha, cuenta, -monto from movimientos where tipo = 'pago_tc'
union all
  select fecha, cuenta_origen, -monto
  from movimientos
  where cuenta_origen is not null and tipo in ('traslado','pago_tc')
union all
  -- monedas: las que se van restan, las que se usaron para pagar no salieron de la billetera
  select fecha, 'efectivo', -monedas from movimientos where monedas <> 0;

create or replace view public.v_efectos_propios as
  select fecha, cuenta,
         case when cuenta = 'TC'
              then case tipo when 'gasto' then case when coalesce(cuotas, 1) > 1 and cuota_valor is not null
                                                    then cuota_valor * cuotas else monto end
                             when 'ingreso' then -monto else 0 end
              else case tipo when 'gasto' then -monto
                             when 'ingreso' then monto
                             when 'traslado' then monto
                             else 0 end
         end as delta
  from movimientos where tipo <> 'pago_tc' and not historico
union all
  select fecha, cuenta, -monto from movimientos where tipo = 'pago_tc' and not historico
union all
  select fecha, cuenta_origen, -monto from movimientos
  where cuenta_origen is not null and tipo in ('traslado','pago_tc') and not historico
union all
  select fecha, 'efectivo', -monedas from movimientos where monedas <> 0 and not historico;

-- ---------- TARJETA: cortes ----------
-- el corte en el que cae una fecha: el día de corte de ese mes si ya llegó, si no el del mes anterior
create or replace function public.tc_periodo(p_fecha date, p_dia int)
returns date language sql immutable set search_path = public as $$
  select case when p_fecha >= make_date(extract(year from p_fecha)::int, extract(month from p_fecha)::int, p_dia)
              then make_date(extract(year from p_fecha)::int, extract(month from p_fecha)::int, p_dia)
              else (make_date(extract(year from p_fecha)::int, extract(month from p_fecha)::int, p_dia)
                    - interval '1 month')::date end;
$$;

-- cada cobro de la TC en el corte en que se factura: una compra a 3 cuotas son
-- 3 cobros de "cuota_valor" en 3 cortes seguidos; a 1 cuota, el monto completo.
create or replace function public.tc_cargos(p_dia int)
returns table (periodo date, valor numeric, movimiento_id uuid, cuota int)
language sql stable set search_path = public as $$
  select (public.tc_periodo(m.fecha, p_dia) + make_interval(months => k.k))::date,
         case when coalesce(m.cuotas, 1) > 1
              then coalesce(m.cuota_valor, round(m.monto / m.cuotas, 2)) else m.monto end,
         m.id, k.k + 1
  from movimientos m
  cross join lateral generate_series(0, coalesce(m.cuotas, 1) - 1) as k(k)
  where m.cuenta = 'TC' and m.tipo = 'gasto' and not m.historico
  union all
  select public.tc_periodo(m.fecha, p_dia), -m.monto, m.id, 1
  from movimientos m
  where m.cuenta = 'TC' and m.tipo = 'ingreso' and not m.historico;
$$;

-- ---------------------------------------------------------------------
--  saldos_actuales(hoy) — las tarjetas del inicio.
--  TC:  corte anterior = lo facturado en cortes que ya cerraron − lo pagado
--       corte actual   = lo que se factura en el corte que va corriendo
--                        (compras de ahora + cuotas de compras viejas)
--       total a pagar  = los dos juntos
--       cuotas futuras = cuotas que caen en cortes que todavía no empiezan
-- ---------------------------------------------------------------------
drop function if exists public.saldos_actuales(date);
create function public.saldos_actuales(p_hoy date default null)
returns table (efectivo numeric, bancolombia numeric, nequi numeric, total numeric,
               tc_corte_anterior numeric, tc_corte_actual numeric, tc_total_pagar numeric,
               tc_cuotas_futuras numeric, tc_deuda_total numeric,
               corte_desde date, corte_hasta date)
language plpgsql stable set search_path = public as $$
declare
  v_hoy date := coalesce(p_hoy, (now() at time zone 'America/Bogota')::date);
  v_dc  int;
  v_c0  date;
  v_ant numeric; v_act numeric; v_fut numeric; v_pag numeric; v_resta numeric;
begin
  select least(greatest(coalesce(c.dia_corte_tc, 15), 1), 28) into v_dc from config c where c.id = 1;
  v_dc := coalesce(v_dc, 15);
  v_c0 := public.tc_periodo(v_hoy, v_dc);

  select coalesce(sum(c.valor) filter (where c.periodo <  v_c0), 0),
         coalesce(sum(c.valor) filter (where c.periodo =  v_c0), 0),
         coalesce(sum(c.valor) filter (where c.periodo >  v_c0), 0)
    into v_ant, v_act, v_fut
  from public.tc_cargos(v_dc) c;
  select coalesce(sum(m.monto), 0) into v_pag
  from movimientos m where m.tipo = 'pago_tc' and not m.historico;

  -- lo pagado (y las devoluciones) cubre primero lo más viejo: lo que queda se reparte
  -- desde lo más nuevo (cuotas futuras, luego el corte actual) y el resto es del corte anterior
  v_resta := greatest(v_ant + v_act + v_fut - v_pag, 0);
  v_fut   := least(greatest(v_fut, 0), v_resta);
  v_act   := least(greatest(v_act, 0), v_resta - v_fut);
  v_ant   := v_resta - v_fut - v_act;

  return query
  with s as (
    select k.cta,
           coalesce((select si.monto from saldos_iniciales si where si.cuenta = k.cta), 0)
         + coalesce((select sum(e.delta) from v_efectos_propios e where e.cuenta = k.cta), 0) as saldo
    from unnest(array['efectivo','bancolombia','nequi','TC']) as k(cta)
  )
  select max(s.saldo) filter (where s.cta = 'efectivo'),
         max(s.saldo) filter (where s.cta = 'bancolombia'),
         max(s.saldo) filter (where s.cta = 'nequi'),
         sum(s.saldo) filter (where s.cta <> 'TC'),
         v_ant, v_act, v_ant + v_act, v_fut,
         max(s.saldo) filter (where s.cta = 'TC'),
         v_c0, (v_c0 + interval '1 month')::date
  from s;
end;
$$;

-- el texto del atajo del iPhone, con los mismos números del dashboard
create or replace function public.saldos()
returns table (resumen text)
language sql stable security definer set search_path = public as $$
  select 'Efectivo: $'    || to_char(s.efectivo,'FM999,999,999') || E'\n' ||
         'Bancolombia: $' || to_char(s.bancolombia,'FM999,999,999') || E'\n' ||
         'Nequi: $'       || to_char(s.nequi,'FM999,999,999') || E'\n' ||
         'Total: $'       || to_char(s.total,'FM999,999,999') || E'\n\n' ||
         'TC corte anterior: $' || to_char(s.tc_corte_anterior,'FM999,999,990') || E'\n' ||
         'TC corte actual: $'   || to_char(s.tc_corte_actual,'FM999,999,990') || E'\n' ||
         'TC total a pagar: $'  || to_char(s.tc_total_pagar,'FM999,999,990')
  from public.saldos_actuales() s;
$$;

-- ---------- COBROS: historial por mes ----------
-- desde_mes: desde qué mes aparece (null = siempre). baja_mes: desde qué mes ya no.
alter table public.personas
  add column if not exists desde_mes date,
  add column if not exists baja_mes  date;
-- cada versión de lo que paga una persona vale desde desde_mes hasta antes de hasta_mes
alter table public.servicios_persona
  add column if not exists desde_mes date not null default '2000-01-01',
  add column if not exists hasta_mes date;
create index if not exists idx_pagos_movimiento on public.pagos_suscripcion(movimiento_id);
-- las que ya estaban inactivas no vuelven a aparecer de aquí en adelante
update public.personas set baja_mes = date_trunc('month', current_date)::date
where not activo and baja_mes is null;

-- guarda una persona; si cambian sus servicios o montos, el cambio vale desde
-- p_desde (primer día del mes) en adelante y los meses anteriores quedan igual
create or replace function public.guardar_persona(
  p_id uuid, p_nombre text, p_dia int, p_desde date, p_servicios jsonb)
returns uuid
language plpgsql set search_path = public as $$
declare
  v_id     uuid := p_id;
  v_desde  date := date_trunc('month', coalesce(p_desde, current_date))::date;
  v_dia    int  := least(greatest(coalesce(p_dia, 1), 1), 28);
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

  if v_actual = v_nuevo then return v_id; end if;       -- no cambió lo que paga

  -- el cambio vale desde v_desde hasta que empiece el próximo cambio que ya estuviera anotado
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

grant execute on function public.tc_periodo(date, int)                   to anon;
grant execute on function public.tc_cargos(int)                          to anon;
grant execute on function public.saldos_actuales(date)                   to anon;
grant execute on function public.saldos()                                to anon;
grant execute on function public.guardar_persona(uuid, text, int, date, jsonb) to anon;

-- =====================================================================
--  CUENTAS Y TARJETAS DINÁMICAS + PAPELERA (octubre 2026)
--  Cuentas y tarjetas que se crean, renombran y van a la papelera.
--  Categorías a la papelera sin tocar los movimientos.
--  Los movimientos guardan el id de la cuenta: renombrar cambia el nombre en
--  todos los movimientos solo, y borrar (papelera) no toca ninguno.
--  Las cuentas de siempre conservan su id (efectivo, bancolombia, nequi, TC)
--  para que el atajo del iPhone siga funcionando igual.
-- =====================================================================

-- ---------- CUENTAS ----------
create table if not exists public.cuentas (
  id         text primary key,
  nombre     text not null,
  tipo       text not null check (tipo in ('efectivo', 'virtual', 'tarjeta')),
  dia_corte  int  check (dia_corte between 1 and 28),     -- solo tarjetas
  color      text not null default '#3B9EFF',
  orden      int  not null default 99,
  borrada_en timestamptz,                                  -- no null = en la papelera
  creada_en  timestamptz not null default now(),
  constraint cuentas_tarjeta_con_corte check (tipo <> 'tarjeta' or dia_corte is not null)
);
create unique index if not exists cuentas_nombre_unico on public.cuentas (lower(nombre));
alter table public.cuentas drop constraint if exists cuentas_color_hex;
alter table public.cuentas add constraint cuentas_color_hex check (color ~ '^#[0-9A-Fa-f]{6}$');
comment on table public.cuentas is
  'Billeteras/cuentas (efectivo = con billetes; virtual = banco, Nequi…) y tarjetas de crédito.';

insert into public.cuentas (id, nombre, tipo, dia_corte, color, orden) values
  ('efectivo',    'Efectivo',           'efectivo', null, '#34D399', 1),
  ('bancolombia', 'Bancolombia',        'virtual',  null, '#3B9EFF', 2),
  ('nequi',       'Nequi',              'virtual',  null, '#E5257A', 3),
  ('TC',          'Tarjeta de crédito', 'tarjeta',
     (select least(greatest(coalesce(c.dia_corte_tc, 15), 1), 28) from public.config c where c.id = 1),
     '#8B5CF6', 10)
on conflict (id) do nothing;

alter table public.cuentas enable row level security;
drop policy if exists "todo_cuentas" on public.cuentas;
create policy "todo_cuentas" on public.cuentas for all using (true) with check (true);
grant select, insert, update, delete on public.cuentas to anon;

-- de lista fija a llave hacia cuentas
alter table public.movimientos drop constraint if exists movimientos_cuenta_check;
alter table public.movimientos drop constraint if exists movimientos_cuenta_origen_check;
alter table public.movimientos drop constraint if exists movimientos_cuenta_fk;
alter table public.movimientos drop constraint if exists movimientos_cuenta_origen_fk;
alter table public.movimientos
  add constraint movimientos_cuenta_fk        foreign key (cuenta)        references public.cuentas(id) on update cascade,
  add constraint movimientos_cuenta_origen_fk foreign key (cuenta_origen) references public.cuentas(id) on update cascade;
create index if not exists idx_movimientos_cuenta_origen on public.movimientos (cuenta_origen);

alter table public.saldos_iniciales drop constraint if exists saldos_iniciales_cuenta_check;
alter table public.saldos_iniciales drop constraint if exists saldos_iniciales_cuenta_fk;
alter table public.saldos_iniciales
  add constraint saldos_iniciales_cuenta_fk foreign key (cuenta) references public.cuentas(id) on update cascade on delete cascade;
alter table public.saldos_apertura drop constraint if exists saldos_apertura_cuenta_check;
alter table public.saldos_apertura drop constraint if exists saldos_apertura_cuenta_fk;
alter table public.saldos_apertura
  add constraint saldos_apertura_cuenta_fk foreign key (cuenta) references public.cuentas(id) on update cascade on delete cascade;

-- cada cuenta en efectivo tiene sus propios billetes
alter table public.billetera_inicial
  add column if not exists cuenta text not null default 'efectivo'
    references public.cuentas(id) on update cascade on delete cascade;
alter table public.billetera_inicial drop constraint if exists billetera_inicial_pkey;
alter table public.billetera_inicial add constraint billetera_inicial_pkey primary key (cuenta, denominacion);

-- la cuenta en efectivo a la que le tocan los billetes y monedas de un movimiento:
-- la de origen si es en efectivo; si no, la de destino
create or replace function public.caja_de(p_cuenta text, p_origen text)
returns text language sql stable set search_path = public as $$
  select case when exists (select 1 from cuentas k where k.id = p_origen and k.tipo = 'efectivo')
              then p_origen else p_cuenta end;
$$;

-- ---------- EFECTOS: cuánto mueve cada movimiento en cada cuenta ----------
-- en una tarjeta, delta > 0 = sube la deuda (con cuotas, lo que se termina pagando)
create or replace view public.v_efectos as
  select m.fecha, m.cuenta,
         case when k.tipo = 'tarjeta'
              then case m.tipo when 'gasto' then case when coalesce(m.cuotas, 1) > 1 and m.cuota_valor is not null
                                                      then m.cuota_valor * m.cuotas else m.monto end
                               when 'ingreso' then -m.monto else 0 end
              else case m.tipo when 'gasto' then -m.monto
                               when 'ingreso' then m.monto
                               when 'traslado' then m.monto
                               else 0 end
         end as delta
  from movimientos m join cuentas k on k.id = m.cuenta
  where m.tipo <> 'pago_tc'
union all
  select fecha, cuenta, -monto from movimientos where tipo = 'pago_tc'
union all
  select fecha, cuenta_origen, -monto
  from movimientos
  where cuenta_origen is not null and tipo in ('traslado','pago_tc')
union all
  -- monedas: las que se van restan, las que se usaron para pagar no salieron de la billetera
  select m.fecha, public.caja_de(m.cuenta, m.cuenta_origen), -m.monedas from movimientos m where m.monedas <> 0;

create or replace view public.v_efectos_propios as
  select m.fecha, m.cuenta,
         case when k.tipo = 'tarjeta'
              then case m.tipo when 'gasto' then case when coalesce(m.cuotas, 1) > 1 and m.cuota_valor is not null
                                                      then m.cuota_valor * m.cuotas else m.monto end
                               when 'ingreso' then -m.monto else 0 end
              else case m.tipo when 'gasto' then -m.monto
                               when 'ingreso' then m.monto
                               when 'traslado' then m.monto
                               else 0 end
         end as delta
  from movimientos m join cuentas k on k.id = m.cuenta
  where m.tipo <> 'pago_tc' and not m.historico
union all
  select fecha, cuenta, -monto from movimientos where tipo = 'pago_tc' and not historico
union all
  select fecha, cuenta_origen, -monto from movimientos
  where cuenta_origen is not null and tipo in ('traslado','pago_tc') and not historico
union all
  select m.fecha, public.caja_de(m.cuenta, m.cuenta_origen), -m.monedas
  from movimientos m where m.monedas <> 0 and not m.historico;

-- saldo de cada cuenta (todas, también las nuevas) día por día
create or replace view public.v_saldos_diarios as
with cal as (
  select generate_series(
           (select min(fecha) from saldos_apertura),
           greatest(current_date, (select max(fecha) from movimientos)),
           interval '1 day')::date as fecha
),
ctas as (select k.id as cuenta, coalesce(a.monto, 0) as monto
         from cuentas k left join saldos_apertura a on a.cuenta = k.id),
dia as (select fecha, cuenta, sum(delta) as delta from (
          select fecha, cuenta, delta from v_efectos
          union all
          -- las cuentas nuevas (sin saldo de apertura) arrancan el día que se crearon, con su saldo inicial
          select (k.creada_en at time zone 'America/Bogota')::date, k.id, si.monto
          from cuentas k join saldos_iniciales si on si.cuenta = k.id
          where not exists (select 1 from saldos_apertura a where a.cuenta = k.id)
        ) e group by 1,2)
select c.fecha,
       k.cuenta,
       k.monto + sum(coalesce(d.delta,0)) over (partition by k.cuenta order by c.fecha) as saldo
from cal c
cross join ctas k
left join dia d on d.fecha = c.fecha and d.cuenta = k.cuenta;

create or replace view public.v_plata_diaria as
select s.fecha,
       sum(s.saldo) filter (where k.tipo <> 'tarjeta') as plata,
       coalesce(sum(s.saldo) filter (where k.tipo = 'tarjeta'), 0) as deuda_tc,
       coalesce(max(s.saldo) filter (where s.cuenta = 'efectivo'), 0) as efectivo,
       coalesce(max(s.saldo) filter (where s.cuenta = 'bancolombia'), 0) as bancolombia,
       coalesce(max(s.saldo) filter (where s.cuenta = 'nequi'), 0) as nequi
from v_saldos_diarios s join cuentas k on k.id = s.cuenta
group by s.fecha;

-- con qué cerró cada cuenta cada mes (para "plata por cuenta" con cualquier cuenta)
create or replace function public.saldos_por_mes()
returns table (mes date, cuenta text, saldo_fin numeric)
language sql stable set search_path = public as $$
  select date_trunc('month', s.fecha)::date,
         s.cuenta,
         (array_agg(s.saldo order by s.fecha desc))[1]
  from v_saldos_diarios s
  where s.fecha >= date_trunc('month', (select min(fecha) from movimientos))
  group by 1, 2
  order by 1, 2;
$$;

create or replace function public.plata_por_mes()
returns table (
  mes date, plata_max numeric, dia_del_max date, plata_min numeric,
  plata_fin numeric, plata_promedio numeric,
  entradas numeric, salidas numeric, neto numeric,
  efectivo_fin numeric, bancolombia_fin numeric, nequi_fin numeric,
  gastado_con_tc numeric, pagado_a_la_tc numeric, deuda_tc_fin numeric
)
language sql security definer set search_path = public as $$
with d as (select * from v_plata_diaria),
porm as (
  select date_trunc('month', fecha)::date as mes,
         max(plata) as plata_max, min(plata) as plata_min,
         round(avg(plata),2) as plata_promedio,
         (array_agg(plata       order by fecha desc))[1] as plata_fin,
         (array_agg(fecha       order by plata desc, fecha))[1] as dia_del_max,
         (array_agg(efectivo    order by fecha desc))[1] as efectivo_fin,
         (array_agg(bancolombia order by fecha desc))[1] as bancolombia_fin,
         (array_agg(nequi       order by fecha desc))[1] as nequi_fin,
         (array_agg(deuda_tc    order by fecha desc))[1] as deuda_tc_fin
  from d group by 1
),
flujo as (
  select date_trunc('month', m.fecha)::date as mes,
         coalesce(sum(m.monto) filter (where m.tipo='ingreso' and k.tipo <> 'tarjeta'
                                         and m.categoria is distinct from 'Ajuste de cuadre'),0) as entradas,
         coalesce(sum(m.monto) filter (where (m.tipo='gasto' and k.tipo <> 'tarjeta'
                                              and m.categoria is distinct from 'Ajuste de cuadre')
                                          or m.tipo='pago_tc'),0) as salidas,
         coalesce(sum(m.monto) filter (where m.tipo='gasto' and k.tipo = 'tarjeta'),0) as gastado_con_tc,
         coalesce(sum(m.monto) filter (where m.tipo='pago_tc'),0)                     as pagado_a_la_tc
  from movimientos m join cuentas k on k.id = m.cuenta group by 1
)
select p.mes, p.plata_max, p.dia_del_max, p.plata_min, p.plata_fin, p.plata_promedio,
       coalesce(f.entradas,0), coalesce(f.salidas,0),
       coalesce(f.entradas,0) - coalesce(f.salidas,0),
       p.efectivo_fin, p.bancolombia_fin, p.nequi_fin,
       coalesce(f.gastado_con_tc,0), coalesce(f.pagado_a_la_tc,0), p.deuda_tc_fin
from porm p left join flujo f using (mes)
where p.mes >= date_trunc('month', (select min(fecha) from movimientos))
order by p.mes;
$$;

create or replace function public.datos_periodo(p_desde date, p_hasta date)
returns jsonb
language sql stable set search_path = public as $$
  with m as (select mv.*, (k.tipo = 'tarjeta') as es_tc
             from movimientos mv join cuentas k on k.id = mv.cuenta
             where mv.fecha between p_desde and p_hasta),
  g as (select * from m where tipo = 'gasto'   and categoria is distinct from 'Ajuste de cuadre'),
  i as (select * from m where tipo = 'ingreso' and categoria is distinct from 'Ajuste de cuadre')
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
        select coalesce(categoria, 'Sin categoría') as categoria, sum(monto) as total, count(*) as veces
        from g group by 1) x), '[]'::jsonb),
    'ingreso_categorias', coalesce((
      select jsonb_agg(x order by x.total desc) from (
        select coalesce(categoria, 'Sin categoría') as categoria, sum(monto) as total, count(*) as veces
        from i group by 1) x), '[]'::jsonb),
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
        select id, fecha, cuenta, categoria, nota, monto, historico
        from g order by monto desc, fecha desc limit 5) x), '[]'::jsonb),
    'saldo_diario', coalesce((
      select jsonb_agg(x order by x.fecha) from (
        select fecha, plata, deuda_tc from v_plata_diaria
        where fecha between p_desde and p_hasta) x), '[]'::jsonb)
  );
$$;

-- ---------- TARJETAS: cada una con su día de corte ----------
create or replace function public.tc_cargos_todas()
returns table (cuenta text, periodo date, valor numeric, movimiento_id uuid, cuota int)
language sql stable set search_path = public as $$
  select m.cuenta,
         (public.tc_periodo(m.fecha, k.dia_corte) + make_interval(months => n.k))::date,
         case when coalesce(m.cuotas, 1) > 1
              then coalesce(m.cuota_valor, round(m.monto / m.cuotas, 2)) else m.monto end,
         m.id, n.k + 1
  from movimientos m
  join cuentas k on k.id = m.cuenta and k.tipo = 'tarjeta'
  cross join lateral generate_series(0, coalesce(m.cuotas, 1) - 1) as n(k)
  where m.tipo = 'gasto' and not m.historico
  union all
  select m.cuenta, public.tc_periodo(m.fecha, k.dia_corte), -m.monto, m.id, 1
  from movimientos m
  join cuentas k on k.id = m.cuenta and k.tipo = 'tarjeta'
  where m.tipo = 'ingreso' and not m.historico;
$$;

-- ---------------------------------------------------------------------
--  saldos_cuentas(hoy) — una fila por cuenta o tarjeta (también las de la
--  papelera, marcadas) con su saldo. Para tarjetas: corte anterior, corte
--  actual, total a pagar y cuotas que caen en cortes que todavía no empiezan.
--  Lo pagado (y las devoluciones) cubre primero lo más viejo.
-- ---------------------------------------------------------------------
create or replace function public.saldos_cuentas(p_hoy date default null)
returns table (id text, nombre text, tipo text, color text, orden int, borrada boolean, dia_corte int,
               saldo numeric, saldo_inicial numeric,
               corte_anterior numeric, corte_actual numeric, total_pagar numeric, cuotas_futuras numeric,
               corte_desde date, corte_hasta date)
language sql stable set search_path = public as $$
  with hoy as (select coalesce(p_hoy, (now() at time zone 'America/Bogota')::date) as d),
  base as (
    select k.*,
           coalesce((select si.monto from saldos_iniciales si where si.cuenta = k.id), 0) as ini,
           coalesce((select sum(e.delta) from v_efectos_propios e where e.cuenta = k.id), 0) as mov,
           case when k.tipo = 'tarjeta' then public.tc_periodo((select d from hoy), k.dia_corte) end as c0
    from cuentas k),
  car as (select * from public.tc_cargos_todas()),
  tar as (
    select b.id,
           coalesce((select sum(c.valor) from car c where c.cuenta = b.id and c.periodo <  b.c0), 0) as ant,
           coalesce((select sum(c.valor) from car c where c.cuenta = b.id and c.periodo =  b.c0), 0) as act,
           coalesce((select sum(c.valor) from car c where c.cuenta = b.id and c.periodo >  b.c0), 0) as fut,
           coalesce((select sum(m.monto) from movimientos m
                      where m.tipo = 'pago_tc' and m.cuenta = b.id and not m.historico), 0) as pag
    from base b where b.tipo = 'tarjeta'),
  rep as (select t.id, greatest(t.ant + t.act + t.fut - t.pag, 0) as resta, t.act, t.fut from tar t),
  rep2 as (select r.id, r.resta, least(greatest(r.fut, 0), r.resta) as fut2, r.act from rep r),
  rep3 as (select r.id, r.resta, r.fut2, least(greatest(r.act, 0), r.resta - r.fut2) as act2 from rep2 r)
  select b.id, b.nombre, b.tipo, b.color, b.orden, b.borrada_en is not null, b.dia_corte,
         b.ini + b.mov, b.ini,
         r.resta - r.fut2 - r.act2, r.act2, r.resta - r.fut2, r.fut2,
         b.c0, (b.c0 + interval '1 month')::date
  from base b left join rep3 r on r.id = b.id
  order by (b.tipo = 'tarjeta'), b.orden, b.nombre;
$$;

-- el texto del atajo del iPhone: las cuentas y tarjetas que están en uso
create or replace function public.saldos()
returns table (resumen text)
language sql stable security definer set search_path = public as $$
  with s as (select * from public.saldos_cuentas() where not borrada)
  select coalesce((select string_agg(s.nombre || ': $' || to_char(s.saldo, 'FM999,999,990'), E'\n' order by s.orden, s.nombre)
                     from s where s.tipo <> 'tarjeta'), '')
      || E'\nTotal: $' || to_char(coalesce((select sum(s.saldo) from s where s.tipo <> 'tarjeta'), 0), 'FM999,999,990')
      || coalesce((select string_agg(E'\n\n' || s.nombre
                     || E'\nCorte anterior: $' || to_char(s.corte_anterior, 'FM999,999,990')
                     || E'\nCorte actual: $'   || to_char(s.corte_actual, 'FM999,999,990')
                     || E'\nTotal a pagar: $'  || to_char(s.total_pagar, 'FM999,999,990'), '' order by s.orden, s.nombre)
                   from s where s.tipo = 'tarjeta'), '');
$$;

-- ---------- BILLETES por cuenta en efectivo ----------
create or replace function public.billeteras()
returns table (cuenta text, denominacion int, cantidad int)
language sql stable set search_path = public as $$
  with cajas as (select k.id from cuentas k where k.tipo = 'efectivo'),
  denoms(d) as (values (2000),(5000),(10000),(20000),(50000),(100000)),
  anclas as (select c.id as cuenta,
                    coalesce((select max(b.actualizado_en) from billetera_inicial b where b.cuenta = c.id),
                             '-infinity'::timestamptz) as ancla
             from cajas c),
  base as (select c.id as cuenta, dn.d, coalesce(bi.cantidad, 0) as c
           from cajas c cross join denoms dn
           left join billetera_inicial bi on bi.cuenta = c.id and bi.denominacion = dn.d),
  movs as (
    select public.caja_de(m.cuenta, m.cuenta_origen) as cuenta, m.billetes, 1 as signo, m.created_at
    from movimientos m where m.billetes is not null and not m.historico
    union all
    -- traslado entre dos cuentas en efectivo: lo que salió de una entró a la otra
    select m.cuenta, m.billetes, -1, m.created_at
    from movimientos m
    join cuentas o on o.id = m.cuenta_origen and o.tipo = 'efectivo'
    join cuentas t on t.id = m.cuenta and t.tipo = 'efectivo'
    where m.tipo = 'traslado' and m.billetes is not null and not m.historico),
  cambios as (
    select mv.cuenta, kv.key::int as den, sum(kv.value::int * mv.signo) as c
    from movs mv
    join anclas a on a.cuenta = mv.cuenta
    cross join lateral jsonb_each_text(mv.billetes) kv
    where mv.created_at > a.ancla
    group by 1, 2)
  select b.cuenta, b.d, (b.c + coalesce(ch.c, 0))::int
  from base b left join cambios ch on ch.cuenta = b.cuenta and ch.den = b.d
  order by 1, 2;
$$;

-- la de siempre (solo la cuenta "efectivo"), para la versión anterior de la página
create or replace function public.billetera()
returns table (denominacion int, cantidad int, subtotal numeric)
language sql stable security definer set search_path = public as $$
  select b.denominacion, b.cantidad, (b.cantidad * b.denominacion)::numeric
  from public.billeteras() b where b.cuenta = 'efectivo' order by 1;
$$;

-- ---------- crear, editar, papelera y orden de cuentas ----------
create or replace function public.guardar_cuenta(
  p_id text, p_nombre text, p_tipo text, p_color text, p_dia_corte int,
  p_saldo numeric default null, p_billetes jsonb default null)
returns text
language plpgsql set search_path = public as $$
declare
  v_id     text := p_id;
  v_nombre text := btrim(coalesce(p_nombre, ''));
  v_otra   cuentas;
  v_old    cuentas;
  v_suma   numeric := 0;
begin
  if v_nombre = '' then raise exception 'Ponle un nombre'; end if;
  if length(v_nombre) > 30 then raise exception 'El nombre es muy largo (máximo 30 letras)'; end if;
  if nullif(btrim(coalesce(p_color, '')), '') is not null and p_color !~ '^#[0-9A-Fa-f]{6}$' then
    raise exception 'Ese color no sirve';
  end if;
  select * into v_otra from cuentas k where lower(k.nombre) = lower(v_nombre) and k.id is distinct from p_id;
  if found then
    raise exception 'Ya hay una cuenta o tarjeta llamada "%"%', v_otra.nombre,
      case when v_otra.borrada_en is not null then ' en la papelera: recupérala desde ahí' else '' end;
  end if;

  if v_id is null then
    if p_tipo is null or p_tipo not in ('efectivo', 'virtual', 'tarjeta') then
      raise exception 'Escoge si es en efectivo, virtual o tarjeta';
    end if;
    if p_tipo = 'tarjeta' and p_dia_corte is null then raise exception 'Escribe el día de corte'; end if;
    v_id := 'c_' || substr(md5(random()::text || clock_timestamp()::text), 1, 10);
    insert into cuentas (id, nombre, tipo, dia_corte, color, orden)
    values (v_id, v_nombre, p_tipo,
            case when p_tipo = 'tarjeta' then least(greatest(p_dia_corte, 1), 28) end,
            coalesce(nullif(btrim(coalesce(p_color, '')), ''), '#3B9EFF'),
            coalesce((select max(k.orden) from cuentas k where (k.tipo = 'tarjeta') = (p_tipo = 'tarjeta')), 0) + 1);
    if p_tipo = 'efectivo' then
      insert into billetera_inicial (cuenta, denominacion, cantidad, actualizado_en)
      select v_id, dn.d, greatest(coalesce((p_billetes ->> dn.d::text)::int, 0), 0), now()
      from (values (2000),(5000),(10000),(20000),(50000),(100000)) dn(d);
      select coalesce(sum(b.cantidad * b.denominacion), 0) into v_suma from billetera_inicial b where b.cuenta = v_id;
      insert into saldos_iniciales (cuenta, monto) values (v_id, v_suma);
    elsif p_tipo = 'virtual' then
      insert into saldos_iniciales (cuenta, monto) values (v_id, coalesce(p_saldo, 0));
    end if;
    return v_id;
  end if;

  select * into v_old from cuentas k where k.id = v_id for update;
  if not found then raise exception 'Esa cuenta ya no existe'; end if;
  update cuentas k set
    nombre    = v_nombre,
    color     = coalesce(nullif(btrim(coalesce(p_color, '')), ''), k.color),
    dia_corte = case when k.tipo = 'tarjeta' then least(greatest(coalesce(p_dia_corte, k.dia_corte), 1), 28) end
  where k.id = v_id;
  if v_id = 'TC' then           -- lo usa la versión anterior de la página
    update config set dia_corte_tc = (select k.dia_corte from cuentas k where k.id = 'TC') where id = 1;
  end if;
  return v_id;
end;
$$;

-- a la papelera: deja de salir para usarla y en los saldos; los movimientos no se tocan
create or replace function public.borrar_cuenta(p_id text)
returns void
language plpgsql set search_path = public as $$
declare v cuentas;
begin
  select * into v from cuentas k where k.id = p_id for update;
  if not found then raise exception 'Esa cuenta ya no existe'; end if;
  if v.tipo <> 'tarjeta' and not exists (
       select 1 from cuentas k where k.tipo <> 'tarjeta' and k.borrada_en is null and k.id <> p_id) then
    raise exception 'Tiene que quedar al menos una cuenta para la plata';
  end if;
  update cuentas set borrada_en = now() where id = p_id;
end;
$$;

create or replace function public.restaurar_cuenta(p_id text)
returns void
language sql set search_path = public as $$
  update cuentas set borrada_en = null where id = p_id;
$$;

create or replace function public.ordenar_cuentas(p_ids text[])
returns void
language sql set search_path = public as $$
  update cuentas k set orden = x.i
  from unnest(p_ids) with ordinality as x(id, i)
  where k.id = x.id;
$$;

-- ---------- CATEGORÍAS: papelera ----------
alter table public.categorias add column if not exists borrada_en timestamptz;

drop function if exists public.categorias_uso();
create function public.categorias_uso()
returns table (id uuid, nombre text, tipo text, icono text, orden int, usos bigint, borrada boolean)
language sql stable set search_path = public as $$
  select c.id, c.nombre, c.tipo, c.icono, c.orden,
         (select count(*) from movimientos m where m.categoria = c.nombre),
         c.borrada_en is not null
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
  select count(*) into v_usos from movimientos m where m.categoria = v_old.nombre;
  if p_tipo <> v_old.tipo and v_usos > 0 then
    raise exception 'No se puede pasar de % a % porque ya tiene % movimientos', v_old.tipo, p_tipo, v_usos;
  end if;

  update categorias c set nombre = v_nombre, tipo = p_tipo, icono = v_icono
  where c.id = p_id returning * into v_new;
  if v_nombre <> v_old.nombre then
    update movimientos m set categoria = v_nombre where m.categoria = v_old.nombre;
  end if;
  return to_jsonb(v_new) || jsonb_build_object('usos', v_usos);
end;
$$;

-- a la papelera: los movimientos siguen con su categoría. (p_mover_a ya no se usa)
create or replace function public.borrar_categoria(p_id uuid, p_mover_a text default null)
returns integer
language plpgsql set search_path = public as $$
declare v categorias;
begin
  select * into v from categorias c where c.id = p_id for update;
  if not found then raise exception 'Esa categoría ya no existe'; end if;
  if v.nombre in ('Ajuste de cuadre', 'Cobro suscripciones') then
    raise exception '"%" la usa la app por dentro y no se puede borrar', v.nombre;
  end if;
  if (select count(*) from categorias c where c.tipo = v.tipo and c.borrada_en is null and c.id <> p_id
        and c.nombre <> 'Ajuste de cuadre') = 0 then
    raise exception 'Tiene que quedar al menos una categoría de %', v.tipo;
  end if;
  update categorias set borrada_en = now() where id = p_id;
  return 0;
end;
$$;

create or replace function public.restaurar_categoria(p_id uuid)
returns void
language sql set search_path = public as $$
  update categorias set borrada_en = null where id = p_id;
$$;

grant execute on function public.caja_de(text, text)                 to anon;
grant execute on function public.saldos_por_mes()                    to anon;
grant execute on function public.plata_por_mes()                     to anon;
grant execute on function public.datos_periodo(date, date)           to anon;
grant execute on function public.tc_cargos_todas()                   to anon;
grant execute on function public.saldos_cuentas(date)                to anon;
grant execute on function public.saldos()                            to anon;
grant execute on function public.billeteras()                        to anon;
grant execute on function public.billetera()                         to anon;
grant execute on function public.guardar_cuenta(text, text, text, text, int, numeric, jsonb) to anon;
grant execute on function public.borrar_cuenta(text)                 to anon;
grant execute on function public.restaurar_cuenta(text)              to anon;
grant execute on function public.ordenar_cuentas(text[])             to anon;
grant execute on function public.categorias_uso()                    to anon;
grant execute on function public.guardar_categoria(uuid, text, text, text) to anon;
grant execute on function public.borrar_categoria(uuid, text)        to anon;
grant execute on function public.restaurar_categoria(uuid)           to anon;

-- =====================================================================
--  PERSONALIZAR (octubre 2026): colores, nombres y logo
--  Una sola fila en config, así sale igual en el celular y el computador.
--  tema = id de la paleta (ver PALETAS en index.html).
-- =====================================================================
alter table public.config add column if not exists tema           text not null default 'principal';
alter table public.config add column if not exists app_nombre     text;
alter table public.config add column if not exists usuario_nombre text;
alter table public.config add column if not exists logo           text;   -- imagen en data URL (256 px)
alter table public.config add column if not exists logo_v         text;   -- cambia cada vez que se sube un logo
comment on column public.config.logo is 'Logo propio como data URL (256x256). null = el logo original.';
--  estilo = id del estilo de la interfaz (ver ESTILOS en index.html): la forma y
--  el movimiento. Va aparte de tema: cualquier estilo con cualquier paleta.
alter table public.config add column if not exists estilo         text not null default 'original';
comment on column public.config.estilo is 'Estilo de la interfaz (id de ESTILOS en index.html). La paleta va aparte, en tema.';

-- =====================================================================
--  BOLSILLOS Y LISTAS DE COBROS / PAGOS (octubre 2026)
--  Bolsillos: dividir la plata de una cuenta (no cambia su saldo).
--  Cobros: listas (Suscripciones, Deudas…) con grupos que se renombran.
--  Regla de siempre: borrar (papelera) nunca toca los movimientos.
-- =====================================================================
-- ---------- BOLSILLOS: dividir la plata de una cuenta ----------
create table if not exists public.bolsillos (
  id         uuid primary key default gen_random_uuid(),
  cuenta     text not null references public.cuentas(id) on update cascade on delete cascade,
  nombre     text not null,
  icono      text not null default '👛',
  orden      int  not null default 99,
  borrada_en timestamptz,                                  -- no null = en la papelera
  creada_en  timestamptz not null default now()
);
create unique index if not exists bolsillos_nombre_unico on public.bolsillos (cuenta, lower(nombre));
comment on table public.bolsillos is
  'Divisiones de la plata de una cuenta (como los bolsillos de Nequi). Lo que no está en ninguno es "sin dividir".';

-- pasar plata entre "sin dividir" (null) y los bolsillos de una misma cuenta
create table if not exists public.bolsillo_movs (
  id         uuid primary key default gen_random_uuid(),
  cuenta     text not null references public.cuentas(id) on update cascade on delete cascade,
  desde      uuid references public.bolsillos(id) on delete cascade,     -- null = sin dividir
  hacia      uuid references public.bolsillos(id) on delete cascade,     -- null = sin dividir
  monto      numeric(14,2) not null check (monto > 0),
  nota       text,
  created_at timestamptz not null default now(),
  constraint bolsillo_movs_distintos check (desde is distinct from hacia)
);
create index if not exists idx_bolsillo_movs_cuenta on public.bolsillo_movs (cuenta);

-- de qué bolsillo sale o a cuál entra la plata de un movimiento
-- bolsillo = el de `cuenta`; bolsillo_origen = el de `cuenta_origen` (traslados y pagos a la TC)
alter table public.movimientos add column if not exists bolsillo        uuid references public.bolsillos(id) on delete set null;
alter table public.movimientos add column if not exists bolsillo_origen uuid references public.bolsillos(id) on delete set null;

-- si un movimiento cambia de cuenta, su bolsillo ya no aplica: queda en "sin dividir"
create or replace function public.ajustar_bolsillos_mov()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.bolsillo is not null and not exists (
       select 1 from bolsillos b where b.id = new.bolsillo and b.cuenta = new.cuenta) then
    new.bolsillo := null;
  end if;
  if new.bolsillo_origen is not null and not exists (
       select 1 from bolsillos b where b.id = new.bolsillo_origen and b.cuenta = new.cuenta_origen) then
    new.bolsillo_origen := null;
  end if;
  return new;
end;
$$;
create or replace trigger movimientos_bolsillos before insert or update of bolsillo, bolsillo_origen, cuenta, cuenta_origen
  on public.movimientos for each row execute function public.ajustar_bolsillos_mov();

-- saldo de cada bolsillo = lo que se le pasó + lo que movieron los movimientos marcados con él
create or replace function public.bolsillos_saldos()
returns table (id uuid, cuenta text, nombre text, icono text, orden int, borrada boolean,
               saldo numeric, pasado numeric, movido numeric, usos bigint)
language sql stable set search_path = public as $$
  with ef as (
    select m.bolsillo as b,
           case m.tipo when 'gasto' then -m.monto when 'ingreso' then m.monto
                       when 'traslado' then m.monto else 0 end as d
    from movimientos m
    where m.bolsillo is not null and not m.historico and m.tipo <> 'pago_tc'
    union all
    select m.bolsillo_origen, -m.monto
    from movimientos m
    where m.bolsillo_origen is not null and not m.historico and m.tipo in ('traslado', 'pago_tc')
    union all
    -- monedas: igual que en la cuenta, van a la caja (origen si es en efectivo, si no destino)
    select case when public.caja_de(m.cuenta, m.cuenta_origen) = m.cuenta_origen
                then m.bolsillo_origen else m.bolsillo end, -m.monedas
    from movimientos m
    where m.monedas <> 0 and not m.historico),
  mv as (
    select hacia as b, monto as d from bolsillo_movs where hacia is not null
    union all
    select desde, -monto from bolsillo_movs where desde is not null)
  select b.id, b.cuenta, b.nombre, b.icono, b.orden, b.borrada_en is not null,
         coalesce((select sum(mv.d) from mv where mv.b = b.id), 0)
           + coalesce((select sum(ef.d) from ef where ef.b = b.id), 0),
         coalesce((select sum(mv.d) from mv where mv.b = b.id), 0),
         coalesce((select sum(ef.d) from ef where ef.b = b.id), 0),
         (select count(*) from movimientos m where m.bolsillo = b.id or m.bolsillo_origen = b.id)
  from bolsillos b
  order by b.cuenta, b.orden, b.nombre;
$$;

create or replace function public.guardar_bolsillo(
  p_id uuid, p_cuenta text, p_nombre text, p_icono text, p_monto numeric default null)
returns uuid
language plpgsql set search_path = public as $$
declare
  v_id     uuid := p_id;
  v_nombre text := btrim(coalesce(p_nombre, ''));
  v_icono  text := coalesce(nullif(btrim(coalesce(p_icono, '')), ''), '👛');
  v_cuenta text := p_cuenta;
  v_otro   bolsillos;
begin
  if v_nombre = '' then raise exception 'Ponle un nombre al bolsillo'; end if;
  if length(v_nombre) > 30 then raise exception 'El nombre es muy largo (máximo 30 letras)'; end if;
  if length(v_icono) > 16 then raise exception 'El ícono tiene que ser un solo emoji'; end if;
  if v_id is not null then select b.cuenta into v_cuenta from bolsillos b where b.id = v_id; end if;
  if v_cuenta is null or not exists (select 1 from cuentas k where k.id = v_cuenta and k.tipo <> 'tarjeta') then
    raise exception 'Los bolsillos son de una cuenta (no de una tarjeta)';
  end if;
  select * into v_otro from bolsillos b
  where b.cuenta = v_cuenta and lower(b.nombre) = lower(v_nombre) and b.id is distinct from v_id;
  if found then
    raise exception 'Ya hay un bolsillo llamado "%"%', v_otro.nombre,
      case when v_otro.borrada_en is not null then ' en la papelera: recupéralo desde ahí' else '' end;
  end if;
  if v_id is null then
    insert into bolsillos (cuenta, nombre, icono, orden)
    values (v_cuenta, v_nombre, v_icono,
            coalesce((select max(b.orden) from bolsillos b where b.cuenta = v_cuenta), 0) + 1)
    returning id into v_id;
    if coalesce(p_monto, 0) > 0 then
      insert into bolsillo_movs (cuenta, desde, hacia, monto, nota) values (v_cuenta, null, v_id, p_monto, 'Al crearlo');
    end if;
  else
    update bolsillos set nombre = v_nombre, icono = v_icono where id = v_id;
  end if;
  return v_id;
end;
$$;

-- pasar plata dentro de una cuenta: de sin dividir (null) a un bolsillo, al revés, o entre bolsillos
create or replace function public.mover_bolsillo(
  p_cuenta text, p_desde uuid, p_hacia uuid, p_monto numeric, p_nota text default null)
returns uuid
language plpgsql set search_path = public as $$
declare v_id uuid;
begin
  if coalesce(p_monto, 0) <= 0 then raise exception 'Escribe cuánto vas a pasar'; end if;
  if p_desde is not distinct from p_hacia then raise exception 'Escoge de dónde y a dónde, distintos'; end if;
  if p_desde is not null and not exists (select 1 from bolsillos b where b.id = p_desde and b.cuenta = p_cuenta) then
    raise exception 'Ese bolsillo no es de esta cuenta';
  end if;
  if p_hacia is not null and not exists (select 1 from bolsillos b where b.id = p_hacia and b.cuenta = p_cuenta) then
    raise exception 'Ese bolsillo no es de esta cuenta';
  end if;
  insert into bolsillo_movs (cuenta, desde, hacia, monto, nota)
  values (p_cuenta, p_desde, p_hacia, p_monto, nullif(btrim(coalesce(p_nota, '')), ''))
  returning id into v_id;
  return v_id;
end;
$$;

-- a la papelera: la plata que tenía vuelve a "sin dividir"; los movimientos no se tocan
create or replace function public.borrar_bolsillo(p_id uuid)
returns void language sql set search_path = public as $$
  update bolsillos set borrada_en = now() where id = p_id;
$$;
create or replace function public.restaurar_bolsillo(p_id uuid)
returns void language sql set search_path = public as $$
  update bolsillos set borrada_en = null where id = p_id;
$$;

-- ---------- LISTAS DE COBROS Y DE PAGOS ----------
-- tipo ingreso = me pagan (crea un ingreso); tipo gasto = yo pago (crea un gasto, ej. deudas)
create table if not exists public.cobro_listas (
  id         uuid primary key default gen_random_uuid(),
  nombre     text not null,
  tipo       text not null default 'ingreso' check (tipo in ('ingreso', 'gasto')),
  categoria  text,                                         -- la de los movimientos que crea
  icono      text not null default '💰',
  orden      int  not null default 99,
  borrada_en timestamptz,
  creada_en  timestamptz not null default now()
);
-- los grupos de cada lista ("Día 1 del mes"…): el nombre se puede cambiar
create table if not exists public.cobro_grupos (
  id        uuid primary key default gen_random_uuid(),
  lista_id  uuid not null references public.cobro_listas(id) on delete cascade,
  nombre    text not null,
  dia       int  check (dia between 1 and 28),             -- el día que se propone al marcar un mes pasado
  orden     int  not null default 99,
  borrada_en timestamptz,                                  -- borrado: ya no sale; su gente queda sin grupo
  creada_en timestamptz not null default now()
);
create index if not exists idx_cobro_grupos_lista on public.cobro_grupos (lista_id);

-- la lista de siempre
insert into public.cobro_listas (id, nombre, tipo, categoria, icono, orden)
values ('00000000-0000-4000-8000-000000000001', 'Suscripciones', 'ingreso', 'Cobro suscripciones', '📺', 1)
on conflict (id) do nothing;

alter table public.personas add column if not exists lista_id uuid not null
  default '00000000-0000-4000-8000-000000000001' references public.cobro_listas(id);
alter table public.personas add column if not exists grupo_id  uuid references public.cobro_grupos(id) on delete set null;
alter table public.personas add column if not exists categoria text;   -- si no, la de la lista
create index if not exists idx_personas_lista on public.personas (lista_id);

-- un grupo por cada día de cobro que hay hoy (solo la primera vez: si se vuelve a correr, no
-- toca los grupos ni lo que la persona haya cambiado)
do $$
begin
  if not exists (select 1 from public.cobro_grupos g where g.lista_id = '00000000-0000-4000-8000-000000000001') then
    insert into public.cobro_grupos (lista_id, nombre, dia, orden)
    select '00000000-0000-4000-8000-000000000001', 'Día ' || x.d || ' del mes', x.d, row_number() over (order by x.d)
    from (select distinct p.dia_cobro as d from public.personas p where p.baja_mes is null) x;
    update public.personas p set grupo_id = g.id
    from public.cobro_grupos g
    where p.grupo_id is null and p.baja_mes is null and g.lista_id = p.lista_id and g.dia = p.dia_cobro;
  end if;
end $$;

-- crear o editar una persona (o un pago, en una lista de pagos)
create or replace function public.guardar_item_cobro(
  p_id uuid, p_lista uuid, p_grupo uuid, p_nombre text, p_desde date, p_servicios jsonb, p_categoria text default null)
returns uuid
language plpgsql set search_path = public as $$
declare v_id uuid; v_dia int;
begin
  if p_grupo is not null then
    if not exists (select 1 from cobro_grupos g where g.id = p_grupo and g.borrada_en is null
                     and g.lista_id = coalesce(p_lista, (select p.lista_id from personas p where p.id = p_id))) then
      raise exception 'Ese grupo no es de esta lista';
    end if;
    select g.dia into v_dia from cobro_grupos g where g.id = p_grupo;
  end if;
  if v_dia is null and p_id is not null then select p.dia_cobro into v_dia from personas p where p.id = p_id; end if;
  v_id := public.guardar_persona(p_id, p_nombre, coalesce(v_dia, 1), p_desde, p_servicios);
  update personas set lista_id  = coalesce(p_lista, lista_id),
                      grupo_id  = p_grupo,
                      categoria = nullif(btrim(coalesce(p_categoria, '')), '')
  where id = v_id;
  return v_id;
end;
$$;

-- crear o editar un grupo y decir quiénes están en él
create or replace function public.guardar_grupo(
  p_id uuid, p_lista uuid, p_nombre text, p_dia int, p_miembros uuid[])
returns uuid
language plpgsql set search_path = public as $$
declare v_id uuid := p_id; v_lista uuid := p_lista; v_dia int := case when p_dia between 1 and 28 then p_dia end;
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

-- borrar un grupo: deja de salir y la gente que tenía queda "sin grupo"; nada más cambia
create or replace function public.borrar_grupo(p_id uuid)
returns void language sql set search_path = public as $$
  update personas set grupo_id = null where grupo_id = p_id;
  update cobro_grupos set borrada_en = now() where id = p_id;
$$;

create or replace function public.ordenar_grupos(p_ids uuid[])
returns void language sql set search_path = public as $$
  update cobro_grupos g set orden = x.i from unnest(p_ids) with ordinality as x(id, i) where g.id = x.id;
$$;

create or replace function public.guardar_lista(
  p_id uuid, p_nombre text, p_tipo text, p_categoria text, p_icono text)
returns uuid
language plpgsql set search_path = public as $$
declare v_id uuid := p_id; v_old cobro_listas;
begin
  if btrim(coalesce(p_nombre, '')) = '' then raise exception 'Ponle un nombre a la lista'; end if;
  if v_id is null then
    if p_tipo not in ('ingreso', 'gasto') then raise exception 'Escoge si te pagan o si pagas tú'; end if;
    insert into cobro_listas (nombre, tipo, categoria, icono, orden)
    values (btrim(p_nombre), p_tipo, nullif(btrim(coalesce(p_categoria, '')), ''),
            coalesce(nullif(btrim(coalesce(p_icono, '')), ''), case when p_tipo = 'gasto' then '🧾' else '💰' end),
            coalesce((select max(l.orden) from cobro_listas l), 0) + 1)
    returning id into v_id;
    insert into cobro_grupos (lista_id, nombre, dia, orden) values (v_id, 'Día 1 del mes', 1, 1);
  else
    select * into v_old from cobro_listas where id = v_id for update;
    if not found then raise exception 'Esa lista ya no existe'; end if;
    update cobro_listas set nombre = btrim(p_nombre),
                            categoria = nullif(btrim(coalesce(p_categoria, '')), ''),
                            icono = coalesce(nullif(btrim(coalesce(p_icono, '')), ''), icono)
    where id = v_id;
  end if;
  return v_id;
end;
$$;

create or replace function public.borrar_lista(p_id uuid)
returns void language sql set search_path = public as $$
  update cobro_listas set borrada_en = now() where id = p_id;
$$;
create or replace function public.restaurar_lista(p_id uuid)
returns void language sql set search_path = public as $$
  update cobro_listas set borrada_en = null where id = p_id;
$$;

-- renombrar una categoría también la cambia en las listas y en las personas que la usan
create or replace function public.renombrar_categoria_en_cobros()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.nombre is distinct from old.nombre then
    update cobro_listas set categoria = new.nombre where categoria = old.nombre;
    update personas     set categoria = new.nombre where categoria = old.nombre;
  end if;
  return new;
end;
$$;
create or replace trigger categorias_renombrar_cobros after update of nombre on public.categorias
  for each row execute function public.renombrar_categoria_en_cobros();

-- ---------- permisos (políticas abiertas, como el resto) ----------
alter table public.bolsillos     enable row level security;
alter table public.bolsillo_movs enable row level security;
alter table public.cobro_listas  enable row level security;
alter table public.cobro_grupos  enable row level security;
do $$
declare t text;
begin
  foreach t in array array['bolsillos', 'bolsillo_movs', 'cobro_listas', 'cobro_grupos'] loop
    if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = t and policyname = 'todo_' || t) then
      execute format('create policy %I on public.%I for all using (true) with check (true)', 'todo_' || t, t);
    end if;
  end loop;
end $$;
grant select, insert, update, delete on public.bolsillos, public.bolsillo_movs,
  public.cobro_listas, public.cobro_grupos to anon;

grant execute on function public.bolsillos_saldos()                                      to anon;
grant execute on function public.guardar_bolsillo(uuid, text, text, text, numeric)       to anon;
grant execute on function public.mover_bolsillo(text, uuid, uuid, numeric, text)         to anon;
grant execute on function public.borrar_bolsillo(uuid)                                   to anon;
grant execute on function public.restaurar_bolsillo(uuid)                                to anon;
grant execute on function public.guardar_item_cobro(uuid, uuid, uuid, text, date, jsonb, text) to anon;
grant execute on function public.guardar_grupo(uuid, uuid, text, int, uuid[])            to anon;
grant execute on function public.borrar_grupo(uuid)                                      to anon;
grant execute on function public.ordenar_grupos(uuid[])                                  to anon;
grant execute on function public.guardar_lista(uuid, text, text, text, text)             to anon;
grant execute on function public.borrar_lista(uuid)                                      to anon;
grant execute on function public.restaurar_lista(uuid)                                   to anon;

-- ---------------------------------------------------------------------
--  RLS
--  Políticas provisionales mientras se instala: al final de este archivo
--  (SEGURIDAD) se cambian por "solo la cuenta dueña, con 2 pasos".
-- ---------------------------------------------------------------------
alter table movimientos        enable row level security;
alter table saldos_iniciales   enable row level security;
alter table saldos_apertura    enable row level security;
alter table config             enable row level security;
alter table categorias         enable row level security;
alter table personas           enable row level security;
alter table servicios_persona  enable row level security;
alter table pagos_suscripcion  enable row level security;
alter table billetera_inicial  enable row level security;

create policy "acceso_total_movimientos" on movimientos       for all using (true) with check (true);
create policy "acceso_total_saldos"      on saldos_iniciales  for all using (true) with check (true);
create policy "todo_apertura"            on saldos_apertura   for all using (true) with check (true);
create policy "acceso_total_config"      on config            for all using (true) with check (true);
create policy "todo_categorias"          on categorias        for all using (true) with check (true);
create policy "todo_personas"            on personas          for all using (true) with check (true);
create policy "todo_servicios"           on servicios_persona for all using (true) with check (true);
create policy "todo_pagos"               on pagos_suscripcion for all using (true) with check (true);
create policy "todo_billetera"           on billetera_inicial for all using (true) with check (true);


-- =====================================================================
--  COLBILY · BASE EN BLANCO
--  Lo de arriba es la base completa. Aquí se deja limpia para una persona
--  nueva: sin cuentas, saldos ni categorías de ejemplo, con categorías generales,
--  la marca COLBily y lo que necesita el tutorial inicial.
-- =====================================================================
delete from public.billetera_inicial;
delete from public.saldos_iniciales;
delete from public.saldos_apertura;
delete from public.cuentas
 where not exists (select 1 from public.movimientos m where m.cuenta = cuentas.id or m.cuenta_origen = cuentas.id);

-- categorías generales (Ajuste de cuadre, Cobro suscripciones, Otro y Otro ingreso las usa la app por dentro)
delete from public.categorias c
 where not exists (select 1 from public.movimientos m where m.categoria = c.nombre);
insert into public.categorias (nombre, tipo, icono, orden) values
  ('Mercado','gasto','🛒',1), ('Comida','gasto','🍽️',2), ('Transporte','gasto','🚌',3),
  ('Arriendo','gasto','🔑',4), ('Servicios del hogar','gasto','🏠',5), ('Celular e internet','gasto','📱',6),
  ('Salud','gasto','💊',7), ('Educación','gasto','📚',8), ('Ropa','gasto','👕',9),
  ('Salidas','gasto','🎉',10), ('Suscripciones','gasto','📺',11), ('Deudas','gasto','💳',12),
  ('Mascotas','gasto','🐾',13), ('Regalos','gasto','🎁',14),
  ('Ajuste de cuadre','gasto','⚖️',98), ('Otro','gasto','✳️',99),
  ('Salario','ingreso','💼',1), ('Trabajos extra','ingreso','🛠️',2), ('Ventas','ingreso','🏷️',3),
  ('Cobro suscripciones','ingreso','💸',4), ('Reembolsos','ingreso','↩️',5),
  ('Regalos recibidos','ingreso','🎁',6), ('Otro ingreso','ingreso','✳️',99)
on conflict (nombre) do nothing;

-- la lista de cobros de siempre arranca con un grupo
insert into public.cobro_grupos (lista_id, nombre, dia, orden)
select '00000000-0000-4000-8000-000000000001', 'Día 1 del mes', 1, 1
 where not exists (select 1 from public.cobro_grupos g where g.lista_id = '00000000-0000-4000-8000-000000000001');

-- marca, edición (personal o business) y avance del tutorial
alter table public.config add column if not exists edicion text not null default 'personal';
alter table public.config drop constraint if exists config_edicion_check;
alter table public.config add constraint config_edicion_check check (edicion in ('personal', 'business'));
alter table public.config add column if not exists onboarding jsonb not null default '{}'::jsonb;
comment on column public.config.edicion is
  'personal = la app se llama COLBily y lleva su logo · business = nombre y logo propios (con código de activación).';
comment on column public.config.onboarding is 'Avance del tutorial inicial: {terminado, hechos, omitidos, excel}.';
update public.config set tema = 'principal', estilo = 'original', app_nombre = 'COLBily',
       usuario_nombre = null, logo = null, logo_v = null, edicion = 'personal', onboarding = '{}'::jsonb
 where id = 1;

-- la app la llama al conectarse: confirma que la base es de COLBily y cuánto se ha anotado
create or replace function public.colbily_info()
returns jsonb
language sql stable set search_path = public as $$
  select jsonb_build_object(
    'app', 'COLBily',
    'version', 1,
    'cuentas', (select count(*) from cuentas where borrada_en is null),
    'movimientos', (select count(*) from movimientos where not historico),
    'primer_movimiento', (select min(fecha) from movimientos where not historico));
$$;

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

-- =====================================================================
--  COLBILY 4 · PRÉSTAMOS (Más › Préstamos)
--  A quién le prestaste, cuánto te debe y cuánto te ha pagado.
--  · prestamo_personas: las personas, como las categorías: sirven para escribir
--    rápido. Borrar una persona (borrada_en) no toca sus préstamos ni sus movimientos.
--  · prestamos: cada préstamo. Guarda el nombre de la persona (por si la borras),
--    el monto, de qué cuenta salió y el movimiento que la sacó (si lo hubo).
--    Si se le prestó con una compra a cuotas de la tarjeta, la persona paga por
--    cuotas: cuotas, cuota_valor y tasa_mensual son los de esa compra.
--  · prestamo_pagos: lo que te ha pagado, cada vez, con el movimiento que entró
--    la plata (o ninguno, si ya estaba anotado).
--  Lo que debe = (cuotas × cuota con intereses, o el monto) − lo pagado − lo perdonado.
--  Borrar un préstamo o un pago NO borra sus movimientos; borrar un movimiento
--  deja el préstamo como estaba (solo pierde el enlace).
--  Se puede correr varias veces: no borra ni cambia lo que ya está anotado.
-- =====================================================================
create table if not exists public.prestamo_personas (
  id         uuid primary key default gen_random_uuid(),
  nombre     text not null check (length(btrim(nombre)) between 1 and 40),
  orden      int  not null default 0,
  borrada_en timestamptz,
  creada_en  timestamptz not null default now()
);
create unique index if not exists prestamo_personas_nombre
  on public.prestamo_personas (lower(btrim(nombre))) where borrada_en is null;
comment on table public.prestamo_personas is 'Las personas a las que les prestas plata (para escribir rápido). Borrarlas no toca nada más.';
alter table public.prestamo_personas enable row level security;

create table if not exists public.prestamos (
  id            uuid primary key default gen_random_uuid(),
  persona_id    uuid references public.prestamo_personas(id) on delete set null,
  persona       text not null check (length(btrim(persona)) between 1 and 40),
  monto         numeric(12,2) not null check (monto > 0),
  fecha         date not null default current_date,
  nota          text,
  cuenta        text references public.cuentas(id) on update cascade on delete set null,
  movimiento_id uuid references public.movimientos(id) on delete set null,
  cuotas        int check (cuotas is null or cuotas between 1 and 72),
  cuota_valor   numeric(12,2) check (cuota_valor is null or cuota_valor > 0),
  tasa_mensual  numeric(9,4)  check (tasa_mensual is null or tasa_mensual >= 0),
  perdonado     numeric(12,2) not null default 0 check (perdonado >= 0),
  created_at    timestamptz not null default now()
);
create index if not exists idx_prestamos_persona on public.prestamos (persona_id);
comment on table public.prestamos is 'Cada préstamo: a quién, cuánto, de qué cuenta salió y (si fue a cuotas) sus cuotas.';
comment on column public.prestamos.perdonado is 'Lo que le regalaste de lo que debía (ej. te pagó 13.000 de 15.000 y le dejaste los 2.000).';
alter table public.prestamos enable row level security;

create table if not exists public.prestamo_pagos (
  id            uuid primary key default gen_random_uuid(),
  prestamo_id   uuid not null references public.prestamos(id) on delete cascade,
  monto         numeric(12,2) not null check (monto > 0),
  fecha         date not null default current_date,
  cuotas        int check (cuotas is null or cuotas >= 1),
  cuenta        text references public.cuentas(id) on update cascade on delete set null,
  movimiento_id uuid references public.movimientos(id) on delete set null,
  nota          text,
  created_at    timestamptz not null default now()
);
create index if not exists idx_prestamo_pagos_prestamo on public.prestamo_pagos (prestamo_id);
comment on table public.prestamo_pagos is 'Lo que te han pagado de cada préstamo y a qué cuenta entró.';
alter table public.prestamo_pagos enable row level security;

-- lo que deben, préstamo por préstamo (la app lo usa para el resumen "Te deben")
create or replace function public.prestamos_estado()
returns table (id uuid, persona text, total numeric, pagado numeric, perdonado numeric, saldo numeric)
language sql stable set search_path = public as $$
  select p.id, p.persona, t.total, coalesce(g.pagado, 0), p.perdonado,
         greatest(round(t.total - coalesce(g.pagado, 0) - p.perdonado, 2), 0)
  from prestamos p
  cross join lateral (select case when coalesce(p.cuotas, 1) > 1 and p.cuota_valor is not null and coalesce(p.tasa_mensual, 0) > 0
                                  then round(p.cuota_valor * p.cuotas, 2) else p.monto end as total) t
  left join (select prestamo_id, sum(monto) as pagado from prestamo_pagos group by 1) g on g.prestamo_id = p.id;
$$;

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
