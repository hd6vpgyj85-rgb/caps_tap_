let allCategories = [];
let allProductsLoaded = [];
let editingCategoryId = null;
let categoryImage = null;
let categoryStaticUrl = null;
let categoryCrop = { z: 1, x: 0.5, y: 0.5 };
let categoryImageChanged = false;
let categoryImageError = '';
let categoryLoadToken = 0;

const CATEGORY_IMAGE_W = 1500;
const CATEGORY_IMAGE_H = 600;
const CATEGORY_ORIGINAL_MAX = 2400;
const CATEGORY_ZOOM_MAX = 3;
const STORAGE_CACHE = '31536000';
const PRODUCT_IMAGE_MAX = 1400;
const PRODUCT_IMAGE_QUALITY = 0.82;
const HERO_IMAGE_MAX = 2000;
const OPTIMIZE_MIN_BYTES = 350 * 1024;
let editingProductId = null;

let demoCategories = [];
let demoProducts = [];
let demoIdCounter = 1;

let currentProductImages = [];
let pendingImageFiles = [];
let productStatusFilter = 'todos';

document.addEventListener('DOMContentLoaded', init);

async function init() {
  setupNav();
  setupLogin();
  setupLogout();
  setupCategoryForm();
  setupHeroEditor();
  setupReferencesAdmin();
  setupImageOptimizer();
  setupProductForm();
  setupImagePicker();
  setupProductToolbar();
  setupProductViews();
  setupDelights();

  if (DEMO_MODE) {
    demoCategories = JSON.parse(JSON.stringify(SAMPLE_CATEGORIES));
    demoProducts = JSON.parse(JSON.stringify(SAMPLE_PRODUCTS));
    demoReferences = [1, 2, 3, 4].map((n) => ({ id: `ref-demo-${n}`, image_url: `assets/referencias/referencia-${n}.jpg`, caption: '', sort_order: n }));
    showDashboard(null);
    return;
  }

  const { data: { session } } = await supabaseClient.auth.getSession();
  if (session && session.user.email === ADMIN_EMAIL) {
    showDashboard(session.user.email);
  } else {
    showLogin();
  }
}

function showLogin() {
  document.getElementById('login-screen').style.display = 'flex';
  document.getElementById('dashboard').style.display = 'none';
}

async function showDashboard(email) {
  document.getElementById('login-screen').style.display = 'none';
  document.getElementById('dashboard').style.display = 'block';

  const demoBanner = document.getElementById('demo-banner');
  const userEmailEl = document.getElementById('current-user-email');

  if (DEMO_MODE) {
    demoBanner.hidden = false;
    userEmailEl.textContent = 'Modo demo (sin Supabase)';
  } else {
    demoBanner.hidden = true;
    userEmailEl.textContent = email;
  }

  setGreeting();
  await loadCategories();
  loadHeroSettings();
  loadReferencesAdmin();
  await loadProducts();
  autoOptimizeImages();
  if (typeof loadUsagePanel === 'function') loadUsagePanel();
}

function setGreeting() {
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Buenos días' : hour < 19 ? 'Buenas tardes' : 'Buenas noches';
  document.getElementById('panel-greeting').textContent = greeting;
}

function setupDelights() {
  const pwd = document.getElementById('login-password');
  const toggle = document.getElementById('toggle-password');
  toggle.addEventListener('click', () => {
    const hidden = pwd.type === 'password';
    pwd.type = hidden ? 'text' : 'password';
    toggle.textContent = hidden ? 'Ocultar' : 'Ver';
  });

  document.getElementById('quick-add-product').addEventListener('click', () => {
    document.querySelector('.nav-btn[data-tab="productos"]').click();
    openNewProduct();
  });
}

function setupLogin() {
  document.getElementById('login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('login-email').value.trim();
    const password = document.getElementById('login-password').value;
    const errorEl = document.getElementById('login-error');
    errorEl.style.display = 'none';

    const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });

    if (error) {
      errorEl.textContent = 'Correo o contraseña incorrectos.';
      errorEl.style.display = 'block';
      return;
    }

    if (data.user.email !== ADMIN_EMAIL) {
      await supabaseClient.auth.signOut();
      errorEl.textContent = 'Esta cuenta no tiene permisos de administrador.';
      errorEl.style.display = 'block';
      return;
    }

    showDashboard(data.user.email);
  });
}

function setupLogout() {
  document.getElementById('logout-btn').addEventListener('click', async () => {
    if (!DEMO_MODE) await supabaseClient.auth.signOut();
    location.reload();
  });
}

function setupNav() {
  document.querySelectorAll('.nav-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.nav-btn').forEach((b) => b.classList.remove('active'));
      document.querySelectorAll('.admin-tab').forEach((t) => t.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById(`tab-${btn.dataset.tab}`).classList.add('active');
      if (btn.dataset.tab === 'productos' && !document.getElementById('product-form-view').hidden) closeProductForm();
      window.scrollTo({ top: 0 });
    });
  });
}

function slugify(text) {
  return text
    .toString()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

function nextDemoId(prefix) {
  demoIdCounter += 1;
  return `${prefix}-${demoIdCounter}`;
}

function showStatus(el, text, isError) {
  if (!isError) {
    el.style.display = 'none';
    showToast(text);
    return;
  }

  el.style.color = isError ? '#e0575a' : '';
  el.textContent = text;
  el.style.display = 'block';
  setTimeout(() => { el.style.display = 'none'; }, 2500);
}

function updateStats() {
  document.getElementById('stat-products').textContent = allProductsLoaded.length;
  document.getElementById('stat-categories').textContent = allCategories.length;
  const offers = allProductsLoaded.filter((p) => hasSalePrice(p)).length;
  document.getElementById('stat-offers').textContent = offers;

  const tip = document.getElementById('panel-tip');
  if (allProductsLoaded.length === 0) {
    tip.textContent = 'Tu tienda está lista para su primer producto. Toca "Subir un producto", agrega fotos, nombre y precio, y listo.';
  } else if (offers === 0) {
    tip.textContent = 'Tip: activa "Producto en oferta" en alguno para que se vea el descuento tachado y llame más la atención.';
  } else {
    tip.textContent = '';
  }
  tip.hidden = tip.textContent === '';
}

/* ---------- CATEGORIES ---------- */

async function loadCategories() {
  let data = [];

  if (DEMO_MODE) {
    data = demoCategories;
  } else {
    const { data: rows, error } = await supabaseClient
      .from('categories')
      .select('*')
      .order('sort_order', { ascending: true });
    if (error) {
      console.error(error);
      return;
    }
    data = rows || [];
  }

  allCategories = data;
  renderCategoriesList(allCategories);
  renderCategoryOptions(allCategories);
  renderHeroHeader();
  updateStats();
}

function renderCategoriesList(categories) {
  const list = document.getElementById('categories-list');
  list.innerHTML = '';

  if (categories.length === 0) {
    list.innerHTML = '<p class="empty-note">Aún no hay categorías.</p>';
    return;
  }

  categories.forEach((cat) => {
    const item = document.createElement('div');
    item.className = 'list-item';
    const thumb = cat.image_url
      ? `<div class="cat-thumb" style="background-image:url('${cat.image_url}')"></div>`
      : `<div class="letter-thumb">${cat.name.charAt(0).toUpperCase()}</div>`;
    item.innerHTML = `
      ${thumb}
      <div class="list-info">
        <strong>${cat.name}</strong>
      </div>
      <div class="list-actions">
        <button class="btn btn-ghost btn-small edit-cat">Editar</button>
        <button class="btn btn-danger del-cat">Eliminar</button>
      </div>
    `;
    item.querySelector('.edit-cat').addEventListener('click', () => editCategory(cat));
    item.querySelector('.del-cat').addEventListener('click', () => deleteCategory(cat));
    list.appendChild(item);
  });
}

function renderCategoryOptions(categories) {
  const select = document.getElementById('product-category');
  const filter = document.getElementById('filter-category');

  select.innerHTML = categories.map((c) => `<option value="${c.id}">${c.name}</option>`).join('');
  filter.innerHTML = '<option value="">Todas las categorías</option>' + categories.map((c) => `<option value="${c.id}">${c.name}</option>`).join('');
}

function setupCategoryForm() {
  document.getElementById('category-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = document.getElementById('category-name').value.trim();
    const statusEl = document.getElementById('category-status');

    const payload = { name, icon: 'tag', slug: slugify(name) };

    if (categoryImageChanged) {
      if (categoryImage) {
        showStatus(statusEl, 'Preparando imagen...', false);
        let blob;
        try {
          blob = await renderCategoryBlob();
        } catch (err) {
          showStatus(statusEl, 'No pudimos preparar la imagen. Vuelve a elegirla.', true);
          return;
        }

        if (DEMO_MODE) {
          payload.image_url = URL.createObjectURL(blob);
          payload.image_original_url = categoryImage.originalBlob ? URL.createObjectURL(categoryImage.originalBlob) : categoryImage.originalUrl;
        } else {
          showStatus(statusEl, 'Subiendo imagen...', false);
          const stamp = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

          if (categoryImage.originalBlob) {
            const originalPath = `categories/originals/${stamp}.jpg`;
            const { error: origErr } = await supabaseClient.storage.from('products').upload(originalPath, categoryImage.originalBlob, { contentType: 'image/jpeg', cacheControl: STORAGE_CACHE });
            if (origErr) {
              showStatus(statusEl, 'No se pudo subir la imagen: ' + friendlyDbError(origErr), true);
              return;
            }
            categoryImage.originalUrl = supabaseClient.storage.from('products').getPublicUrl(originalPath).data.publicUrl;
            categoryImage.originalBlob = null;
          }

          const path = `categories/${stamp}.jpg`;
          const { error: upErr } = await supabaseClient.storage.from('products').upload(path, blob, { contentType: 'image/jpeg', cacheControl: STORAGE_CACHE });
          if (upErr) {
            showStatus(statusEl, 'No se pudo subir la imagen: ' + friendlyDbError(upErr), true);
            return;
          }
          payload.image_url = supabaseClient.storage.from('products').getPublicUrl(path).data.publicUrl;
          payload.image_original_url = categoryImage.originalUrl;
        }
        payload.image_crop = roundCrop(categoryCrop);
      } else {
        payload.image_url = null;
        payload.image_original_url = null;
        payload.image_crop = null;
      }
    }

    if (DEMO_MODE) {
      if (editingCategoryId) {
        const idx = demoCategories.findIndex((c) => c.id === editingCategoryId);
        if (idx !== -1) demoCategories[idx] = { ...demoCategories[idx], ...payload };
      } else {
        demoCategories.push({ id: nextDemoId('demo-cat'), sort_order: demoCategories.length, ...payload });
      }
      showStatus(statusEl, 'Categoría guardada (modo demo, no se guarda en Supabase).', false);
      resetCategoryForm();
      await loadCategories();
      return;
    }

    const saveCategory = (data) => editingCategoryId
      ? supabaseClient.from('categories').update(data).eq('id', editingCategoryId)
      : supabaseClient.from('categories').insert({ ...data, sort_order: allCategories.length });

    let { error } = await saveCategory(payload);
    let missingEditColumns = false;

    if (error && 'image_crop' in payload && /image_original_url|image_crop/i.test(error.message || '')) {
      const { image_original_url, image_crop, ...basic } = payload;
      ({ error } = await saveCategory(basic));
      missingEditColumns = !error;
    }

    if (error) {
      const missingColumn = /image_url|column|schema cache/i.test(error.message || '');
      showStatus(statusEl, missingColumn
        ? 'Falta un paso en Supabase: ejecuta supabase/add_category_images.sql en el SQL Editor y vuelve a guardar.'
        : 'Error al guardar: ' + friendlyDbError(error), true);
      return;
    }

    showStatus(statusEl, missingEditColumns
      ? 'Categoría guardada. Para poder reacomodar la imagen después sin volver a subirla, ejecuta supabase/add_category_images.sql en el SQL Editor de Supabase.'
      : 'Categoría guardada.', missingEditColumns);
    resetCategoryForm();
    await loadCategories();
  });

  document.getElementById('category-cancel').addEventListener('click', resetCategoryForm);

  const input = document.getElementById('category-image-input');
  document.getElementById('category-image-trigger').addEventListener('click', () => input.click());
  document.getElementById('category-image-remove').addEventListener('click', () => {
    categoryLoadToken++;
    categoryImage = null;
    categoryStaticUrl = null;
    categoryImageChanged = true;
    categoryImageError = '';
    renderCategoryPreview();
  });

  input.addEventListener('change', async () => {
    const file = input.files && input.files[0];
    input.value = '';
    if (!file) return;

    const token = ++categoryLoadToken;
    try {
      const url = URL.createObjectURL(file);
      const img = await loadImageElement(url, false);
      const originalBlob = await compressOriginal(img);
      if (token !== categoryLoadToken) return;
      categoryImage = { img, url, originalBlob, originalUrl: null };
      categoryStaticUrl = null;
      categoryCrop = { z: 1, x: 0.5, y: 0.5 };
      categoryImageChanged = true;
      categoryImageError = '';
    } catch (err) {
      categoryImageError = 'No pudimos leer esa imagen. Prueba con otra en JPG o PNG.';
    }
    renderCategoryPreview();
  });

  const zoom = document.getElementById('category-zoom');
  zoom.max = String(CATEGORY_ZOOM_MAX);
  zoom.addEventListener('input', () => setCategoryZoom(parseFloat(zoom.value)));

  document.getElementById('category-zoom-out').addEventListener('click', () => setCategoryZoom(categoryCrop.z - 0.25));
  document.getElementById('category-zoom-in').addEventListener('click', () => setCategoryZoom(categoryCrop.z + 0.25));
  document.getElementById('category-recenter').addEventListener('click', () => {
    if (!categoryImage) return;
    categoryCrop = { z: 1, x: 0.5, y: 0.5 };
    categoryImageChanged = true;
    renderCategoryPreview();
  });

  setupCategoryCropGestures();

  document.getElementById('category-name').addEventListener('input', renderCategoryPreview);
  renderCategoryPreview();
}

