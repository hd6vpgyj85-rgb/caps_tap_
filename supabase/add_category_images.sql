-- Ejecuta esto en el SQL Editor de Supabase. Se puede correr varias veces sin problema.
--
-- Permite poner una imagen de portada a cada categoría (se ve en los
-- botones de "Compra por categoría" y arriba de la página de cada categoría)
-- y guardar la foto original con su encuadre para reacomodarla después
-- desde el admin sin volver a subirla.

alter table categories add column if not exists image_url text;
alter table categories add column if not exists image_original_url text;
alter table categories add column if not exists image_crop jsonb;
