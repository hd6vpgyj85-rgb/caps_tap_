-- Ejecuta esto una sola vez en el SQL Editor de Supabase.
--
-- Activa la seccion "Uso del plan" del panel admin:
-- 1. Guarda un registro anonimo de cada visita (que pagina y que fotos se
--    descargaron por primera vez en ese navegador). No guarda datos personales.
-- 2. Crea la funcion usage_stats(), que solo el correo admin puede usar, para
--    calcular cuanto se ha descargado, el peso de la base de datos y de las fotos.
-- Los registros con mas de 120 dias se borran solos.

create table if not exists public.site_visits (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  page text not null default '',
  images text[] not null default '{}',
  api_bytes integer not null default 0
);

create index if not exists site_visits_created_at_idx on public.site_visits (created_at);

alter table public.site_visits enable row level security;

grant usage on schema public to anon, authenticated;
grant insert on public.site_visits to anon, authenticated;
grant select, delete on public.site_visits to authenticated;
grant usage, select on sequence public.site_visits_id_seq to anon, authenticated;

drop policy if exists "Registrar visitas" on public.site_visits;
create policy "Registrar visitas" on public.site_visits for insert to anon, authenticated
  with check (
    char_length(page) <= 40
    and cardinality(images) <= 300
    and api_bytes between 0 and 20000000
  );

drop policy if exists "Admin lee visitas" on public.site_visits;
create policy "Admin lee visitas" on public.site_visits for select to authenticated
  using (auth.jwt() ->> 'email' = 'capstap02@gmail.com');

drop policy if exists "Admin borra visitas" on public.site_visits;
create policy "Admin borra visitas" on public.site_visits for delete to authenticated
  using (auth.jwt() ->> 'email' = 'capstap02@gmail.com');

create or replace function public.usage_stats(p_since timestamptz default date_trunc('month', now()))
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  result json;
begin
  if coalesce(auth.jwt() ->> 'email', '') <> 'capstap02@gmail.com' then
    raise exception 'not allowed';
  end if;

  delete from public.site_visits where created_at < now() - interval '120 days';

  select json_build_object(
    'db_bytes', pg_database_size(current_database()),
    'storage_bytes', (select coalesce(sum((o.metadata ->> 'size')::bigint), 0) from storage.objects o),
    'storage_files', (select count(*) from storage.objects o),
    'mau', (select count(*) from auth.users u where u.last_sign_in_at >= p_since),
    'first_visit', (select min(v.created_at) from public.site_visits v),
    'days', (
      select coalesce(json_agg(d order by d.day), '[]'::json)
      from (
        select
          (x.created_at at time zone 'America/Mexico_City')::date as day,
          count(*) filter (where x.page not like '%+') as views,
          coalesce(sum(x.api_bytes), 0) as api_bytes,
          coalesce(sum(x.img_bytes), 0) as image_bytes
        from (
          select
            v.created_at,
            v.page,
            v.api_bytes,
            (
              select coalesce(sum((o.metadata ->> 'size')::bigint), 0)
              from storage.objects o
              where o.bucket_id = 'products' and o.name = any (v.images)
            ) as img_bytes
          from public.site_visits v
          where v.created_at >= now() - interval '70 days'
        ) x
        group by 1
      ) d
    )
  ) into result;

  return result;
end;
$$;

revoke all on function public.usage_stats(timestamptz) from public;
revoke all on function public.usage_stats(timestamptz) from anon;
grant execute on function public.usage_stats(timestamptz) to authenticated;
