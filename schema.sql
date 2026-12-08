-- ============================================================
-- Gestión de taller · Esquema Supabase (idempotente)
-- Pega TODO en Supabase > SQL Editor > Run. Se puede ejecutar varias veces.
-- ============================================================

-- 1) Tablas base
create table if not exists public.talleres (
  id uuid primary key default gen_random_uuid(),
  nombre text not null default 'Mi taller',
  moneda text not null default 'EUR' check (moneda in ('EUR','ARS','USD')),
  precio_hilado_kg numeric not null default 30,
  precio_tela_m2 numeric not null default 8,
  precio_latex_m2 numeric not null default 6,
  precio_hora numeric not null default 15,
  horas_m2 numeric not null default 3,
  consumo_hilado_g_m2 numeric not null default 900,
  margen numeric not null default 40,
  creado timestamptz not null default now()
);

create table if not exists public.miembros (
  taller_id uuid references public.talleres on delete cascade,
  user_id uuid references auth.users on delete cascade,
  rol text not null default 'owner',
  primary key (taller_id, user_id)
);

-- 2) Funciones (SECURITY DEFINER evita recursión en RLS)
create or replace function public.mis_talleres() returns setof uuid
language sql stable security definer set search_path = public as
$$ select taller_id from public.miembros where user_id = auth.uid() $$;

create or replace function public.mi_taller() returns uuid
language sql stable security definer set search_path = public as
$$ select taller_id from public.miembros where user_id = auth.uid() limit 1 $$;

-- 3) Tablas de negocio (taller_id se rellena solo con mi_taller())
create table if not exists public.clientes (
  id uuid primary key default gen_random_uuid(),
  taller_id uuid not null default public.mi_taller() references public.talleres on delete cascade,
  nombre text not null, telefono text, email text, notas text,
  creado timestamptz not null default now()
);

create table if not exists public.hilados (
  id uuid primary key default gen_random_uuid(),
  taller_id uuid not null default public.mi_taller() references public.talleres on delete cascade,
  nombre text not null, color text,
  stock_g numeric not null default 0, minimo_g numeric not null default 500, precio_kg numeric not null default 0,
  creado timestamptz not null default now()
);

create table if not exists public.pedidos (
  id uuid primary key default gen_random_uuid(),
  taller_id uuid not null default public.mi_taller() references public.talleres on delete cascade,
  cliente_id uuid references public.clientes on delete set null,
  descripcion text not null, ancho_cm numeric, alto_cm numeric, precio numeric not null default 0,
  estado text not null default 'pendiente' check (estado in ('pendiente','tufting','acabado','listo','entregado')),
  fecha_entrega date,
  creado timestamptz not null default now()
);

create table if not exists public.eventos (
  id uuid primary key default gen_random_uuid(),
  taller_id uuid not null default public.mi_taller() references public.talleres on delete cascade,
  titulo text not null, fecha date not null, nota text,
  creado timestamptz not null default now()
);

create table if not exists public.movimientos (
  id uuid primary key default gen_random_uuid(),
  taller_id uuid not null default public.mi_taller() references public.talleres on delete cascade,
  tipo text not null check (tipo in ('ingreso','gasto')),
  concepto text not null, monto numeric not null check (monto >= 0), fecha date not null default current_date,
  creado timestamptz not null default now()
);

create index if not exists pedidos_taller_estado_idx on public.pedidos (taller_id, estado);
create index if not exists movimientos_taller_fecha_idx on public.movimientos (taller_id, fecha);

-- 4) Row Level Security: cada taller solo ve sus datos
alter table public.talleres enable row level security;
alter table public.miembros enable row level security;

drop policy if exists talleres_select on public.talleres;
create policy talleres_select on public.talleres for select to authenticated
  using (id in (select public.mis_talleres()));

drop policy if exists talleres_update on public.talleres;
create policy talleres_update on public.talleres for update to authenticated
  using (id in (select public.mis_talleres())) with check (id in (select public.mis_talleres()));

drop policy if exists miembros_select on public.miembros;
create policy miembros_select on public.miembros for select to authenticated
  using (user_id = auth.uid());

do $$
declare t text;
begin
  foreach t in array array['clientes','hilados','pedidos','eventos','movimientos'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists aislamiento on public.%I', t);
    execute format('create policy aislamiento on public.%I for all to authenticated using (taller_id in (select public.mis_talleres())) with check (taller_id in (select public.mis_talleres()))', t);
  end loop;
end $$;

-- 5) Alta automática: cada registro crea su propio taller
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare tid uuid;
begin
  insert into public.talleres (nombre)
    values (coalesce(nullif(new.raw_user_meta_data->>'taller',''), 'Mi taller'))
    returning id into tid;
  insert into public.miembros (taller_id, user_id, rol) values (tid, new.id, 'owner');
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- 6) Reparación: crea taller a usuarios que se registraron antes de ejecutar este script
do $$
declare u record; tid uuid;
begin
  for u in select id, raw_user_meta_data from auth.users
           where id not in (select user_id from public.miembros) loop
    insert into public.talleres (nombre)
      values (coalesce(nullif(u.raw_user_meta_data->>'taller',''), 'Mi taller'))
      returning id into tid;
    insert into public.miembros (taller_id, user_id, rol) values (tid, u.id, 'owner');
  end loop;
end $$;
