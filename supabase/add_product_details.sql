-- Ejecuta esto una sola vez en el SQL Editor de Supabase.
--
-- Agrega los datos nuevos del formulario de productos: existencias, marca,
-- proveedor, tallas y nivel. Los productos que ya tienes no se pierden:
-- quedan con "existencias sin dato" hasta que los edites.

alter table products add column if not exists stock integer;
alter table products add column if not exists brand text;
alter table products add column if not exists supplier text;
alter table products add column if not exists sizes text[] not null default '{}';
alter table products add column if not exists levels text[] not null default '{}';
