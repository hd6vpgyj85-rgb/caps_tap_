# Caps Tap — sitio web

Sitio en HTML/CSS/JS puro, sin frameworks. Catálogo público + panel admin conectado a Supabase. Sin pagos integrados: el carrito solo junta los productos de interés y los manda por WhatsApp.

## Estructura

- `index.html` — página principal (hero, carrusel de destacados, botones de categoría que despliegan sus destacados, carrito, contacto)
- `categoria.html` — una página por categoría (se abre como `categoria.html?c=gorras`; usa el nombre de la categoría de Supabase, no hay que crear archivos nuevos)
- `tienda.html` — catálogo completo con buscador por nombre (todos los productos, sin filtrar por categoría)
- `admin.html` — panel privado para administrar categorías y productos
- `js/config.js` — credenciales y configuración (edítalo con tus datos)
- `js/shared.js` — lógica compartida entre `index.html` y `tienda.html` (carrito, modal de producto, menú, WhatsApp flotante)
- `js/main.js` — lógica propia de la página principal (carrusel de destacados y botones de categoría desplegables)
- Enlaces por producto: `tienda.html?p=<id>` abre el producto directo; el botón "Compartir enlace" del producto lo copia o abre el menú de compartir.
- Detalles: franja animada bajo la portada, divisores entre secciones, selección de talla (va al carrito y al mensaje de WhatsApp), "Ahorras $X" en ofertas, insignia "Nuevo" (14 días) y aviso de "Últimas piezas".
- "¿Cómo comprar?": en cada producto, en el carrito y en el pie de página se abre una guía con los 3 pasos, entregas y envíos, y las políticas (sin devoluciones, cambios según el producto, apartados no reembolsables, sin tienda física). La misma guía aparece antes de ir a WhatsApp a pedir. El texto se edita en `js/shared.js` (función `ensureBuyGuide`).
- Portada: foto de fondo con la etiqueta "Somos de Tapachula, Chiapas". Se cambia desde Admin → Categorías → "Portada de la tienda": subes la foto, la acomodas arrastrando, con zoom y qué tan oscura se ve, y ves cómo queda antes de guardar. Computadora y celular tienen su propia foto (o "Sin imagen") por separado; el celular aplica en pantallas de hasta 767 px. También se puede dejar "Sin imagen" (fondo oscuro con brillo dorado suave). Necesita correr una vez `supabase/add_site_settings.sql`. Si no hay nada guardado, se usa `assets/hero-tapachula.jpg`.
- Referencias: sección "Referencias" en la página principal con capturas de clientes (entregas, pagos, clientes contentos). Al tocar una se abre en grande y se puede pasar de una a otra. Se administran desde Admin → Referencias, con estilo de historias de Instagram: el círculo "Nueva" sube varias a la vez (o se arrastran al panel en computadora) y al tocar una se abre en pantalla completa para ponerle texto, moverla antes o después, o eliminarla. Necesita correr una vez `supabase/add_references.sql` (deja cargadas 4 referencias iniciales de `assets/referencias/`, que se pueden borrar). Si no hay ninguna, la sección no aparece.
- Instagram: el pie de página de todas las páginas lleva a [@caps_tap_](https://www.instagram.com/caps_tap_/).
- `privacidad.html` — aviso de privacidad y política de cookies (enlazados en el pie de página como "Aviso de privacidad" y "Cookies"). La primera visita muestra un aviso breve de cookies que se cierra con "Entendido" y no vuelve a aparecer. Si cambia algo (otra paquetería, otro correo, se agregan estadísticas o publicidad), actualiza el texto y la fecha en `privacidad.html`.
- `js/detalles.js` — detalles y animaciones de la tienda (inicio, tienda y categorías): título de la portada letra por letra, polvo dorado, barra de progreso al hacer scroll, botón para volver arriba, brillo y onda en botones, tarjetas que se inclinan con el mouse, líneas doradas que se dibujan en los títulos, transición suave entre páginas, burbuja "¿Te ayudamos a elegir?" junto a WhatsApp (una vez por visita), corazón animado en el pie de página y doble toque con corazón en las referencias. Todo se desactiva solo si el visitante tiene activado "reducir movimiento" en su dispositivo.
- `js/admin-detalles.js` — animaciones del panel admin: polvo dorado y sacudida de la tarjeta si la contraseña es incorrecta, entrada escalonada de cada pestaña, contadores que suben solos, onda en botones, confeti dorado al guardar y aviso con barra de tiempo. También respeta "reducir movimiento".
- Fotos ligeras: las fotos de productos se reducen al subirlas (máx. 1400 px) y se guardan con caché de un año. Al entrar al panel admin, las fotos pesadas que ya estaban subidas (productos y portada) se reducen solas en segundo plano; el botón "Revisar ahora" del Panel lo hace a mano. Las fotos de la tienda se cargan solo cuando están por verse.
- Uso del plan (`js/admin-uso.js`): en Admin → Panel se ve cuánto se ha usado de cada límite del plan gratis de Supabase (salida en caché, salida, almacenamiento, base de datos y usuarios activos), el ritmo por día, con cuánto cerrará el ciclo y la fecha aproximada en que llegaría al límite. Se basa en un conteo anónimo de visitas; se puede ajustar con los números reales de Supabase para que el cálculo se corrija solo. Necesita correr una vez `supabase/add_usage_stats.sql`.
- `js/categoria.js` — lógica de la página de categoría
- `js/filters.js` — filtros y orden de productos (tienda y categorías)
- `js/tienda.js` — lógica propia de la tienda (cargar todos los productos, filtrar por nombre)
- `js/admin.js` — lógica del panel admin
- `js/icons.js` — íconos de categoría (SVG, sin emojis), usados en el panel admin
- `js/sample-data.js` — categorías/productos de ejemplo (ver sección de abajo)
- `supabase/schema.sql` — script para crear las tablas, políticas y bucket de imágenes (proyecto nuevo)
- `supabase/add_multiple_images.sql` — migración para varias imágenes y precio de oferta (ver abajo)
- `assets/logo.jpg` — logo del negocio

## Productos de ejemplo (mientras cargas los reales)

El sitio ya funciona tal cual lo descargaste, sin Supabase configurado: si no encuentra categorías/productos reales, muestra automáticamente datos de ejemplo (gorras, playeras, hoodies, crocs) marcados con una etiqueta "Ejemplo". En cuanto crees categorías y productos reales en Supabase, el sitio los usa a ellos y deja de mostrar los de ejemplo.

## Modo demo del panel admin

`admin.html` puede abrir **sin pedir contraseña** (modo demo) para enseñarle el panel a tu cliente antes de conectar Supabase. En ese modo los cambios que hagas (crear/editar/eliminar) solo viven en el navegador mientras no recargues la página — no se guardan de verdad. Se activa/desactiva en `js/config.js`:

```js
const DEMO_MODE = false; // true = admin sin login, false = pide correo y contraseña reales
```

## 1. Crear proyecto en Supabase (gratis)

Si es un proyecto nuevo (sin tablas todavía):

1. Entra a [supabase.com](https://supabase.com) y crea un proyecto nuevo.
2. Ve a **SQL Editor** → pega el contenido de `supabase/schema.sql` tal cual (ya trae el correo admin `capstap02@gmail.com`) → ejecútalo.

Esto crea las tablas `categories` y `products`, las políticas de seguridad (lectura pública, escritura solo para `capstap02@gmail.com`), el bucket `products` para imágenes, y 4 categorías iniciales (Gorras, Playeras, Hoodies, Crocs).

### Si ya tenías el proyecto creado (tablas existentes)

Corre también `supabase/add_product_details.sql` (una sola vez) para los datos nuevos del producto: existencias, marca, proveedor y tallas.

Corre `supabase/fix_permissions.sql` (una sola vez) si el sitio sigue mostrando los productos de ejemplo aunque ya tengas categorías en Supabase, o si el admin no te deja guardar. Los proyectos nuevos de Supabase ya no dan permisos automáticos a las tablas.

Corre también `supabase/add_multiple_images.sql` en el SQL Editor (una sola vez). Agrega la columna para varias imágenes por producto y el precio de oferta, sin tocar lo que ya tenías.

Corre también `supabase/add_category_images.sql` (se puede correr de nuevo sin problema) para poder subir una imagen de portada a cada categoría desde el admin. Tamaño recomendado: 1500 × 600 px (horizontal, 5:2). En el admin la imagen se acomoda arrastrándola y con zoom, y se puede reajustar después sin volver a subirla (se guarda la original). La imagen aparece en los botones de "Compra por categoría" y como banner en la página de cada categoría.

Corre también `supabase/add_site_settings.sql` (una sola vez) para poder cambiar la foto de portada desde el admin.

Corre también `supabase/add_references.sql` (una sola vez) para poder subir referencias desde el admin.

Corre también `supabase/add_usage_stats.sql` (una sola vez) para activar la sección "Uso del plan" del panel.

## 2. Crear tu usuario admin

En Supabase: **Authentication → Users → Add user**, crea el usuario con el correo `capstap02@gmail.com` y la contraseña que quieras usar para entrar a `admin.html`.

## 3. Configurar el sitio

`js/config.js` ya trae tu correo configurado. Solo falta completar la URL y la llave de tu proyecto:

```js
const SUPABASE_URL = "https://TU-PROYECTO.supabase.co"; // Project Settings → API
const SUPABASE_ANON_KEY = "..."; // Project Settings → API → anon public key / publishable key
const ADMIN_EMAIL = "capstap02@gmail.com"; // ya configurado
const WHATSAPP_NUMBER = "529621067350"; // ya configurado
const CONTACT_EMAIL = "capstap02@gmail.com"; // ya configurado
const DEMO_MODE = false; // ya con Supabase listo, desactiva el modo demo
```

## 4. Subir a GitHub y publicar en Cloudflare (gratis)

1. Sube este proyecto a un repositorio de GitHub.
2. En Cloudflare, conecta el repositorio desde **Workers & Pages → Crear**.
3. Deja el comando de compilación vacío (es un sitio estático, no necesita build).
4. Despliega. Cada vez que subas cambios al repositorio, Cloudflare vuelve a publicar solo.

## 5. Usar el panel admin

Entra a `tudominio/admin.html`. Con `DEMO_MODE = false`, inicia sesión con el correo y contraseña del paso 2. Desde ahí puedes:

- Crear, editar y eliminar **categorías** (nombre, ícono, orden).
- Crear, editar y eliminar **productos**:
  - Varias **imágenes** por producto (la primera es la foto principal; se pueden agregar o quitar).
  - **Precio normal** y, si quieres, un **precio "antes de oferta"** — si lo pones más alto que el precio normal, en la tienda se ve tachado junto con el % de descuento.
  - Categoría, descripción, destacado, disponibilidad.
- **Reordenar productos** con las flechas ▲▼ de la lista (no hay que escribir ningún número).
- Marcar un producto como **"Destacado"** para que aparezca en esa sección de la página principal.

## Funciones del sitio público

- **Categorías** (debajo del hero): al tocar una se abre su propia página, solo con sus productos, un buscador dentro de la categoría y acceso rápido a las demás.
- **Menú desplegable** (ícono de hamburguesa, pantallas chicas): lleva a "Todos los productos" o a la página de cada categoría.
- **Buscar** (ícono de lupa): lleva a `tienda.html`, el catálogo completo con buscador por nombre — ahí se ven todos los productos sin excepción, no solo los de una categoría.
- **Filtros** (en la tienda y en cada categoría): ordenar por precio o nombre, rango de precio, solo ofertas, solo disponibles, talla, marca y categoría, con contador de resultados.
- **Carrito** (ícono de bolsa): junta productos de interés desde su ficha; desde el carrito se manda un solo mensaje de WhatsApp con todo el pedido y el total.
- **Ícono de usuario**: acceso directo al panel admin (`admin.html`).
- **Botón flotante de WhatsApp**: aparece siempre en la esquina inferior derecha al cargar la página, y se puede arrastrar con el dedo o el mouse a donde estorbe menos.

## Notas

- No hay pagos integrados: tanto "Pedir por WhatsApp" (producto individual) como "Enviar pedido por WhatsApp" (carrito) abren WhatsApp con el mensaje prellenado al número configurado.
- Las imágenes se guardan en el bucket `products` de Supabase Storage (gratis hasta 1 GB).
- Si cambias el correo admin, actualiza tanto `js/config.js` como las políticas en Supabase (`auth.jwt() ->> 'email'`) y crea el usuario correspondiente.
