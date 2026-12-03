-- Ejecuta esto una sola vez en el SQL Editor de Supabase.
--
-- Guarda ajustes de la tienda que se editan desde el admin, como la foto
-- de portada (imagen, encuadre, zoom y qué tan oscura se ve).
-- Todos pueden leerlos; solo el correo admin puede cambiarlos.

create table if not exists public.site_settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.site_settings enable row level security;

grant usage on schema public to anon, authenticated;
grant select on public.site_settings to anon, authenticated;
grant insert, update, delete on public.site_settings to authenticated;

drop policy if exists "Lectura publica ajustes" on public.site_settings;
create policy "Lectura publica ajustes" on public.site_settings for select using (true);

drop policy if exists "Admin gestiona ajustes" on public.site_settings;
create policy "Admin gestiona ajustes" on public.site_settings for all
  using (auth.jwt() ->> 'email' = 'capstap02@gmail.com')
  with check (auth.jwt() ->> 'email' = 'capstap02@gmail.com');
