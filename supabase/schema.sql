-- Correo admin ya configurado: capstap02@gmail.com (debe coincidir con
-- ADMIN_EMAIL en js/config.js y con el usuario que crees en Authentication).

create extension if not exists "pgcrypto";

create table if not exists categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  icon text,
  image_url text,
  image_original_url text,
  image_crop jsonb,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  price numeric(10,2) not null default 0,
  compare_at_price numeric(10,2),
  image_url text,
  images text[] not null default '{}',
  stock integer,
  brand text,
  supplier text,
  sizes text[] not null default '{}',
  category_id uuid references categories(id) on delete set null,
  featured boolean not null default false,
  in_stock boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists site_settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists testimonials (
  id uuid primary key default gen_random_uuid(),
  image_url text not null,
  caption text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

alter table categories enable row level security;
alter table site_settings enable row level security;
alter table testimonials enable row level security;
alter table products enable row level security;

grant usage on schema public to anon, authenticated;
grant select on public.categories, public.products to anon, authenticated;
grant insert, update, delete on public.categories, public.products to authenticated;
grant select on public.site_settings to anon, authenticated;
grant insert, update, delete on public.site_settings to authenticated;
grant select on public.testimonials to anon, authenticated;
grant insert, update, delete on public.testimonials to authenticated;

create policy "Lectura publica categorias" on categories for select using (true);
create policy "Lectura publica productos" on products for select using (true);

create policy "Admin gestiona categorias" on categories for all
  using (auth.jwt() ->> 'email' = 'capstap02@gmail.com')
  with check (auth.jwt() ->> 'email' = 'capstap02@gmail.com');

create policy "Admin gestiona productos" on products for all
  using (auth.jwt() ->> 'email' = 'capstap02@gmail.com')
  with check (auth.jwt() ->> 'email' = 'capstap02@gmail.com');

create policy "Lectura publica ajustes" on site_settings for select using (true);

create policy "Admin gestiona ajustes" on site_settings for all
  using (auth.jwt() ->> 'email' = 'capstap02@gmail.com')
  with check (auth.jwt() ->> 'email' = 'capstap02@gmail.com');

create policy "Lectura publica referencias" on testimonials for select using (true);

create policy "Admin gestiona referencias" on testimonials for all
  using (auth.jwt() ->> 'email' = 'capstap02@gmail.com')
  with check (auth.jwt() ->> 'email' = 'capstap02@gmail.com');

insert into storage.buckets (id, name, public)
values ('products', 'products', true)
on conflict (id) do nothing;

create policy "Lectura publica imagenes" on storage.objects for select
  using (bucket_id = 'products');

create policy "Admin sube imagenes" on storage.objects for insert
  with check (bucket_id = 'products' and auth.jwt() ->> 'email' = 'capstap02@gmail.com');

create policy "Admin actualiza imagenes" on storage.objects for update
  using (bucket_id = 'products' and auth.jwt() ->> 'email' = 'capstap02@gmail.com');

create policy "Admin borra imagenes" on storage.objects for delete
  using (bucket_id = 'products' and auth.jwt() ->> 'email' = 'capstap02@gmail.com');

insert into categories (name, slug, icon, sort_order) values
  ('Gorras', 'gorras', 'cap', 1),
  ('Playeras', 'playeras', 'shirt', 2),
  ('Hoodies', 'hoodies', 'hoodie', 3),
  ('Crocs', 'crocs', 'sandal', 4)
on conflict (slug) do nothing;

insert into testimonials (image_url, sort_order) values
  ('assets/referencias/referencia-1.jpg', 1),
  ('assets/referencias/referencia-2.jpg', 2),
  ('assets/referencias/referencia-3.jpg', 3),
  ('assets/referencias/referencia-4.jpg', 4);
