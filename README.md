# Caps Tap — sitio web

Sitio en HTML/CSS/JS puro, sin frameworks. Catálogo público + panel admin conectado a Supabase. Sin carrito de compras: cada producto redirige a WhatsApp para cerrar la venta.

## Estructura

- `index.html` — sitio público (hero, destacados, categorías, productos, contacto)
- `admin.html` — panel privado para administrar categorías y productos
- `js/config.js` — credenciales y configuración (edítalo con tus datos)
- `js/main.js` — lógica del sitio público
- `js/admin.js` — lógica del panel admin
- `supabase/schema.sql` — script para crear las tablas, políticas y bucket de imágenes
- `assets/logo.jpg` — logo del negocio

## 1. Crear proyecto en Supabase (gratis)

1. Entra a [supabase.com](https://supabase.com) y crea un proyecto nuevo.
2. Ve a **SQL Editor** → pega el contenido de `supabase/schema.sql`.
3. Antes de ejecutarlo, reemplaza **todas** las apariciones de `TU-CORREO-ADMIN@EJEMPLO.COM` por el correo con el que vas a entrar al panel admin.
4. Ejecuta el script. Esto crea:
   - Tablas `categories` y `products`
   - Políticas de seguridad (RLS): lectura pública, escritura solo para tu correo admin
   - Bucket público `products` para las imágenes
   - 4 categorías iniciales: Gorras, Playeras, Hoodies, Crocs

## 2. Crear tu usuario admin

En Supabase: **Authentication → Users → Add user**, crea el usuario con el mismo correo que pusiste en el script y una contraseña. Ese es el único correo que podrá entrar a `admin.html`.

## 3. Configurar el sitio

Edita `js/config.js`:

```js
const SUPABASE_URL = "https://TU-PROYECTO.supabase.co"; // Project Settings → API
const SUPABASE_ANON_KEY = "..."; // Project Settings → API → anon public key
const ADMIN_EMAIL = "tucorreo@ejemplo.com"; // el mismo del paso 2
const WHATSAPP_NUMBER = "529621067350"; // ya configurado
const CONTACT_EMAIL = ""; // opcional, se muestra en el footer si lo llenas
```

## 4. Subir a GitHub y publicar en Cloudflare Pages (gratis)

1. Sube este proyecto a un repositorio de GitHub.
2. En [Cloudflare Pages](https://pages.cloudflare.com), conecta el repositorio.
3. Configuración de build:
   - **Build command:** (vacío)
   - **Build output directory:** `/`
4. Despliega. Cloudflare te da un dominio `tu-proyecto.pages.dev`, y puedes conectar tu dominio propio gratis desde la misma pantalla.

## 5. Usar el panel admin

Entra a `tudominio.pages.dev/admin.html`, inicia sesión con el correo y contraseña del paso 2. Desde ahí puedes:

- Crear, editar y eliminar **categorías** (nombre, ícono emoji, orden).
- Crear, editar y eliminar **productos** (nombre, descripción, precio, categoría, imagen, destacado, disponibilidad).
- Marcar un producto como **"Destacado"** para que aparezca en la sección "Destacados" de la página principal.

Los productos se acomodan automáticamente según la categoría que el cliente toque en la página principal.

## Notas

- No hay carrito ni pagos integrados: al tocar "Pedir por WhatsApp" en un producto, se abre WhatsApp con un mensaje prellenado al número configurado.
- Las imágenes se guardan en el bucket `products` de Supabase Storage (gratis hasta 1 GB).
- Si cambias el correo admin, actualiza tanto `js/config.js` como las políticas en Supabase (`auth.jwt() ->> 'email'`) y crea el usuario correspondiente.
