-- Ejecuta esto una sola vez en el SQL Editor de Supabase.
--
-- Permite poner una imagen de portada a cada categoría (se ve en los
-- botones de "Compra por categoría" y arriba de la página de cada categoría).

alter table categories add column if not exists image_url text;