function setupCategoryCropGestures() {
  const preview = document.getElementById('category-preview');
  const pointers = new Map();
  let start = null;

  const begin = () => {
    const pts = [...pointers.values()];
    start = {
      crop: { ...categoryCrop },
      x: pts[0].x,
      y: pts[0].y,
      dist: pts.length > 1 ? Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) : 0,
    };
  };

  preview.addEventListener('pointerdown', (e) => {
    if (!categoryImage) return;
    e.preventDefault();
    preview.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    preview.classList.add('dragging');
    begin();
  });

  preview.addEventListener('pointermove', (e) => {
    if (!categoryImage || !pointers.has(e.pointerId) || !start) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const pts = [...pointers.values()];

    if (pts.length > 1 && start.dist > 0) {
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      categoryCrop = { ...categoryCrop, ...zoomedCrop(start.crop, start.crop.z * (dist / start.dist)) };
    } else {
      categoryCrop = { ...categoryCrop, ...pannedCrop(start.crop, pts[0].x - start.x, pts[0].y - start.y) };
    }
    categoryImageChanged = true;
    renderCategoryCrop();
  });

  const end = (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.delete(e.pointerId);
    if (pointers.size === 0) {
      preview.classList.remove('dragging');
      start = null;
      renderCategoryPreview();
    } else {
      begin();
    }
  };
  preview.addEventListener('pointerup', end);
  preview.addEventListener('pointercancel', end);

  preview.addEventListener('wheel', (e) => {
    if (!categoryImage) return;
    e.preventDefault();
    setCategoryZoom(categoryCrop.z * Math.exp(-e.deltaY * 0.0015));
  }, { passive: false });

  preview.addEventListener('keydown', (e) => {
    if (!categoryImage) return;
    const step = 12;
    const moves = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] };
    if (moves[e.key]) {
      e.preventDefault();
      categoryCrop = { ...categoryCrop, ...pannedCrop(categoryCrop, moves[e.key][0], moves[e.key][1]) };
      categoryImageChanged = true;
      renderCategoryPreview();
    } else if (e.key === '+' || e.key === '=') {
      e.preventDefault();
      setCategoryZoom(categoryCrop.z + 0.1);
    } else if (e.key === '-') {
      e.preventDefault();
      setCategoryZoom(categoryCrop.z - 0.1);
    }
  });
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function baseCropSize(img) {
  const iw = img.naturalWidth;
  const ih = img.naturalHeight;
  const ratio = CATEGORY_IMAGE_W / CATEGORY_IMAGE_H;
  let bw = iw;
  let bh = iw / ratio;
  if (bh > ih) {
    bh = ih;
    bw = bh * ratio;
  }
  return { iw, ih, bw, bh };
}

function categoryCropRect(img, crop) {
  const { iw, ih, bw, bh } = baseCropSize(img);
  const sw = bw / crop.z;
  const sh = bh / crop.z;
  return { iw, ih, sw, sh, sx: (iw - sw) * crop.x, sy: (ih - sh) * crop.y };
}

function zoomedCrop(from, z) {
  const nz = clamp(z, 1, CATEGORY_ZOOM_MAX);
  const r = categoryCropRect(categoryImage.img, from);
  const cx = r.sx + r.sw / 2;
  const cy = r.sy + r.sh / 2;
  const n = categoryCropRect(categoryImage.img, { ...from, z: nz });
  const freeX = n.iw - n.sw;
  const freeY = n.ih - n.sh;
  return {
    z: nz,
    x: freeX > 0.5 ? clamp((cx - n.sw / 2) / freeX, 0, 1) : 0.5,
    y: freeY > 0.5 ? clamp((cy - n.sh / 2) / freeY, 0, 1) : 0.5,
  };
}

function pannedCrop(from, dx, dy) {
  const box = document.getElementById('category-preview').getBoundingClientRect();
  const r = categoryCropRect(categoryImage.img, from);
  const scale = box.width / r.sw;
  const freeX = (r.iw - r.sw) * scale;
  const freeY = (r.ih - r.sh) * scale;
  return {
    x: freeX > 0.5 ? clamp(from.x - dx / freeX, 0, 1) : 0.5,
    y: freeY > 0.5 ? clamp(from.y - dy / freeY, 0, 1) : 0.5,
  };
}

function setCategoryZoom(z) {
  if (!categoryImage || !Number.isFinite(z)) return;
  categoryCrop = zoomedCrop(categoryCrop, z);
  categoryImageChanged = true;
  renderCategoryPreview();
}

function roundCrop(crop) {
  const r = (n) => Math.round(n * 10000) / 10000;
  return { z: r(crop.z), x: r(crop.x), y: r(crop.y) };
}

function parseCrop(value) {
  let crop = value;
  if (typeof crop === 'string') {
    try { crop = JSON.parse(crop); } catch (err) { crop = null; }
  }
  if (!crop || typeof crop !== 'object') return { z: 1, x: 0.5, y: 0.5 };
  return {
    z: clamp(Number(crop.z) || 1, 1, CATEGORY_ZOOM_MAX),
    x: clamp(Number.isFinite(Number(crop.x)) ? Number(crop.x) : 0.5, 0, 1),
    y: clamp(Number.isFinite(Number(crop.y)) ? Number(crop.y) : 0.5, 0, 1),
  };
}

function loadImageElement(src, cors) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (cors) img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('load'));
    img.src = src;
  });
}

function canvasToBlob(canvas, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('blob'))), 'image/jpeg', quality);
  });
}

