let allCategories = [];
let allProductsLoaded = [];
let editingCategoryId = null;
let categoryImageBlob = null;
let categoryImageUrl = null;
let categoryImageChanged = false;

const CATEGORY_IMAGE_W = 1500;
const CATEGORY_IMAGE_H = 600;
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
  setupProductForm();
  setupImagePicker();
  setupProductToolbar();
  setupProductViews();
  setupDelights();

  if (DEMO_MODE) {
    demoCategories = JSON.parse(JSON.stringify(SAMPLE_CATEGORIES));
    demoProducts = JSON.parse(JSON.stringify(SAMPLE_PRODUCTS));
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
  await loadProducts();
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
      if (categoryImageBlob && DEMO_MODE) {
        payload.image_url = URL.createObjectURL(categoryImageBlob);
      } else if (categoryImageBlob) {
        showStatus(statusEl, 'Subiendo imagen...', false);
        const path = `categories/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
        const { error: upErr } = await supabaseClient.storage.from('products').upload(path, categoryImageBlob, { contentType: 'image/jpeg' });
        if (upErr) {
          showStatus(statusEl, 'No se pudo subir la imagen: ' + friendlyDbError(upErr), true);
          return;
        }
        payload.image_url = supabaseClient.storage.from('products').getPublicUrl(path).data.publicUrl;
      } else {
        payload.image_url = null;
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

    let error;
    if (editingCategoryId) {
      ({ error } = await supabaseClient.from('categories').update(payload).eq('id', editingCategoryId));
    } else {
      ({ error } = await supabaseClient.from('categories').insert({ ...payload, sort_order: allCategories.length }));
    }

    if (error) {
      const missingColumn = /image_url|column|schema cache/i.test(error.message || '');
      showStatus(statusEl, missingColumn
        ? 'Falta un paso en Supabase: ejecuta supabase/add_category_images.sql en el SQL Editor y vuelve a guardar.'
        : 'Error al guardar: ' + friendlyDbError(error), true);
      return;
    }

    showStatus(statusEl, 'Categoría guardada.', false);
    resetCategoryForm();
    await loadCategories();
  });

  document.getElementById('category-cancel').addEventListener('click', resetCategoryForm);

  const input = document.getElementById('category-image-input');
  document.getElementById('category-image-trigger').addEventListener('click', () => input.click());
  document.getElementById('category-image-remove').addEventListener('click', () => {
    categoryImageBlob = null;
    categoryImageUrl = null;
    categoryImageChanged = true;
    setCategoryWarning('');
    renderCategoryPreview();
  });

  input.addEventListener('change', async () => {
    const file = input.files && input.files[0];
    input.value = '';
    if (!file) return;

    try {
      const { blob, width, height } = await cropToBanner(file);
      categoryImageBlob = blob;
      categoryImageUrl = URL.createObjectURL(blob);
      categoryImageChanged = true;

      if (width < 1000) {
        setCategoryWarning(`Tu imagen mide ${width} × ${height} px. Puede verse algo borrosa; si tienes una más grande (ideal 1500 × 600 px), úsala.`);
      } else {
        setCategoryWarning('');
      }
      renderCategoryPreview();
    } catch (err) {
      setCategoryWarning('No pudimos leer esa imagen. Prueba con otra en JPG o PNG.');
    }
  });

  document.getElementById('category-name').addEventListener('input', renderCategoryPreview);
  renderCategoryPreview();
}

function setCategoryWarning(text) {
  const el = document.getElementById('category-image-warning');
  el.textContent = text;
  el.hidden = !text;
}

function renderCategoryPreview() {
  const bg = document.getElementById('category-preview-bg');
  const name = document.getElementById('category-name').value.trim();
  document.getElementById('category-preview-name').textContent = name || 'Tu categoría';
  bg.style.backgroundImage = categoryImageUrl ? `url('${categoryImageUrl}')` : 'none';
  document.getElementById('category-image-remove').hidden = !categoryImageUrl;
  document.getElementById('category-image-trigger').textContent = categoryImageUrl ? 'Cambiar imagen' : 'Elegir imagen';
}

function cropToBanner(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const src = URL.createObjectURL(file);
    img.onload = () => {
      const ratio = CATEGORY_IMAGE_W / CATEGORY_IMAGE_H;
      let sw = img.naturalWidth;
      let sh = sw / ratio;
      if (sh > img.naturalHeight) {
        sh = img.naturalHeight;
        sw = sh * ratio;
      }
      const sx = (img.naturalWidth - sw) / 2;
      const sy = (img.naturalHeight - sh) / 2;

      const outW = Math.min(CATEGORY_IMAGE_W, Math.round(sw));
      const outH = Math.round(outW / ratio);
      const canvas = document.createElement('canvas');
      canvas.width = outW;
      canvas.height = outH;
      const ctx = canvas.getContext('2d');
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, outW, outH);
      URL.revokeObjectURL(src);

      canvas.toBlob((blob) => {
        if (blob) resolve({ blob, width: img.naturalWidth, height: img.naturalHeight });
        else reject(new Error('blob'));
      }, 'image/jpeg', 0.86);
    };
    img.onerror = () => {
      URL.revokeObjectURL(src);
      reject(new Error('load'));
    };
    img.src = src;
  });
}

function editCategory(cat) {
  editingCategoryId = cat.id;
  document.getElementById('category-id').value = cat.id;
  document.getElementById('category-name').value = cat.name;
  document.getElementById('category-form-title').textContent = 'Editar categoría';
  document.getElementById('category-cancel-row').style.display = 'flex';
  categoryImageBlob = null;
  categoryImageUrl = cat.image_url || null;
  categoryImageChanged = false;
  setCategoryWarning('');
  renderCategoryPreview();
  document.getElementById('category-form').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function resetCategoryForm() {
  editingCategoryId = null;
  document.getElementById('category-form').reset();
  document.getElementById('category-id').value = '';
  document.getElementById('category-form-title').textContent = 'Nueva categoría';
  document.getElementById('category-cancel-row').style.display = 'none';
  categoryImageBlob = null;
  categoryImageUrl = null;
  categoryImageChanged = false;
  setCategoryWarning('');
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
    const path = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${file.name.replace(/\s+/g, '_')}`;
    const { error } = await supabaseClient.storage.from('products').upload(path, file);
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
