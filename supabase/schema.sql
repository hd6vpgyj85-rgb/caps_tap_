-- Antes de ejecutar: reemplaza TU-CORREO-ADMIN@EJEMPLO.COM por el correo
-- que usarás para iniciar sesión en el panel admin (el mismo de js/config.js).

create extension if not exists "pgcrypto";

create table if not exists categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  icon text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  price numeric(10,2) not null default 0,
  image_url text,
  category_id uuid references categories(id) on delete set null,
  featured boolean not null default false,
  in_stock boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

alter table categories enable row level security;
alter table products enable row level security;

create policy "Lectura publica categorias" on categories for select using (true);
create policy "Lectura publica productos" on products for select using (true);

create policy "Admin gestiona categorias" on categories for all
  using (auth.jwt() ->> 'email' = 'TU-CORREO-ADMIN@EJEMPLO.COM')
  with check (auth.jwt() ->> 'email' = 'TU-CORREO-ADMIN@EJEMPLO.COM');

create policy "Admin gestiona productos" on products for all
  using (auth.jwt() ->> 'email' = 'TU-CORREO-ADMIN@EJEMPLO.COM')
  with check (auth.jwt() ->> 'email' = 'TU-CORREO-ADMIN@EJEMPLO.COM');

insert into storage.buckets (id, name, public)
values ('products', 'products', true)
on conflict (id) do nothing;

create policy "Lectura publica imagenes" on storage.objects for select
  using (bucket_id = 'products');

create policy "Admin sube imagenes" on storage.objects for insert
  with check (bucket_id = 'products' and auth.jwt() ->> 'email' = 'TU-CORREO-ADMIN@EJEMPLO.COM');

create policy "Admin actualiza imagenes" on storage.objects for update
  using (bucket_id = 'products' and auth.jwt() ->> 'email' = 'TU-CORREO-ADMIN@EJEMPLO.COM');

create policy "Admin borra imagenes" on storage.objects for delete
  using (bucket_id = 'products' and auth.jwt() ->> 'email' = 'TU-CORREO-ADMIN@EJEMPLO.COM');

insert into categories (name, slug, icon, sort_order) values
  ('Gorras', 'gorras', 'cap', 1),
  ('Playeras', 'playeras', 'shirt', 2),
  ('Hoodies', 'hoodies', 'hoodie', 3),
  ('Crocs', 'crocs', 'sandal', 4)
on conflict (slug) do nothing;