function compressOriginal(img) {
  const scale = Math.min(1, CATEGORY_ORIGINAL_MAX / Math.max(img.naturalWidth, img.naturalHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(img.naturalWidth * scale);
  canvas.height = Math.round(img.naturalHeight * scale);
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvasToBlob(canvas, 0.9);
}

function compressImage(img, maxSide, quality) {
  const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(img.naturalWidth * scale);
  canvas.height = Math.round(img.naturalHeight * scale);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvasToBlob(canvas, quality);
}

async function compressProductFile(file) {
  if (file.type === 'image/png' && file.size <= OPTIMIZE_MIN_BYTES) return null;
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(url, false);
    const blob = await compressImage(img, PRODUCT_IMAGE_MAX, PRODUCT_IMAGE_QUALITY);
    return blob.size < file.size ? blob : null;
  } catch (e) {
    return null;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function renderCategoryBlob() {
  const img = categoryImage.img;
  const r = categoryCropRect(img, categoryCrop);
  const outW = Math.min(CATEGORY_IMAGE_W, Math.round(r.sw));
  const outH = Math.round(outW * CATEGORY_IMAGE_H / CATEGORY_IMAGE_W);
  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, r.sx, r.sy, r.sw, r.sh, 0, 0, outW, outH);
  return canvasToBlob(canvas, 0.86);
}

function renderCategoryCrop() {
  const bg = document.getElementById('category-preview-bg');
  if (categoryImage) {
    const r = categoryCropRect(categoryImage.img, categoryCrop);
    bg.style.backgroundImage = `url('${categoryImage.url}')`;
    bg.style.backgroundSize = `${(r.iw / r.sw) * 100}% auto`;
    bg.style.backgroundPosition = `${categoryCrop.x * 100}% ${categoryCrop.y * 100}%`;
  } else if (categoryStaticUrl) {
    bg.style.backgroundImage = `url('${categoryStaticUrl}')`;
    bg.style.backgroundSize = 'cover';
    bg.style.backgroundPosition = 'center';
  } else {
    bg.style.backgroundImage = 'none';
  }
}

function setCategoryWarning(text) {
  const el = document.getElementById('category-image-warning');
  el.textContent = text;
  el.hidden = !text;
}

function renderCategoryPreview() {
  const preview = document.getElementById('category-preview');
  const name = document.getElementById('category-name').value.trim();
  const hasImage = Boolean(categoryImage || categoryStaticUrl);

  document.getElementById('category-preview-name').textContent = name || 'Tu categoría';
  renderCategoryCrop();

  preview.classList.toggle('editable', Boolean(categoryImage));
  preview.tabIndex = categoryImage ? 0 : -1;
  document.getElementById('category-editor').hidden = !categoryImage;
  document.getElementById('category-zoom').value = String(categoryCrop.z);
  document.getElementById('category-zoom-out').disabled = categoryCrop.z <= 1.001;
  document.getElementById('category-zoom-in').disabled = categoryCrop.z >= CATEGORY_ZOOM_MAX - 0.001;
  document.getElementById('category-image-remove').hidden = !hasImage;
  document.getElementById('category-image-trigger').textContent = hasImage ? 'Cambiar imagen' : 'Elegir imagen';

  let warning = categoryImageError;
  if (!warning && categoryImage && categoryImage.originalBlob) {
    const cropWidth = Math.round(categoryCropRect(categoryImage.img, categoryCrop).sw);
    if (cropWidth < 1000) {
      warning = categoryCrop.z > 1.01
        ? `Con este zoom la imagen queda de ${cropWidth} px de ancho y puede verse algo borrosa. Aleja un poco el zoom o usa una foto más grande (ideal 1500 × 600 px).`
        : `Tu imagen mide ${categoryImage.img.naturalWidth} × ${categoryImage.img.naturalHeight} px. Puede verse algo borrosa; si tienes una más grande (ideal 1500 × 600 px), úsala.`;
    }
  }
  setCategoryWarning(warning);
}

function loadCategoryImageForEditing(cat) {
  const token = ++categoryLoadToken;
  const originalUrl = cat.image_original_url || cat.image_url;
  const crop = cat.image_original_url ? parseCrop(cat.image_crop) : { z: 1, x: 0.5, y: 0.5 };
  const src = /^https?:/i.test(originalUrl) ? `${originalUrl}${originalUrl.includes('?') ? '&' : '?'}edit=1` : originalUrl;

  loadImageElement(src, /^https?:/i.test(src))
    .then((img) => {
      if (token !== categoryLoadToken) return;
      categoryImage = { img, url: src, originalBlob: null, originalUrl };
      categoryStaticUrl = null;
      categoryCrop = crop;
      renderCategoryPreview();
    })
    .catch(() => {
      if (token !== categoryLoadToken) return;
      categoryImageError = 'No pudimos abrir esta imagen para reacomodarla. Si quieres ajustarla, vuelve a elegirla.';
      renderCategoryPreview();
    });
}

function editCategory(cat) {
  editingCategoryId = cat.id;
  document.getElementById('category-id').value = cat.id;
  document.getElementById('category-name').value = cat.name;
  document.getElementById('category-form-title').textContent = 'Editar categoría';
  document.getElementById('category-cancel-row').style.display = 'flex';
  categoryLoadToken++;
  categoryImage = null;
  categoryStaticUrl = cat.image_url || null;
  categoryCrop = { z: 1, x: 0.5, y: 0.5 };
  categoryImageChanged = false;
  categoryImageError = '';
  renderCategoryPreview();
  if (cat.image_url) loadCategoryImageForEditing(cat);
  document.getElementById('category-form').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function resetCategoryForm() {
  editingCategoryId = null;
  document.getElementById('category-form').reset();
  document.getElementById('category-id').value = '';
  document.getElementById('category-form-title').textContent = 'Nueva categoría';
  document.getElementById('category-cancel-row').style.display = 'none';
  categoryLoadToken++;
  categoryImage = null;
  categoryStaticUrl = null;
  categoryCrop = { z: 1, x: 0.5, y: 0.5 };
  categoryImageChanged = false;
  categoryImageError = '';
  renderCategoryPreview();
}

async function deleteCategory(cat) {
  if (!confirm(`¿Eliminar la categoría "${cat.name}"? Los productos quedarán sin categoría.`)) return;

  if (DEMO_MODE) {
    demoCategories = demoCategories.filter((c) => c.id !== cat.id);
    showToast('Categoría eliminada');
    await loadCategories();
    await loadProducts();
    return;
  }

  const { error } = await supabaseClient.from('categories').delete().eq('id', cat.id);
  if (error) {
    alert('Error al eliminar: ' + error.message);
    return;
  }
  showToast('Categoría eliminada');
  await loadCategories();
  await loadProducts();
}

/* ---------- IMÁGENES DEL PRODUCTO ---------- */

function setupImagePicker() {
  document.getElementById('photo-picker-trigger').addEventListener('click', () => {
    document.getElementById('product-image-input').click();
  });

  document.getElementById('product-image-input').addEventListener('change', (e) => {
    pendingImageFiles.push(...Array.from(e.target.files));
    renderImageList();
    e.target.value = '';
  });

  const onSale = document.getElementById('product-on-sale');
  const compare = document.getElementById('product-compare-price');

  compare.addEventListener('input', () => {
    if (compare.value) onSale.checked = true;
  });

  onSale.addEventListener('change', () => {
    if (!onSale.checked) compare.value = '';
    else if (!compare.value) compare.focus();
  });
}

function renderImageList() {
  const list = document.getElementById('image-list');
  list.innerHTML = '';

  currentProductImages.forEach((url, idx) => {
    const chip = document.createElement('div');
    chip.className = 'image-chip';
    chip.innerHTML = `<img src="${url}" alt=""><button type="button" aria-label="Quitar imagen">&times;</button>`;
    chip.querySelector('button').addEventListener('click', () => {
      currentProductImages.splice(idx, 1);
      renderImageList();
    });
    list.appendChild(chip);
  });

  pendingImageFiles.forEach((file, idx) => {
    const chip = document.createElement('div');
    chip.className = 'image-chip';
    chip.innerHTML = `<img src="${URL.createObjectURL(file)}" alt=""><button type="button" aria-label="Quitar imagen">&times;</button>`;
    chip.querySelector('button').addEventListener('click', () => {
      pendingImageFiles.splice(idx, 1);
      renderImageList();
    });
    list.appendChild(chip);
  });
}

async function uploadPendingImages(onProgress) {
  if (DEMO_MODE) {
    return pendingImageFiles.map((file) => URL.createObjectURL(file));
  }

  const urls = [];
  for (const [index, file] of pendingImageFiles.entries()) {
    if (onProgress) onProgress(index + 1, pendingImageFiles.length);
    const stamp = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const blob = await compressProductFile(file);
    const path = blob ? `${stamp}.jpg` : `${stamp}-${file.name.replace(/[^\w.-]+/g, '_')}`;
    const { error } = await supabaseClient.storage.from('products').upload(path, blob || file, {
      contentType: blob ? 'image/jpeg' : (file.type || undefined),
      cacheControl: STORAGE_CACHE,
    });
    if (error) throw error;
    const { data } = supabaseClient.storage.from('products').getPublicUrl(path);
    urls.push(data.publicUrl);
  }
  return urls;
}

function friendlyDbError(error) {
  const msg = error && error.message ? error.message : 'Error desconocido';

  if (error && (error.code === '42501' || /permission denied/i.test(msg))) {
    return 'Supabase no te deja guardar: falta ejecutar supabase/fix_permissions.sql en el SQL Editor.';
  }

  if (/column|schema cache/i.test(msg)) {
    return 'Faltan columnas en la base de datos: ejecuta supabase/add_product_details.sql (y add_multiple_images.sql si no lo hiciste) en el SQL Editor de Supabase.';
  }

  return msg;
}

/* ---------- PRODUCTS: LISTA ---------- */

function setupProductToolbar() {
  document.getElementById('filter-category').addEventListener('change', () => loadProducts());

  document.getElementById('product-search').addEventListener('input', () => {
    renderProductsList(applyProductFilters(allProductsLoaded));
  });

  document.querySelectorAll('.filter-pill').forEach((pill) => {
    pill.addEventListener('click', () => {
      document.querySelectorAll('.filter-pill').forEach((p) => p.classList.remove('active'));
      pill.classList.add('active');
      productStatusFilter = pill.dataset.status;
      renderProductsList(applyProductFilters(allProductsLoaded));
    });
  });
}

function hasStockData(p) {
  return p.stock !== null && p.stock !== undefined;
}

function applyProductFilters(products) {
  const term = document.getElementById('product-search').value.trim().toLowerCase();

  return products.filter((p) => {
    if (productStatusFilter === 'destacados' && !p.featured) return false;
    if (productStatusFilter === 'oferta' && !hasSalePrice(p)) return false;
    if (productStatusFilter === 'agotados' && !isSoldOut(p)) return false;
    if (productStatusFilter === 'pocas' && !(hasStockData(p) && p.stock > 0 && p.stock <= 5)) return false;

    if (term) {
      const haystack = `${p.name} ${p.brand || ''} ${categoryNameById(p.category_id)}`.toLowerCase();
      if (!haystack.includes(term)) return false;
    }

    return true;
  });
}

async function loadProducts() {
  const filterId = document.getElementById('filter-category').value;
  let data = [];

  if (DEMO_MODE) {
    data = filterId ? demoProducts.filter((p) => p.category_id === filterId) : demoProducts;
  } else {
    let query = supabaseClient.from('products').select('*').order('sort_order', { ascending: true });
    if (filterId) query = query.eq('category_id', filterId);
    const { data: rows, error } = await query;
    if (error) {
      console.error(error);
      document.getElementById('products-list').innerHTML = `<p class="empty-note">No pude cargar los productos: ${friendlyDbError(error)}</p>`;
      return;
    }
    data = rows || [];
  }

  allProductsLoaded = data.slice().sort((a, b) => a.sort_order - b.sort_order);
  renderProductsList(applyProductFilters(allProductsLoaded));
  updateStats();
}

function categoryNameById(id) {
  const cat = allCategories.find((c) => c.id === id);
  return cat ? cat.name : 'Sin categoría';
}

function renderProductsList(products) {
  const list = document.getElementById('products-list');
  list.innerHTML = '';

  if (products.length === 0) {
    list.innerHTML = allProductsLoaded.length === 0
      ? '<p class="empty-note">Aquí aparecerán tus productos. Toca "Nuevo producto" para subir el primero.</p>'
      : '<p class="empty-note">No hay productos que coincidan con tu búsqueda.</p>';
    return;
  }

  products.forEach((p) => {
    const fullIndex = allProductsLoaded.findIndex((x) => x.id === p.id);
    const sale = hasSalePrice(p);
    const cover = getProductImages(p)[0] || '';
    const stockText = hasStockData(p) ? `Existencias: ${p.stock}` : 'Existencias: sin dato';
    const lowStock = hasStockData(p) && p.stock > 0 && p.stock <= 5;

    const card = document.createElement('div');
    card.className = 'product-admin-card';
    card.innerHTML = `
      <div class="product-admin-img" style="background-image:url('${cover}')">
        <div class="overlay-badges">
          <span class="badge ${p.in_stock ? 'badge-visible' : 'badge-hidden'}">${p.in_stock ? 'Visible' : 'Oculto'}</span>
          ${isSoldOut(p) ? '<span class="badge badge-soldout">Agotado</span>' : ''}
          ${sale ? '<span class="badge badge-gold">Oferta</span>' : ''}
        </div>
      </div>
      <div class="product-admin-body">
        <strong>${p.name}</strong>
        <span class="product-admin-price">${sale ? `<s>${formatMoney(p.compare_at_price)}</s>` : ''}${formatMoney(p.price)}</span>
        <span class="product-admin-cat">${[p.brand, categoryNameById(p.category_id)].filter(Boolean).join(' · ')}</span>
        <span class="product-admin-stock${lowStock ? ' low' : ''}">${stockText}</span>
        <div class="product-admin-actions">
          <button class="reorder-btn move-up" type="button" ${fullIndex === 0 ? 'disabled' : ''} aria-label="Subir">▲</button>
          <button class="reorder-btn move-down" type="button" ${fullIndex === allProductsLoaded.length - 1 ? 'disabled' : ''} aria-label="Bajar">▼</button>
          <button class="icon-action edit-prod" type="button" aria-label="Editar">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>
          </button>
          <button class="icon-action danger del-prod" type="button" aria-label="Eliminar">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/></svg>
          </button>
        </div>
      </div>
    `;
    card.querySelector('.product-admin-img').addEventListener('click', () => editProduct(p));
    card.querySelector('.edit-prod').addEventListener('click', () => editProduct(p));
    card.querySelector('.del-prod').addEventListener('click', () => deleteProduct(p));
    card.querySelector('.move-up').addEventListener('click', () => moveProduct(fullIndex, -1));
    card.querySelector('.move-down').addEventListener('click', () => moveProduct(fullIndex, 1));
    list.appendChild(card);
  });
}

async function moveProduct(index, direction) {
  const targetIndex = index + direction;
  if (index < 0 || targetIndex < 0 || targetIndex >= allProductsLoaded.length) return;

  const a = allProductsLoaded[index];
  const b = allProductsLoaded[targetIndex];
  const aOrder = a.sort_order;
  const bOrder = b.sort_order;

  if (DEMO_MODE) {
    const da = demoProducts.find((p) => p.id === a.id);
    const db = demoProducts.find((p) => p.id === b.id);
    da.sort_order = bOrder;
    db.sort_order = aOrder;
  } else {
    await supabaseClient.from('products').update({ sort_order: bOrder }).eq('id', a.id);
    await supabaseClient.from('products').update({ sort_order: aOrder }).eq('id', b.id);
  }

  await loadProducts();
}

/* ---------- PRODUCTS: VISTAS (lista / formulario) ---------- */

function setupProductViews() {
  document.getElementById('new-product-btn').addEventListener('click', openNewProduct);
  document.getElementById('product-back').addEventListener('click', closeProductForm);
  document.getElementById('product-cancel').addEventListener('click', closeProductForm);
}

function showProductForm() {
  document.getElementById('products-view').hidden = true;
  document.getElementById('product-form-view').hidden = false;
  window.scrollTo({ top: 0 });
}

function closeProductForm() {
  resetProductForm();
  document.getElementById('product-form-view').hidden = true;
  document.getElementById('products-view').hidden = false;
  window.scrollTo({ top: 0 });
}

function openNewProduct() {
  resetProductForm();
  showProductForm();
}

/* ---------- PRODUCTS: FORMULARIO ---------- */

function setupProductForm() {
  document.getElementById('product-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const statusEl = document.getElementById('product-status');
    const submitBtn = document.getElementById('product-submit');

    const name = document.getElementById('product-name').value.trim();
    const description = document.getElementById('product-description').value.trim();
    const price = Number(document.getElementById('product-price').value) || 0;
    const onSale = document.getElementById('product-on-sale').checked;
    const compareRaw = document.getElementById('product-compare-price').value;
    const compare_at_price = (onSale && compareRaw) ? Number(compareRaw) : null;
    const category_id = document.getElementById('product-category').value || null;
    const featured = document.getElementById('product-featured').checked;
    const in_stock = document.getElementById('product-instock').checked;
    const brand = document.getElementById('product-brand').value.trim();
    const supplier = document.getElementById('product-supplier').value.trim() || null;
    const stock = Math.max(0, Math.floor(Number(document.getElementById('product-stock').value) || 0));
    const sizes = document.getElementById('product-sizes').value
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    submitBtn.disabled = true;
    statusEl.style.color = '';
    statusEl.textContent = 'Guardando...';
    statusEl.style.display = 'block';

    let uploadedUrls = [];
    try {
      uploadedUrls = await uploadPendingImages((current, total) => {
        statusEl.textContent = `Subiendo foto ${current} de ${total}...`;
      });
    } catch (err) {
      submitBtn.disabled = false;
      showStatus(statusEl, 'Error al subir imágenes: ' + err.message, true);
      return;
    }

    const images = [...currentProductImages, ...uploadedUrls];
    const payload = {
      name, description, price, compare_at_price, category_id, featured, in_stock,
      images, brand, supplier, stock, sizes,
    };

    if (DEMO_MODE) {
      if (editingProductId) {
        const idx = demoProducts.findIndex((p) => p.id === editingProductId);
        if (idx !== -1) demoProducts[idx] = { ...demoProducts[idx], ...payload };
      } else {
        demoProducts.push({ id: nextDemoId('demo-prod'), sort_order: demoProducts.length, ...payload });
      }

      submitBtn.disabled = false;
      showToast('Producto guardado (modo demo, no se guarda en Supabase).');
      closeProductForm();
      await loadProducts();
      return;
    }

    let error;
    if (editingProductId) {
      ({ error } = await supabaseClient.from('products').update(payload).eq('id', editingProductId));
    } else {
      ({ error } = await supabaseClient.from('products').insert({ ...payload, sort_order: allProductsLoaded.length }));
    }

    submitBtn.disabled = false;

    if (error) {
      showStatus(statusEl, friendlyDbError(error), true);
      return;
    }

    showToast('Producto guardado. Ya está en tu tienda.');
    closeProductForm();
    await loadProducts();
  });
}

function editProduct(product) {
  document.querySelector('.nav-btn[data-tab="productos"]').click();
  resetProductForm();
  editingProductId = product.id;

  document.getElementById('product-id').value = product.id;
  document.getElementById('product-name').value = product.name;
  document.getElementById('product-description').value = product.description || '';
  document.getElementById('product-price').value = product.price;
  document.getElementById('product-category').value = product.category_id || '';
  document.getElementById('product-featured').checked = !!product.featured;
  document.getElementById('product-instock').checked = !!product.in_stock;
  document.getElementById('product-brand').value = product.brand || '';
  document.getElementById('product-supplier').value = product.supplier || '';
  document.getElementById('product-stock').value = hasStockData(product) ? product.stock : '';
  document.getElementById('product-sizes').value = Array.isArray(product.sizes) ? product.sizes.join(', ') : '';

  const onSale = hasSalePrice(product);
  document.getElementById('product-on-sale').checked = onSale;
  document.getElementById('product-compare-price').value = onSale ? product.compare_at_price : '';

  currentProductImages = getProductImages(product).slice();
  renderImageList();

  document.getElementById('product-form-title').textContent = 'Editar producto';
  document.getElementById('product-submit').textContent = 'Guardar cambios';

  showProductForm();
}

function resetProductForm() {
  editingProductId = null;
  document.getElementById('product-form').reset();
  document.getElementById('product-id').value = '';
  document.getElementById('product-instock').checked = true;
  document.getElementById('product-status').style.display = 'none';
  currentProductImages = [];
  pendingImageFiles = [];
  renderImageList();
  document.getElementById('product-form-title').textContent = 'Nuevo producto';
  document.getElementById('product-submit').textContent = 'Crear producto';
  document.getElementById('product-submit').disabled = false;
}

async function deleteProduct(product) {
  if (!confirm(`¿Eliminar "${product.name}"?`)) return;

  if (DEMO_MODE) {
    demoProducts = demoProducts.filter((p) => p.id !== product.id);
    showToast('Producto eliminado');
    await loadProducts();
    return;
  }

  const { error } = await supabaseClient.from('products').delete().eq('id', product.id);
  if (error) {
    alert('Error al eliminar: ' + friendlyDbError(error));
    return;
  }
  showToast('Producto eliminado');
  await loadProducts();
}

document.addEventListener('change', (e) => {
  const box = e.target;
  if (!(box instanceof HTMLInputElement) || box.type !== 'checkbox' || !box.checked) return;

  const row = box.closest('.checkbox-row');
  box.classList.remove('glow');
  if (row) row.classList.remove('lit');
  void box.offsetWidth;
  box.classList.add('glow');
  if (row) row.classList.add('lit');

  box.addEventListener('animationend', () => {
    box.classList.remove('glow');
    if (row) row.classList.remove('lit');
  }, { once: true });
});

/* ---------- PORTADA ---------- */

const HERO_DEFAULTS = { image_url: 'assets/hero-tapachula.jpg', x: 50, y: 38, zoom: 1, shade: 1 };
const HERO_DEVICES = {
  desktop: { w: 1440, h: 900, header: 68 },
  mobile: { w: 390, h: 780, header: 62 },
};
const HERO_ZOOM_MAX = 2.5;

let heroConfig = { ...HERO_DEFAULTS };
let heroImg = null;
let heroDisplayUrl = HERO_DEFAULTS.image_url;
let heroPendingBlob = null;
let heroDevice = 'desktop';
let heroChanged = false;
let heroScale = 1;
let heroNoImage = false;
let heroWarningText = '';
const heroSlots = { desktop: null, mobile: null };
const heroLoadTokens = { desktop: 0, mobile: 0 };
const HERO_DEVICE_NAMES = { desktop: 'Computadora', mobile: 'Celular' };

function emptyHeroSlot(noImage) {
  return { config: { ...HERO_DEFAULTS }, img: null, displayUrl: HERO_DEFAULTS.image_url, pendingBlob: null, noImage: Boolean(noImage), warning: '' };
}

function stashHeroSlot() {
  heroSlots[heroDevice] = { config: heroConfig, img: heroImg, displayUrl: heroDisplayUrl, pendingBlob: heroPendingBlob, noImage: heroNoImage, warning: heroWarningText };
}

function restoreHeroSlot(device) {
  const slot = heroSlots[device] || emptyHeroSlot(false);
  heroConfig = slot.config;
  heroImg = slot.img;
  heroDisplayUrl = slot.displayUrl;
  heroPendingBlob = slot.pendingBlob;
  heroNoImage = slot.noImage;
  setHeroWarning(slot.warning);
}

function normalizeHeroSettings(value) {
  if (value && typeof value === 'object' && (value.desktop || value.mobile)) {
    return { desktop: normalizeHeroConfig(value.desktop), mobile: normalizeHeroConfig(value.mobile || value.desktop) };
  }
  const one = normalizeHeroConfig(value);
  return { desktop: one, mobile: { ...one } };
}

function normalizeHeroConfig(value) {
  if (value && typeof value === 'object' && value.none) return { ...HERO_DEFAULTS, none: true };
  if (!value || typeof value !== 'object' || !value.image_url) return { ...HERO_DEFAULTS };
  const num = (v, d, min, max) => (Number.isFinite(Number(v)) ? clamp(Number(v), min, max) : d);
  return {
    image_url: String(value.image_url),
    x: num(value.x, 50, 0, 100),
    y: num(value.y, 50, 0, 100),
    zoom: num(value.zoom, 1, 1, 3),
    shade: num(value.shade, 1, 0, 2.5),
  };
}

function setHeroImage(url, config, pendingBlob, device = heroDevice) {
  const token = ++heroLoadTokens[device];
  return loadImageElement(url, false).then((img) => {
    if (token !== heroLoadTokens[device]) return false;
    if (device === heroDevice) {
      heroImg = img;
      heroDisplayUrl = url;
      heroPendingBlob = pendingBlob || null;
      heroConfig = config;
      heroNoImage = false;
      renderHeroPreview();
    } else {
      const prev = heroSlots[device] || emptyHeroSlot(false);
      heroSlots[device] = { ...prev, config, img, displayUrl: url, pendingBlob: pendingBlob || null, noImage: false };
    }
    return true;
  });
}

async function loadHeroSettings() {
  let settings = normalizeHeroSettings(null);

  if (DEMO_MODE) {
    try { settings = normalizeHeroSettings(JSON.parse(localStorage.getItem('caps_tap_hero_demo'))); } catch (e) { settings = normalizeHeroSettings(null); }
  } else {
    const { data, error } = await withTimeout(supabaseClient.from('site_settings').select('value').eq('key', 'hero').limit(1));
    if (!error) {
      const row = Array.isArray(data) ? data[0] : data;
      settings = normalizeHeroSettings(row && row.value);
    }
  }

  heroChanged = false;
  ['desktop', 'mobile'].forEach((device) => {
    heroLoadTokens[device]++;
    heroSlots[device] = emptyHeroSlot(settings[device].none);
  });
  restoreHeroSlot(heroDevice);
  renderHeroPreview();

  ['desktop', 'mobile'].forEach((device) => {
    const config = settings[device];
    if (config.none) return;
    setHeroImage(config.image_url, config, null, device).catch(() => {
      setHeroImage(HERO_DEFAULTS.image_url, { ...HERO_DEFAULTS }, null, device).catch(() => {});
      const text = 'No pudimos abrir la foto guardada. Elige otra y vuelve a guardar.';
      if (device === heroDevice) setHeroWarning(text);
      else if (heroSlots[device]) heroSlots[device].warning = text;
    });
  });
}

function setHeroWarning(text) {
  heroWarningText = text || '';
  const el = document.getElementById('hero-warning');
  el.textContent = text;
  el.hidden = !text;
}

function heroIcon(path) {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`;
}

function renderHeroHeader() {
  const header = document.getElementById('hp-header');
  const device = HERO_DEVICES[heroDevice];
  const icons = `<span class="hp-icons">${heroIcon('<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>')}${heroIcon('<circle cx="12" cy="8" r="3.5"/><path d="M4.5 20c1.5-4 4.5-6 7.5-6s6 2 7.5 6"/>')}${heroIcon('<path d="M6 7.5h12l1 13H5z"/><path d="M9 7.5V6a3 3 0 0 1 6 0v1.5"/>')}</span>`;
  header.style.height = `${device.header}px`;
  header.classList.toggle('mobile', heroDevice === 'mobile');

  if (heroDevice === 'mobile') {
    header.innerHTML = `<span class="hp-menu">${heroIcon('<path d="M4 7h16M4 12h16M4 17h16"/>')}</span><span class="hp-brand">CAPS TAP</span>${icons}`;
  } else {
    const names = ['Inicio', 'Tienda'].concat(allCategories.map((c) => c.name)).concat('Cómo comprar');
    const links = document.createElement('span');
    links.className = 'hp-links';
    names.forEach((n) => {
      const span = document.createElement('span');
      span.textContent = n;
      links.appendChild(span);
    });
    header.innerHTML = '<span class="hp-brand">CAPS TAP</span>';
    header.appendChild(links);
    header.insertAdjacentHTML('beforeend', icons);
  }
}

function heroLayout() {
  const device = HERO_DEVICES[heroDevice];
  const heroH = device.h - device.header;
  const bgW = device.w * 1.04;
  const bgH = heroH * 1.04;
  if (!heroImg) return { bgW, bgH, dispW: bgW, dispH: bgH };
  const scale = Math.max(bgW / heroImg.naturalWidth, bgH / heroImg.naturalHeight) * heroConfig.zoom;
  return { bgW, bgH, dispW: heroImg.naturalWidth * scale, dispH: heroImg.naturalHeight * scale };
}

function renderHeroPreview() {
  const frame = document.getElementById('hero-preview-frame');
  const stage = document.getElementById('hp-stage');
  const hero = document.getElementById('hp-hero');
  const bg = document.getElementById('hp-bg');
  if (!frame || !stage) return;

  const device = HERO_DEVICES[heroDevice];
  frame.classList.toggle('mobile', heroDevice === 'mobile');
  stage.style.width = `${device.w}px`;
  stage.style.height = `${device.h}px`;
  hero.style.height = `${device.h - device.header}px`;
  hero.classList.toggle('mobile', heroDevice === 'mobile');
  hero.style.setProperty('--hero-shade', String(heroConfig.shade));

  const width = frame.clientWidth;
  heroScale = width > 0 ? width / device.w : 1;
  stage.style.transform = `scale(${heroScale})`;
  frame.style.height = `${Math.round(device.h * heroScale)}px`;

  const empty = heroNoImage || !heroImg;
  hero.classList.toggle('no-image', heroNoImage);
  frame.classList.toggle('no-image', empty);
  document.getElementById('hero-controls').hidden = empty;
  document.getElementById('hero-recenter').hidden = empty;
  document.getElementById('hero-image-trigger').textContent = heroNoImage ? 'Elegir foto' : 'Cambiar foto';
  const noneBtn = document.getElementById('hero-none');
  noneBtn.hidden = heroNoImage && !heroImg;
  noneBtn.textContent = heroNoImage ? 'Volver a poner la foto' : 'Sin imagen';

  const layout = heroLayout();
  bg.style.backgroundImage = heroImg && !heroNoImage ? `url("${heroDisplayUrl}")` : 'none';
  bg.style.backgroundSize = `${Math.ceil(layout.dispW)}px ${Math.ceil(layout.dispH)}px`;
  bg.style.backgroundPosition = `${heroConfig.x}% ${heroConfig.y}%`;

  document.getElementById('hero-zoom').value = String(heroConfig.zoom);
  document.getElementById('hero-shade').value = String(heroConfig.shade);
  document.getElementById('hero-zoom-out').disabled = heroConfig.zoom <= 1.001;
  document.getElementById('hero-zoom-in').disabled = heroConfig.zoom >= HERO_ZOOM_MAX - 0.001;
  const other = heroDevice === 'desktop' ? 'mobile' : 'desktop';
  document.getElementById('hero-copy').textContent = `Copiar la de ${HERO_DEVICE_NAMES[other]}`;
  document.getElementById('hero-device-note').innerHTML = `Estás editando la portada para <strong>${HERO_DEVICE_NAMES[heroDevice]}</strong>. La de ${HERO_DEVICE_NAMES[other]} es independiente.`;
  document.getElementById('hero-size-hint').innerHTML = heroDevice === 'desktop'
    ? 'Recomendado para computadora: foto <strong>horizontal de 1920 × 1080 px</strong> o más grande. Deja lo importante cerca del centro. Si prefieres una portada limpia, usa "Sin imagen".'
    : 'Recomendado para celular: foto <strong>vertical de 1080 × 1920 px</strong> o más grande. Deja lo importante cerca del centro. Si prefieres una portada limpia, usa "Sin imagen".';
  const usingOriginal = heroConfig.image_url === HERO_DEFAULTS.image_url && !heroPendingBlob;
  document.getElementById('hero-reset').hidden = heroNoImage ? (Boolean(heroImg) && usingOriginal) : usingOriginal;
}

function panHero(from, dx, dy) {
  const layout = heroLayout();
  const freeX = layout.dispW - layout.bgW;
  const freeY = layout.dispH - layout.bgH;
  const ux = dx / heroScale;
  const uy = dy / heroScale;
  return {
    x: freeX > 1 ? clamp(from.x - (ux / freeX) * 100, 0, 100) : from.x,
    y: freeY > 1 ? clamp(from.y - (uy / freeY) * 100, 0, 100) : from.y,
  };
}

function setHeroZoom(z) {
  if (!Number.isFinite(z)) return;
  heroConfig = { ...heroConfig, zoom: clamp(z, 1, HERO_ZOOM_MAX) };
  heroChanged = true;
  renderHeroPreview();
}

function setupHeroEditor() {
  const frame = document.getElementById('hero-preview-frame');
  if (!frame) return;

  renderHeroHeader();

  document.querySelectorAll('.hero-device').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.dataset.device === heroDevice) return;
      stashHeroSlot();
      heroDevice = btn.dataset.device;
      restoreHeroSlot(heroDevice);
      document.querySelectorAll('.hero-device').forEach((b) => {
        const active = b === btn;
        b.classList.toggle('active', active);
        b.setAttribute('aria-selected', active ? 'true' : 'false');
      });
      renderHeroHeader();
      renderHeroPreview();
      setTimeout(renderHeroPreview, 380);
    });
  });

  if (window.ResizeObserver) {
    new ResizeObserver(() => renderHeroPreview()).observe(frame);
  } else {
    window.addEventListener('resize', renderHeroPreview);
  }

  const pointers = new Map();
  let start = null;
  const begin = () => {
    const pts = [...pointers.values()];
    start = {
      cfg: { ...heroConfig },
      x: pts[0].x,
      y: pts[0].y,
      dist: pts.length > 1 ? Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) : 0,
    };
  };

  frame.addEventListener('pointerdown', (e) => {
    if (!heroImg || heroNoImage) return;
    e.preventDefault();
    frame.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    frame.classList.add('dragging');
    begin();
  });

  frame.addEventListener('pointermove', (e) => {
    if (!pointers.has(e.pointerId) || !start) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const pts = [...pointers.values()];
    if (pts.length > 1 && start.dist > 0) {
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      heroConfig = { ...heroConfig, zoom: clamp(start.cfg.zoom * (dist / start.dist), 1, HERO_ZOOM_MAX) };
    } else {
      heroConfig = { ...heroConfig, ...panHero(start.cfg, pts[0].x - start.x, pts[0].y - start.y) };
    }
    heroChanged = true;
    renderHeroPreview();
  });

  const end = (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.delete(e.pointerId);
    if (pointers.size === 0) {
      frame.classList.remove('dragging');
      start = null;
    } else {
      begin();
    }
  };
  frame.addEventListener('pointerup', end);
  frame.addEventListener('pointercancel', end);

  frame.addEventListener('wheel', (e) => {
    if (!heroImg || heroNoImage) return;
    e.preventDefault();
    setHeroZoom(heroConfig.zoom * Math.exp(-e.deltaY * 0.0015));
  }, { passive: false });

  frame.addEventListener('keydown', (e) => {
    if (!heroImg || heroNoImage) return;
    const step = 20;
    const moves = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] };
    if (moves[e.key]) {
      e.preventDefault();
      heroConfig = { ...heroConfig, ...panHero(heroConfig, moves[e.key][0] * heroScale, moves[e.key][1] * heroScale) };
      heroChanged = true;
      renderHeroPreview();
    } else if (e.key === '+' || e.key === '=') {
      e.preventDefault();
      setHeroZoom(heroConfig.zoom + 0.1);
    } else if (e.key === '-') {
      e.preventDefault();
      setHeroZoom(heroConfig.zoom - 0.1);
    }
  });

  document.getElementById('hero-zoom').addEventListener('input', (e) => setHeroZoom(parseFloat(e.target.value)));
  document.getElementById('hero-zoom-out').addEventListener('click', () => setHeroZoom(heroConfig.zoom - 0.25));
  document.getElementById('hero-zoom-in').addEventListener('click', () => setHeroZoom(heroConfig.zoom + 0.25));

  document.getElementById('hero-shade').addEventListener('input', (e) => {
    heroConfig = { ...heroConfig, shade: clamp(parseFloat(e.target.value) || 0, 0, 2.5) };
    heroChanged = true;
    renderHeroPreview();
  });

  document.getElementById('hero-recenter').addEventListener('click', () => {
    heroConfig = { ...heroConfig, x: 50, y: 50, zoom: 1 };
    heroChanged = true;
    renderHeroPreview();
  });

  document.getElementById('hero-none').addEventListener('click', () => {
    heroNoImage = !heroNoImage;
    heroChanged = true;
    setHeroWarning('');
    renderHeroPreview();
  });

  document.getElementById('hero-copy').addEventListener('click', () => {
    const other = heroDevice === 'desktop' ? 'mobile' : 'desktop';
    const slot = heroSlots[other];
    if (!slot) return;
    heroLoadTokens[heroDevice]++;
    heroConfig = { ...slot.config };
    heroImg = slot.img;
    heroDisplayUrl = slot.displayUrl;
    heroPendingBlob = slot.pendingBlob;
    heroNoImage = slot.noImage;
    heroChanged = true;
    setHeroWarning('');
    renderHeroPreview();
  });

  document.getElementById('hero-reset').addEventListener('click', () => {
    setHeroWarning('');
    setHeroImage(HERO_DEFAULTS.image_url, { ...HERO_DEFAULTS }, null)
      .then(() => { heroChanged = true; })
      .catch(() => setHeroWarning('No pudimos cargar la foto original.'));
  });

  const input = document.getElementById('hero-image-input');
  document.getElementById('hero-image-trigger').addEventListener('click', () => input.click());
  input.addEventListener('change', async () => {
    const file = input.files && input.files[0];
    input.value = '';
    if (!file) return;

    try {
      const url = URL.createObjectURL(file);
      const img = await loadImageElement(url, false);
      const blob = await compressImage(img, HERO_IMAGE_MAX, PRODUCT_IMAGE_QUALITY);
      const ok = await setHeroImage(url, { ...heroConfig, image_url: url, x: 50, y: 50, zoom: 1 }, blob);
      if (!ok) return;
      heroChanged = true;

      const w = img.naturalWidth;
      const h = img.naturalHeight;
      if (heroDevice === 'desktop' && h > w) {
        setHeroWarning(`Tu foto es vertical (${w} × ${h} px). En computadora se recorta mucho; si tienes una horizontal, se verá mejor.`);
      } else if (heroDevice === 'desktop' && w < 1280) {
        setHeroWarning(`Tu foto mide ${w} × ${h} px. En computadora puede verse un poco borrosa; lo ideal es 1920 × 1080 px o más.`);
      } else if (heroDevice === 'mobile' && w > h * 1.2) {
        setHeroWarning(`Tu foto es horizontal (${w} × ${h} px). En celular solo se ve la parte central; una vertical se verá mejor.`);
      } else if (heroDevice === 'mobile' && h < 1100) {
        setHeroWarning(`Tu foto mide ${w} × ${h} px. En celular puede verse un poco borrosa; lo ideal es 1080 × 1920 px o más.`);
      } else {
        setHeroWarning('');
      }
    } catch (err) {
      setHeroWarning('No pudimos leer esa imagen. Prueba con otra en JPG o PNG.');
    }
  });

  document.getElementById('hero-save').addEventListener('click', saveHeroSettings);
}

async function saveHeroSettings() {
  const statusEl = document.getElementById('hero-status');
  const btn = document.getElementById('hero-save');
  const round = (n) => Math.round(n * 100) / 100;

  btn.disabled = true;
  try {
    stashHeroSlot();
    const uploaded = new Map();
    const value = {};

    for (const device of ['desktop', 'mobile']) {
      const slot = heroSlots[device] || emptyHeroSlot(false);
      if (slot.noImage) {
        value[device] = { none: true };
        continue;
      }

      let imageUrl = slot.config.image_url;
      if (slot.pendingBlob) {
        if (uploaded.has(slot.pendingBlob)) {
          imageUrl = uploaded.get(slot.pendingBlob);
        } else if (DEMO_MODE) {
          imageUrl = slot.displayUrl;
        } else {
          showStatus(statusEl, 'Subiendo foto...', false);
          const path = `hero/${device}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
          const { error: upErr } = await supabaseClient.storage.from('products').upload(path, slot.pendingBlob, { contentType: 'image/jpeg', cacheControl: STORAGE_CACHE });
          if (upErr) {
            showStatus(statusEl, 'No se pudo subir la foto: ' + friendlyDbError(upErr), true);
            return;
          }
          imageUrl = supabaseClient.storage.from('products').getPublicUrl(path).data.publicUrl;
        }
        uploaded.set(slot.pendingBlob, imageUrl);
      }

      value[device] = {
        image_url: imageUrl,
        x: round(slot.config.x),
        y: round(slot.config.y),
        zoom: round(slot.config.zoom),
        shade: round(slot.config.shade),
      };
    }

    if (DEMO_MODE) {
      try { localStorage.setItem('caps_tap_hero_demo', JSON.stringify(value)); } catch (e) {}
    } else {
      const { error } = await supabaseClient
        .from('site_settings')
        .upsert({ key: 'hero', value, updated_at: new Date().toISOString() }, { onConflict: 'key' });
      if (error) {
        const missing = /site_settings|relation|schema cache|does not exist/i.test(error.message || '');
        showStatus(statusEl, missing
          ? 'Falta un paso en Supabase: ejecuta supabase/add_site_settings.sql en el SQL Editor y vuelve a guardar.'
          : 'Error al guardar: ' + friendlyDbError(error), true);
        return;
      }
    }

    ['desktop', 'mobile'].forEach((device) => {
      const slot = heroSlots[device];
      if (slot && !slot.noImage && value[device].image_url) {
        slot.config = { ...slot.config, image_url: value[device].image_url };
        slot.pendingBlob = null;
      }
    });
    restoreHeroSlot(heroDevice);
    heroChanged = false;
    renderHeroPreview();
    showStatus(statusEl, DEMO_MODE ? 'Portada guardada (modo demo, no se guarda en Supabase).' : 'Portada guardada para computadora y celular.', false);
  } finally {
    btn.disabled = false;
  }
}

