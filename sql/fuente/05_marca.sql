-- =====================================================================
--  COLBILY · LO QUE LA APP NECESITA EN LA CONFIGURACIÓN (no borra nada)
-- =====================================================================
alter table public.config add column if not exists tema           text not null default 'principal';
alter table public.config add column if not exists app_nombre     text;
alter table public.config add column if not exists usuario_nombre text;
alter table public.config add column if not exists logo           text;
alter table public.config add column if not exists logo_v         text;
alter table public.config add column if not exists estilo         text not null default 'original';
alter table public.config add column if not exists edicion text not null default 'personal';
alter table public.config drop constraint if exists config_edicion_check;
alter table public.config add constraint config_edicion_check check (edicion in ('personal', 'business'));
alter table public.config add column if not exists onboarding jsonb not null default '{}'::jsonb;
comment on column public.config.edicion is
  'personal = la app se llama COLBily y lleva su logo · business = nombre y logo propios (con código de activación).';
comment on column public.config.onboarding is 'Avance del tutorial inicial: {terminado, hechos, omitidos, excel}.';
-- tú ya conoces la app: sin recorrido de bienvenida (se repite cuando quieras en Ajustes)
update public.config
   set onboarding = coalesce(onboarding, '{}'::jsonb) || '{"terminado": true, "setup": "listo", "excel": true}'::jsonb
 where id = 1 and coalesce(onboarding, '{}'::jsonb) = '{}'::jsonb;
-- las dos categorías que la app usa por dentro
insert into public.categorias (nombre, tipo, icono, orden) values
  ('Ajuste de cuadre', 'gasto', '⚖️', 98), ('Cobro suscripciones', 'ingreso', '💸', 4)
on conflict (nombre) do nothing;
