-- Ejecuta esto una sola vez en el SQL Editor de Supabase (no vuelvas a correr
-- schema.sql completo, ya tiene las tablas creadas).
--
-- Agrega: varias imágenes por producto y precio de oferta (tachado).

alter table products add column if not exists images text[] not null default '{}';
alter table products add column if not exists compare_at_price numeric(10,2);

-- Pasa la imagen que ya tenías a la nueva lista de imágenes, si aplica.
update products
set images = array[image_url]
where (images is null or images = '{}') and image_url is not null;