/* ---------- REFERENCIAS ---------- */

const REFERENCE_MAX_SIDE = 1800;
let adminReferences = [];
let demoReferences = [];
let referencesBusy = false;
let storyIndex = -1;
let storyPrevOverflow = '';
let storyReturnFocus = null;

function setRefsStatus(text, isError) {
  const el = document.getElementById('refs-status');
  el.textContent = text || '';
  el.classList.toggle('error', !!isError);
  el.hidden = !text;
}

function referencesTableMissing(error) {
  return /testimonials|relation|schema cache|does not exist/i.test((error && error.message) || '');
}

function referencesErrorText(error) {
  if (referencesTableMissing(error)) return 'Falta activar las referencias: ejecuta supabase/add_references.sql en el SQL Editor de Supabase.';
  return friendlyDbError(error);
}

async function loadReferencesAdmin() {
  const currentId = storyIndex >= 0 && adminReferences[storyIndex] ? adminReferences[storyIndex].id : null;

  if (DEMO_MODE) {
    adminReferences = demoReferences.slice().sort((a, b) => a.sort_order - b.sort_order);
  } else {
    const { data, error } = await supabaseClient
      .from('testimonials')
      .select('*')
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: false });

    if (error) {
      adminReferences = [];
      renderReferencesAdmin();
      setRefsStatus(referencesErrorText(error), true);
      return;
    }
    adminReferences = data || [];
  }

  renderReferencesAdmin();
  if (isStoryOpen()) {
    const found = adminReferences.findIndex((r) => r.id === currentId);
    if (found >= 0) showStory(found);
    else if (adminReferences.length) showStory(Math.min(storyIndex, adminReferences.length - 1));
    else closeStory();
  }
}

