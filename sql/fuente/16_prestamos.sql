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
