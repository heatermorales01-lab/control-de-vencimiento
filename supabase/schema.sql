-- =====================================================================
-- Control de vencimiento · Esquema de base de datos (Supabase / Postgres)
-- Ejecútalo completo en: Supabase > SQL Editor > New query > Run
-- Es seguro volver a ejecutarlo (usa IF NOT EXISTS / OR REPLACE).
-- =====================================================================

-- 1. Ajustes por usuario ------------------------------------------------
create table if not exists public.user_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  alert_days int not null default 7 check (alert_days between 1 and 90),
  created_at timestamptz not null default now()
);

-- 2. Categorías ---------------------------------------------------------
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  emoji text not null default '🍽️',
  created_at timestamptz not null default now(),
  unique (user_id, name)
);

-- 3. Alimentos ----------------------------------------------------------
create table if not exists public.food_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  category_id uuid references public.categories(id) on delete set null,
  quantity numeric not null default 1 check (quantity > 0),
  unit text not null default 'unidad',
  location text not null default 'Despensa',
  entry_date date not null default current_date,
  expiry_date date not null,
  notes text,
  status text not null default 'active' check (status in ('active', 'consumed', 'discarded')),
  closed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists food_items_user_status_expiry_idx
  on public.food_items (user_id, status, expiry_date);

-- 3b. Lista de compras --------------------------------------------------
create table if not exists public.shopping_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  category_id uuid references public.categories(id) on delete set null,
  quantity numeric not null default 1 check (quantity > 0),
  unit text not null default 'unidad',
  checked boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists shopping_items_user_idx
  on public.shopping_items (user_id, checked);

-- 4. Seguridad por fila (cada persona solo ve lo suyo) -------------------
alter table public.user_settings enable row level security;
alter table public.categories enable row level security;
alter table public.food_items enable row level security;
alter table public.shopping_items enable row level security;

drop policy if exists "settings_own" on public.user_settings;
create policy "settings_own" on public.user_settings
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "categories_own" on public.categories;
create policy "categories_own" on public.categories
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "food_items_own" on public.food_items;
create policy "food_items_own" on public.food_items
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "shopping_items_own" on public.shopping_items;
create policy "shopping_items_own" on public.shopping_items
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- 4b. Permisos para la API (necesarios en proyectos nuevos de Supabase) ---
grant usage on schema public to authenticated;
grant select, insert, update, delete
  on public.user_settings, public.categories, public.food_items, public.shopping_items
  to authenticated;

-- 5. Al registrarse un usuario: crear sus ajustes y categorías base -------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.user_settings (user_id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'display_name', split_part(new.email, '@', 1)))
  on conflict (user_id) do nothing;

  insert into public.categories (user_id, name, emoji) values
    (new.id, 'Lácteos', '🥛'),
    (new.id, 'Carnes', '🥩'),
    (new.id, 'Frutas y verduras', '🥬'),
    (new.id, 'Granos y cereales', '🌾'),
    (new.id, 'Enlatados', '🥫'),
    (new.id, 'Panadería', '🍞'),
    (new.id, 'Bebidas', '🧃'),
    (new.id, 'Congelados', '🧊'),
    (new.id, 'Otros', '🍽️')
  on conflict do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