const STORY_PLUS_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>';

function renderReferencesAdmin() {
  const row = document.getElementById('refs-stories');
  const total = adminReferences.length;
  document.getElementById('refs-count').textContent = total === 1 ? '1 publicada' : `${total} publicadas`;
  document.getElementById('refs-empty').hidden = total > 0;

  row.innerHTML = '';

  const add = document.createElement('button');
  add.type = 'button';
  add.className = 'story-bubble story-add';
  add.id = 'refs-add';
  add.disabled = referencesBusy;
  add.setAttribute('aria-label', 'Subir nuevas referencias');
  add.innerHTML = `<span class="story-ring">${STORY_PLUS_ICON}<span class="story-add-progress" id="refs-add-progress"></span></span><span class="story-label" id="refs-add-label">${referencesBusy ? 'Subiendo...' : 'Nueva'}</span>`;
  add.addEventListener('click', () => {
    if (!referencesBusy) document.getElementById('refs-input').click();
  });
  row.appendChild(add);

  adminReferences.forEach((ref, index) => {
    const bubble = document.createElement('button');
    bubble.type = 'button';
    bubble.className = 'story-bubble' + (ref.caption ? ' has-caption' : '');
    bubble.setAttribute('aria-label', `Abrir referencia ${index + 1}${ref.caption ? `: ${ref.caption}` : ''}`);
    bubble.innerHTML = `<span class="story-ring"><img alt="" loading="lazy"><span class="story-num">${index + 1}</span></span><span class="story-label"></span>`;
    bubble.querySelector('img').src = ref.image_url;
    bubble.querySelector('.story-label').textContent = ref.caption || `Referencia ${index + 1}`;
    bubble.addEventListener('click', () => openStory(index));
    row.appendChild(bubble);
  });
}

