-- Ejecuta esto una sola vez en el SQL Editor de Supabase.
--
-- Los proyectos nuevos de Supabase ya no dan permisos automáticos a las
-- tablas que creas. Sin esto, el sitio no puede leer categorías/productos
-- (se ven los de ejemplo) y el admin no puede guardar productos.
-- La seguridad real sigue en las políticas RLS: el público solo lee y
-- únicamente tu correo admin puede escribir.

grant usage on schema public to anon, authenticated;

grant select on public.categories, public.products to anon, authenticated;
grant insert, update, delete on public.categories, public.products to authenticated;
