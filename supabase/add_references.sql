-- Ejecuta esto una sola vez en el SQL Editor de Supabase.
--
-- Crea la tabla de referencias (capturas de clientes, entregas y pagos)
-- que se suben desde el admin y se muestran en la página principal.
-- Todos pueden verlas; solo el correo admin puede subirlas o borrarlas.
-- Si la tabla está vacía, agrega las 4 referencias iniciales que vienen
-- con el sitio (después se pueden borrar desde el admin).

create table if not exists public.testimonials (
  id uuid primary key default gen_random_uuid(),
  image_url text not null,
  caption text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

alter table public.testimonials enable row level security;

grant usage on schema public to anon, authenticated;
grant select on public.testimonials to anon, authenticated;
grant insert, update, delete on public.testimonials to authenticated;

drop policy if exists "Lectura publica referencias" on public.testimonials;
create policy "Lectura publica referencias" on public.testimonials for select using (true);

drop policy if exists "Admin gestiona referencias" on public.testimonials;
create policy "Admin gestiona referencias" on public.testimonials for all
  using (auth.jwt() ->> 'email' = 'capstap02@gmail.com')
  with check (auth.jwt() ->> 'email' = 'capstap02@gmail.com');

insert into public.testimonials (image_url, sort_order)
select v.image_url, v.sort_order
from (values
  ('assets/referencias/referencia-1.jpg', 1),
  ('assets/referencias/referencia-2.jpg', 2),
  ('assets/referencias/referencia-3.jpg', 3),
  ('assets/referencias/referencia-4.jpg', 4)
) as v(image_url, sort_order)
where not exists (select 1 from public.testimonials);