function setUploadProgress(text) {
  const label = document.getElementById('refs-add-label');
  const progress = document.getElementById('refs-add-progress');
  const add = document.getElementById('refs-add');
  if (add) add.disabled = referencesBusy;
  if (label) label.textContent = referencesBusy ? 'Subiendo...' : 'Nueva';
  if (progress) progress.textContent = text || '';
}

function setupReferencesAdmin() {
  const panel = document.getElementById('refs-panel');
  const input = document.getElementById('refs-input');

  input.addEventListener('change', () => {
    const files = Array.from(input.files || []);
    input.value = '';
    if (files.length) uploadReferences(files);
  });

  ['dragenter', 'dragover'].forEach((type) => {
    panel.addEventListener(type, (e) => {
      if (!e.dataTransfer || !Array.from(e.dataTransfer.types || []).includes('Files')) return;
      e.preventDefault();
      panel.classList.add('dragover');
    });
  });

  panel.addEventListener('dragleave', (e) => {
    if (!panel.contains(e.relatedTarget)) panel.classList.remove('dragover');
  });

  panel.addEventListener('drop', (e) => {
    e.preventDefault();
    panel.classList.remove('dragover');
    const files = Array.from((e.dataTransfer && e.dataTransfer.files) || []).filter((f) => f.type.startsWith('image/'));
    if (files.length && !referencesBusy) uploadReferences(files);
  });

  setupStoryViewer();
}

