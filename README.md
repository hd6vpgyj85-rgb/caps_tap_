# Caps Tap — sitio web

Sitio en HTML/CSS/JS puro, sin frameworks. Catálogo público + panel admin conectado a Supabase. Sin pagos integrados: el carrito solo junta los productos de interés y los manda por WhatsApp.

## Estructura

- `index.html` — sitio público (hero, destacados, categorías, búsqueda, carrito, contacto)
- `admin.html` — panel privado para administrar categorías y productos
- `js/config.js` — credenciales y configuración (edítalo con tus datos)
- `js/main.js` — lógica del sitio público
- `js/admin.js` — lógica del panel admin
- `js/icons.js` — íconos de categoría (SVG, sin emojis)
- `js/sample-data.js` — categorías/productos de ejemplo (ver sección de abajo)
- `supabase/schema.sql` — script para crear las tablas, políticas y bucket de imágenes
- `assets/logo.jpg` — logo del negocio

## Productos de ejemplo (mientras cargas los reales)

El sitio ya funciona tal cual lo descargaste, sin Supabase configurado: si no encuentra categorías/productos reales, muestra automáticamente datos de ejemplo (gorras, playeras, hoodies, crocs) marcados con una etiqueta "Ejemplo". En cuanto crees categorías y productos reales en Supabase, el sitio los usa a ellos y deja de mostrar los de ejemplo.

## Modo demo del panel admin

Por default, `admin.html` abre **sin pedir contraseña** (modo demo) para que puedas enseñarle el panel a tu cliente antes de conectar Supabase. En ese modo los cambios que hagas (crear/editar/eliminar) solo viven en el navegador mientras no recargues la página — no se guardan de verdad.

Cuando ya tengas Supabase conectado (pasos de abajo) y tu usuario admin creado, abre `js/config.js` y pon:

```js
const DEMO_MODE = false;
```

Así el panel pedirá correo y contraseña reales, y los cambios sí se guardan en Supabase.

## 1. Crear proyecto en Supabase (gratis)

1. Entra a [supabase.com](https://supabase.com) y crea un proyecto nuevo.
2. Ve a **SQL Editor** → pega el contenido de `supabase/schema.sql` tal cual (ya trae el correo admin `capstap02@gmail.com`).
3. Ejecuta el script. Esto crea:
   - Tablas `categories` y `products`
   - Políticas de seguridad (RLS): lectura pública, escritura solo para `capstap02@gmail.com`
   - Bucket público `products` para las imágenes
   - 4 categorías iniciales: Gorras, Playeras, Hoodies, Crocs

## 2. Crear tu usuario admin

En Supabase: **Authentication → Users → Add user**, crea el usuario con el correo `capstap02@gmail.com` y la contraseña que quieras usar para entrar a `admin.html`.

## 3. Configurar el sitio

`js/config.js` ya trae tu correo configurado. Solo falta completar la URL y la llave de tu proyecto:

```js
const SUPABASE_URL = "https://TU-PROYECTO.supabase.co"; // Project Settings → API
const SUPABASE_ANON_KEY = "..."; // Project Settings → API → anon public key
const ADMIN_EMAIL = "capstap02@gmail.com"; // ya configurado
const WHATSAPP_NUMBER = "529621067350"; // ya configurado
const CONTACT_EMAIL = "capstap02@gmail.com"; // ya configurado
const DEMO_MODE = false; // ya con Supabase listo, desactiva el modo demo
```

Reemplaza solo `SUPABASE_URL` y `SUPABASE_ANON_KEY` con los datos de **Project Settings → API** de tu proyecto, y cambia `DEMO_MODE` a `false`.

## 4. Subir a GitHub y publicar en Cloudflare Pages (gratis)

1. Sube este proyecto a un repositorio de GitHub.
2. En [Cloudflare Pages](https://pages.cloudflare.com), conecta el repositorio.
3. Configuración de build:
   - **Build command:** (vacío)
   - **Build output directory:** `/`
4. Despliega. Cloudflare te da un dominio `tu-proyecto.pages.dev`, y puedes conectar tu dominio propio gratis desde la misma pantalla.

## 5. Usar el panel admin

Entra a `tudominio.pages.dev/admin.html`. Con `DEMO_MODE = false`, inicia sesión con el correo y contraseña del paso 2. Desde ahí puedes:

- Crear, editar y eliminar **categorías** (nombre, ícono, orden).
- Crear, editar y eliminar **productos** (nombre, descripción, precio, categoría, imagen, destacado, disponibilidad).
- Marcar un producto como **"Destacado"** para que aparezca en la sección "Destacados" de la página principal.

Los productos se acomodan automáticamente según la categoría que el cliente toque en la página principal, en el menú desplegable (pantallas chicas) o en la búsqueda.

## Funciones del sitio público

- **Menú desplegable** (ícono de hamburguesa, pantallas chicas): lista rápida de categorías.
- **Búsqueda** (ícono de lupa): busca productos por nombre.
- **Carrito** (ícono de bolsa): junta productos de interés; desde ahí se manda un solo mensaje de WhatsApp con todo el pedido y el total. También se puede agregar un producto directo desde su tarjeta (botón "+") o desde su ficha.
- **Ícono de usuario**: acceso directo al panel admin (`admin.html`).
- **Botón flotante de WhatsApp**: aparece siempre en la esquina inferior derecha al cargar la página, y se puede arrastrar con el dedo o el mouse a donde estorbe menos.

## Notas

- No hay pagos integrados: tanto "Pedir por WhatsApp" (producto individual) como "Enviar pedido por WhatsApp" (carrito) abren WhatsApp con el mensaje prellenado al número configurado.
- Las imágenes se guardan en el bucket `products` de Supabase Storage (gratis hasta 1 GB).
- Si cambias el correo admin, actualiza tanto `js/config.js` como las políticas en Supabase (`auth.jwt() ->> 'email'`) y crea el usuario correspondiente.