async function compressReference(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(url);
    const scale = Math.min(1, REFERENCE_MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return await canvasToBlob(canvas, 0.85);
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function uploadReferences(files) {
  referencesBusy = true;
  setRefsStatus('');

  const firstOrder = adminReferences.length
    ? Math.min(...adminReferences.map((r) => Number(r.sort_order) || 0)) - files.length
    : 1;
  let done = 0;
  let unreadable = 0;
  let fatal = null;

  for (const [index, file] of files.entries()) {
    setUploadProgress(files.length > 1 ? `${index + 1}/${files.length}` : '');
    let blob;
    try {
      blob = await compressReference(file);
    } catch (e) {
      unreadable += 1;
      continue;
    }

    const sortOrder = firstOrder + index;

    if (DEMO_MODE) {
      demoReferences.push({ id: nextDemoId('ref'), image_url: URL.createObjectURL(blob), caption: '', sort_order: sortOrder });
      done += 1;
      continue;
    }

    const path = `references/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
    const { error: upError } = await supabaseClient.storage.from('products').upload(path, blob, { contentType: 'image/jpeg', cacheControl: STORAGE_CACHE });
    if (upError) {
      fatal = upError;
      break;
    }
    const { data } = supabaseClient.storage.from('products').getPublicUrl(path);
    const { error } = await supabaseClient.from('testimonials').insert({ image_url: data.publicUrl, sort_order: sortOrder });
    if (error) {
      await supabaseClient.storage.from('products').remove([path]);
      fatal = error;
      break;
    }
    done += 1;
  }

  referencesBusy = false;
  setUploadProgress('');
  await loadReferencesAdmin();

  if (fatal) {
    setRefsStatus(done ? `Se subieron ${done} de ${files.length}. ${referencesErrorText(fatal)}` : referencesErrorText(fatal), true);
  } else if (unreadable) {
    setRefsStatus(`Se subieron ${done} de ${files.length}. ${unreadable === 1 ? 'Una imagen no se pudo leer' : `${unreadable} imágenes no se pudieron leer`}; prueba con otra foto.`, true);
  } else {
    showToast(done === 1 ? 'Referencia publicada' : `${done} referencias publicadas`);
  }
}

async function saveReferenceCaption(ref, caption) {
  if (!ref || (ref.caption || '') === caption) return;
  const previous = ref.caption || '';
  ref.caption = caption;
  renderReferencesAdmin();

  if (DEMO_MODE) {
    const item = demoReferences.find((r) => r.id === ref.id);
    if (item) item.caption = caption;
    showToast(caption ? 'Texto guardado' : 'Texto quitado');
    return;
  }

  const { error } = await supabaseClient.from('testimonials').update({ caption: caption || null }).eq('id', ref.id);
  if (error) {
    ref.caption = previous;
    renderReferencesAdmin();
    if (isStoryOpen()) showStory(storyIndex);
    setRefsStatus(referencesErrorText(error), true);
    showToast('No se pudo guardar el texto');
    return;
  }
  showToast(caption ? 'Texto guardado' : 'Texto quitado');
}

async function moveReference(index, direction) {
  const target = index + direction;
  if (referencesBusy || target < 0 || target >= adminReferences.length) return false;

  const ordered = adminReferences.slice();
  [ordered[index], ordered[target]] = [ordered[target], ordered[index]];
  const changes = [];
  ordered.forEach((ref, i) => {
    if (Number(ref.sort_order) !== i + 1) changes.push({ ref, sort_order: i + 1 });
  });

  adminReferences = ordered;
  changes.forEach((c) => { c.ref.sort_order = c.sort_order; });
  if (DEMO_MODE) {
    changes.forEach((c) => {
      const item = demoReferences.find((r) => r.id === c.ref.id);
      if (item) item.sort_order = c.sort_order;
    });
  }
  renderReferencesAdmin();

  if (DEMO_MODE) return true;

  referencesBusy = true;
  const results = await Promise.all(changes.map((c) =>
    supabaseClient.from('testimonials').update({ sort_order: c.sort_order }).eq('id', c.ref.id)
  ));
  referencesBusy = false;
  const failed = results.find((r) => r.error);
  if (failed) {
    setRefsStatus(referencesErrorText(failed.error), true);
    await loadReferencesAdmin();
    return false;
  }
  return true;
}

function storagePathFromUrl(url) {
  const marker = '/storage/v1/object/public/products/';
  const i = String(url || '').indexOf(marker);
  return i === -1 ? null : decodeURIComponent(url.slice(i + marker.length).split('?')[0]);
}

async function deleteReference(ref) {
  if (!confirm('¿Eliminar esta referencia? Dejará de verse en la tienda.')) return;

  if (DEMO_MODE) {
    demoReferences = demoReferences.filter((r) => r.id !== ref.id);
  } else {
    const { error } = await supabaseClient.from('testimonials').delete().eq('id', ref.id);
    if (error) {
      setRefsStatus(referencesErrorText(error), true);
      return;
    }
    const path = storagePathFromUrl(ref.image_url);
    if (path) await supabaseClient.storage.from('products').remove([path]);
  }

  showToast('Referencia eliminada');
  await loadReferencesAdmin();
}

function isStoryOpen() {
  const viewer = document.getElementById('story-viewer');
  return !!viewer && !viewer.hidden && !viewer.classList.contains('closing');
}

function commitStoryCaption() {
  const ref = adminReferences[storyIndex];
  const input = document.getElementById('story-caption');
  if (ref && input) saveReferenceCaption(ref, input.value.trim());
}

function showStory(index) {
  const total = adminReferences.length;
  if (!total) return;
  storyIndex = Math.max(0, Math.min(index, total - 1));
  const ref = adminReferences[storyIndex];

  const img = document.getElementById('story-img');
  if (img.getAttribute('src') !== ref.image_url) {
    img.style.animation = 'none';
    void img.offsetWidth;
    img.style.animation = '';
    img.src = ref.image_url;
  }
  img.alt = ref.caption || `Referencia ${storyIndex + 1}`;

  document.getElementById('story-pos').textContent = `${storyIndex + 1} de ${total} · así aparece en tu tienda`;
  document.getElementById('story-caption').value = ref.caption || '';
  document.getElementById('story-caption-preview').textContent = ref.caption || '';

  const bars = document.getElementById('story-bars');
  bars.innerHTML = '';
  for (let i = 0; i < total; i += 1) {
    const bar = document.createElement('span');
    if (i < storyIndex) bar.className = 'done';
    if (i === storyIndex) bar.className = 'current';
    bars.appendChild(bar);
  }

  document.querySelector('#story-viewer .story-tap.prev').hidden = storyIndex === 0;
  document.querySelector('#story-viewer .story-tap.next').hidden = storyIndex === total - 1;
  document.getElementById('story-move-left').disabled = storyIndex === 0;
  document.getElementById('story-move-right').disabled = storyIndex === total - 1;

  [storyIndex - 1, storyIndex + 1].forEach((i) => {
    if (adminReferences[i]) new Image().src = adminReferences[i].image_url;
  });
}

function openStory(index) {
  const viewer = document.getElementById('story-viewer');
  storyReturnFocus = document.activeElement;
  viewer.classList.remove('closing');
  viewer.hidden = false;
  storyPrevOverflow = document.body.style.overflow;
  document.body.style.overflow = 'hidden';
  showStory(index);
  document.getElementById('story-close').focus({ preventScroll: true });
}

function stepStory(delta) {
  if (!isStoryOpen()) return;
  const target = storyIndex + delta;
  if (target < 0 || target >= adminReferences.length) return;
  commitStoryCaption();
  showStory(target);
}

function closeStory() {
  const viewer = document.getElementById('story-viewer');
  if (!isStoryOpen()) return;
  commitStoryCaption();

  const finish = () => {
    viewer.hidden = true;
    viewer.classList.remove('closing');
    document.body.style.overflow = storyPrevOverflow;
    storyIndex = -1;
    if (storyReturnFocus && storyReturnFocus.isConnected && storyReturnFocus.focus) storyReturnFocus.focus({ preventScroll: true });
    storyReturnFocus = null;
  };

  if (prefersReducedMotion()) {
    finish();
    return;
  }
  viewer.classList.add('closing');
  setTimeout(finish, 180);
}

function setupStoryViewer() {
  const viewer = document.getElementById('story-viewer');
  const media = document.getElementById('story-media');
  const input = document.getElementById('story-caption');

  document.getElementById('story-close').addEventListener('click', closeStory);
  viewer.querySelector('.story-tap.prev').addEventListener('click', () => stepStory(-1));
  viewer.querySelector('.story-tap.next').addEventListener('click', () => stepStory(1));
  viewer.addEventListener('click', (e) => {
    if (e.target === viewer) closeStory();
  });

  input.addEventListener('input', () => {
    document.getElementById('story-caption-preview').textContent = input.value.trim();
  });
  input.addEventListener('change', commitStoryCaption);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      input.blur();
    }
  });

  document.getElementById('story-move-left').addEventListener('click', async () => {
    commitStoryCaption();
    const from = storyIndex;
    if (await moveReference(from, -1) && isStoryOpen()) showStory(from - 1);
  });

  document.getElementById('story-move-right').addEventListener('click', async () => {
    commitStoryCaption();
    const from = storyIndex;
    if (await moveReference(from, 1) && isStoryOpen()) showStory(from + 1);
  });

  document.getElementById('story-delete').addEventListener('click', () => {
    const ref = adminReferences[storyIndex];
    if (ref) deleteReference(ref);
  });

  let startX = null;
  let startY = null;
  media.addEventListener('touchstart', (e) => {
    if (e.touches.length !== 1) return;
    startX = e.touches[0].clientX;
    startY = e.touches[0].clientY;
  }, { passive: true });
  media.addEventListener('touchend', (e) => {
    if (startX === null) return;
    const dx = e.changedTouches[0].clientX - startX;
    const dy = e.changedTouches[0].clientY - startY;
    startX = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) {
      e.preventDefault();
      stepStory(dx < 0 ? 1 : -1);
    } else if (dy > 90 && Math.abs(dy) > Math.abs(dx) * 1.5) {
      e.preventDefault();
      closeStory();
    }
  });

  document.addEventListener('keydown', (e) => {
    if (!isStoryOpen()) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      closeStory();
      return;
    }
    if (document.activeElement === input) return;
    if (e.key === 'ArrowLeft') stepStory(-1);
    else if (e.key === 'ArrowRight') stepStory(1);
  });
}

/* ---------- OPTIMIZAR FOTOS ---------- */

const OPTIMIZE_SESSION_KEY = 'caps_tap_fotos_revisadas';
let optimizeRunning = false;

function formatBytes(bytes) {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function setOptimizeStatus(text, isError) {
  const el = document.getElementById('optimize-status');
  if (!el) return;
  el.textContent = text;
  el.classList.toggle('error', !!isError);
}

function isOptimizableUrl(url) {
  const path = storagePathFromUrl(url);
  return !!path && !path.startsWith('optimized/');
}

async function remoteSize(url) {
  try {
    const res = await fetch(url, { method: 'HEAD', cache: 'no-store' });
    if (!res.ok) return null;
    const size = Number(res.headers.get('content-length'));
    return Number.isFinite(size) && size > 0 ? size : null;
  } catch (e) {
    return null;
  }
}

async function shrinkStorageImage(url, maxSide) {
  const headSize = await remoteSize(url);
  if (headSize !== null && headSize <= OPTIMIZE_MIN_BYTES) return null;
  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) throw new Error(String(res.status));
  const original = await res.blob();
  if (original.size <= OPTIMIZE_MIN_BYTES) return null;
  const objectUrl = URL.createObjectURL(original);
  let blob;
  try {
    const img = await loadImageElement(objectUrl, false);
    blob = await compressImage(img, maxSide, PRODUCT_IMAGE_QUALITY);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
  if (blob.size > original.size * 0.8) return null;
  const path = `optimized/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
  const { error } = await supabaseClient.storage.from('products').upload(path, blob, { contentType: 'image/jpeg', cacheControl: STORAGE_CACHE });
  if (error) throw error;
  return {
    url: supabaseClient.storage.from('products').getPublicUrl(path).data.publicUrl,
    before: original.size,
    after: blob.size,
  };
}

function heroUrlsFromValue(value) {
  if (!value || typeof value !== 'object') return [];
  if (value.desktop || value.mobile) {
    return ['desktop', 'mobile'].map((d) => value[d] && value[d].image_url).filter(Boolean);
  }
  return value.image_url ? [value.image_url] : [];
}

function swapHeroValue(value, swap) {
  if (value.desktop || value.mobile) {
    const next = { ...value };
    ['desktop', 'mobile'].forEach((d) => {
      if (next[d] && next[d].image_url) next[d] = { ...next[d], image_url: swap(next[d].image_url) };
    });
    return next;
  }
  return { ...value, image_url: swap(value.image_url) };
}

async function readHeroValue() {
  const { data, error } = await supabaseClient.from('site_settings').select('value').eq('key', 'hero').limit(1);
  if (error) return null;
  const row = Array.isArray(data) ? data[0] : data;
  return row && row.value ? row.value : null;
}

async function runImageOptimization(onProgress) {
  const { data: products, error } = await supabaseClient.from('products').select('id, images, image_url');
  if (error) throw error;

  const heroValue = await readHeroValue();
  const productUrls = (products || []).flatMap((p) => getProductImages(p)).filter(isOptimizableUrl);
  const heroUrls = heroUrlsFromValue(heroValue).filter(isOptimizableUrl);
  const jobs = [
    ...[...new Set(productUrls)].map((url) => ({ url, max: PRODUCT_IMAGE_MAX })),
    ...[...new Set(heroUrls)].filter((u) => !productUrls.includes(u)).map((url) => ({ url, max: HERO_IMAGE_MAX })),
  ];

  const replacements = new Map();
  const result = { count: 0, before: 0, after: 0, failed: 0, checked: jobs.length };

  for (const [index, job] of jobs.entries()) {
    if (onProgress) onProgress(index + 1, jobs.length);
    try {
      const done = await shrinkStorageImage(job.url, job.max);
      if (!done) continue;
      replacements.set(job.url, done.url);
      result.before += done.before;
      result.after += done.after;
    } catch (e) {
      result.failed += 1;
    }
  }

  if (replacements.size === 0) return result;

  const swap = (u) => replacements.get(u) || u;
  const replacedOk = new Set();
  let updateFailed = 0;

  for (const p of products) {
    if (!getProductImages(p).some((u) => replacements.has(u))) continue;
    const { data: fresh, error: freshErr } = await supabaseClient.from('products').select('images, image_url').eq('id', p.id).limit(1);
    const row = !freshErr && Array.isArray(fresh) ? fresh[0] : null;
    if (!row) {
      updateFailed += 1;
      continue;
    }
    const images = Array.isArray(row.images) ? row.images : [];
    const payload = { images: images.map(swap) };
    if (row.image_url) payload.image_url = swap(row.image_url);
    const { error: updErr } = await supabaseClient.from('products').update(payload).eq('id', p.id);
    if (updErr) {
      updateFailed += 1;
      continue;
    }
    images.concat(row.image_url ? [row.image_url] : []).forEach((u) => {
      if (replacements.has(u)) replacedOk.add(u);
    });
  }

  if (heroUrls.some((u) => replacements.has(u))) {
    const freshHero = await readHeroValue();
    if (freshHero) {
      const { error: heroErr } = await supabaseClient
        .from('site_settings')
        .upsert({ key: 'hero', value: swapHeroValue(freshHero, swap), updated_at: new Date().toISOString() }, { onConflict: 'key' });
      if (heroErr) updateFailed += 1;
      else heroUrlsFromValue(freshHero).forEach((u) => { if (replacements.has(u)) replacedOk.add(u); });
    }
  }

  currentProductImages = currentProductImages.map(swap);
  if (document.getElementById('image-list')) renderImageList();
  Object.values(heroSlots).forEach((slot) => {
    if (slot && slot.config && replacements.has(slot.config.image_url)) {
      slot.config = { ...slot.config, image_url: swap(slot.config.image_url) };
    }
  });

  if (updateFailed === 0 && replacedOk.size) {
    const oldPaths = [...replacedOk].map(storagePathFromUrl).filter(Boolean);
    await supabaseClient.storage.from('products').remove(oldPaths);
  }

  result.count = replacedOk.size;
  result.failed += updateFailed;
  return result;
}

function optimizeSummary(r) {
  const extra = r.failed ? ` (${r.failed} no se pudieron cambiar)` : '';
  return `Listo: ${r.count} foto${r.count === 1 ? '' : 's'} pasaron de ${formatBytes(r.before)} a ${formatBytes(r.after)}. Ahorraste ${formatBytes(r.before - r.after)}${extra}.`;
}

async function optimizeImages(silent) {
  if (optimizeRunning) return;
  const btn = document.getElementById('optimize-images-btn');
  if (DEMO_MODE) {
    if (!silent) setOptimizeStatus('En modo demo no hay fotos en Supabase que optimizar.');
    return;
  }

  optimizeRunning = true;
  if (btn) btn.disabled = true;
  setOptimizeStatus(silent ? 'Revisando tus fotos en segundo plano...' : 'Revisando fotos...');

  try {
    const r = await runImageOptimization((i, total) => {
      setOptimizeStatus(`${silent ? 'Optimizando en segundo plano' : 'Revisando'}: foto ${i} de ${total}...`);
    });
    try { sessionStorage.setItem(OPTIMIZE_SESSION_KEY, '1'); } catch (e) {}
    if (r.count > 0) {
      setOptimizeStatus(optimizeSummary(r));
      showToast(`Fotos optimizadas: ahorraste ${formatBytes(r.before - r.after)}`);
      loadProducts();
    } else if (r.failed) {
      setOptimizeStatus(`No pude revisar ${r.failed} foto${r.failed === 1 ? '' : 's'}. Se intentará de nuevo la próxima vez que entres.`, true);
      try { sessionStorage.removeItem(OPTIMIZE_SESSION_KEY); } catch (e) {}
    } else {
      setOptimizeStatus(silent ? 'Tus fotos ya están ligeras.' : 'Tus fotos ya están ligeras. No hubo nada que optimizar.');
    }
  } catch (err) {
    setOptimizeStatus(silent
      ? 'Supabase todavía no responde. Las fotos se optimizarán solas la próxima vez que entres.'
      : 'No pude optimizar ahora: ' + friendlyDbError(err), true);
  } finally {
    optimizeRunning = false;
    if (btn) btn.disabled = false;
  }
}

function autoOptimizeImages() {
  if (DEMO_MODE) return;
  try {
    if (sessionStorage.getItem(OPTIMIZE_SESSION_KEY)) return;
  } catch (e) {}
  setTimeout(() => optimizeImages(true), 1500);
}

function setupImageOptimizer() {
  const btn = document.getElementById('optimize-images-btn');
  if (btn) btn.addEventListener('click', () => optimizeImages(false));
}
