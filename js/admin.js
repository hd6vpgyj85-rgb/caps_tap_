let allCategories = [];
let editingCategoryId = null;
let editingProductId = null;

let demoCategories = [];
let demoProducts = [];
let demoIdCounter = 1;

document.addEventListener('DOMContentLoaded', init);

async function init() {
  setupTabs();
  setupLogin();
  setupLogout();
  setupCategoryForm();
  setupProductForm();
  setupImagePreview();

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
  const logoutBtn = document.getElementById('logout-btn');

  if (DEMO_MODE) {
    demoBanner.hidden = false;
    userEmailEl.textContent = 'Modo demo (sin Supabase)';
    logoutBtn.style.display = 'none';
  } else {
    demoBanner.hidden = true;
    userEmailEl.textContent = email;
    logoutBtn.style.display = 'inline-flex';
  }

  await loadCategories();
  await loadProducts();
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
    await supabaseClient.auth.signOut();
    location.reload();
  });
}

function setupTabs() {
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
      document.querySelectorAll('.admin-tab').forEach((t) => t.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById(`tab-${btn.dataset.tab}`).classList.add('active');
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
    item.innerHTML = `
      <div class="list-thumb icon-thumb">${getIconSvg(cat.icon)}</div>
      <div class="list-info">
        <strong>${cat.name}</strong>
        <span>orden: ${cat.sort_order}</span>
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
  filter.innerHTML = '<option value="">Todas</option>' + categories.map((c) => `<option value="${c.id}">${c.name}</option>`).join('');
}

function setupCategoryForm() {
  document.getElementById('category-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = document.getElementById('category-name').value.trim();
    const icon = document.getElementById('category-icon').value;
    const sort_order = Number(document.getElementById('category-order').value) || 0;
    const statusEl = document.getElementById('category-status');

    const payload = { name, icon, sort_order, slug: slugify(name) };

    if (DEMO_MODE) {
      if (editingCategoryId) {
        const idx = demoCategories.findIndex((c) => c.id === editingCategoryId);
        if (idx !== -1) demoCategories[idx] = { ...demoCategories[idx], ...payload };
      } else {
        demoCategories.push({ id: nextDemoId('demo-cat'), ...payload });
      }
      showStatus(statusEl, 'Guardado en modo demo (no se guarda en Supabase).', false);
      resetCategoryForm();
      await loadCategories();
      return;
    }

    let error;
    if (editingCategoryId) {
      ({ error } = await supabaseClient.from('categories').update(payload).eq('id', editingCategoryId));
    } else {
      ({ error } = await supabaseClient.from('categories').insert(payload));
    }

    if (error) {
      showStatus(statusEl, 'Error al guardar: ' + error.message, true);
      return;
    }

    showStatus(statusEl, 'Guardado correctamente.', false);
    resetCategoryForm();
    await loadCategories();
  });

  document.getElementById('category-cancel').addEventListener('click', resetCategoryForm);
}

function showStatus(el, text, isError) {
  el.style.color = isError ? '#e0575a' : '';
  el.textContent = text;
  el.style.display = 'block';
  setTimeout(() => { el.style.display = 'none'; }, 2500);
}

function editCategory(cat) {
  editingCategoryId = cat.id;
  document.getElementById('category-id').value = cat.id;
  document.getElementById('category-name').value = cat.name;
  document.getElementById('category-icon').value = cat.icon || 'tag';
  document.getElementById('category-order').value = cat.sort_order;
  document.getElementById('category-form-title').textContent = 'Editar categoría';
  document.getElementById('category-cancel').style.display = 'inline-flex';
}

function resetCategoryForm() {
  editingCategoryId = null;
  document.getElementById('category-form').reset();
  document.getElementById('category-id').value = '';
  document.getElementById('category-form-title').textContent = 'Nueva categoría';
  document.getElementById('category-cancel').style.display = 'none';
}

async function deleteCategory(cat) {
  if (!confirm(`¿Eliminar la categoría "${cat.name}"? Los productos quedarán sin categoría.`)) return;

  if (DEMO_MODE) {
    demoCategories = demoCategories.filter((c) => c.id !== cat.id);
    await loadCategories();
    await loadProducts();
    return;
  }

  const { error } = await supabaseClient.from('categories').delete().eq('id', cat.id);
  if (error) {
    alert('Error al eliminar: ' + error.message);
    return;
  }
  await loadCategories();
  await loadProducts();
}

/* ---------- PRODUCTS ---------- */

function setupImagePreview() {
  document.getElementById('product-image').addEventListener('change', (e) => {
    const file = e.target.files[0];
    const preview = document.getElementById('image-preview');
    if (file) {
      preview.src = URL.createObjectURL(file);
      preview.style.display = 'block';
    }
  });

  document.getElementById('filter-category').addEventListener('change', () => loadProducts());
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
      return;
    }
    data = rows || [];
  }

  renderProductsList(data);
}

function categoryNameById(id) {
  const cat = allCategories.find((c) => c.id === id);
  return cat ? cat.name : 'Sin categoría';
}

function renderProductsList(products) {
  const list = document.getElementById('products-list');
  list.innerHTML = '';

  if (products.length === 0) {
    list.innerHTML = '<p class="empty-note">No hay productos aquí todavía.</p>';
    return;
  }

  products.forEach((p) => {
    const item = document.createElement('div');
    item.className = 'list-item';
    item.innerHTML = `
      <div class="list-thumb" style="background-image:url('${p.image_url || ''}')"></div>
      <div class="list-info">
        <strong>${p.name}</strong>
        <span>$${Number(p.price).toFixed(2)} MXN · ${categoryNameById(p.category_id)}</span>
        <div>
          ${p.featured ? '<span class="badge badge-gold">Destacado</span>' : ''}
          <span class="badge badge-muted">${p.in_stock ? 'Disponible' : 'Agotado'}</span>
          ${p.sample ? '<span class="badge badge-muted">Ejemplo</span>' : ''}
        </div>
      </div>
      <div class="list-actions">
        <button class="btn btn-ghost btn-small edit-prod">Editar</button>
        <button class="btn btn-danger del-prod">Eliminar</button>
      </div>
    `;
    item.querySelector('.edit-prod').addEventListener('click', () => editProduct(p));
    item.querySelector('.del-prod').addEventListener('click', () => deleteProduct(p));
    list.appendChild(item);
  });
}

function setupProductForm() {
  document.getElementById('product-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const statusEl = document.getElementById('product-status');
    const submitBtn = e.target.querySelector('button[type="submit"]');

    const name = document.getElementById('product-name').value.trim();
    const description = document.getElementById('product-description').value.trim();
    const price = Number(document.getElementById('product-price').value) || 0;
    const sort_order = Number(document.getElementById('product-order').value) || 0;
    const category_id = document.getElementById('product-category').value;
    const featured = document.getElementById('product-featured').checked;
    const in_stock = document.getElementById('product-instock').checked;
    const file = document.getElementById('product-image').files[0];
    let image_url = document.getElementById('product-current-image').value || null;

    submitBtn.disabled = true;
    statusEl.style.color = '';
    statusEl.textContent = 'Guardando...';
    statusEl.style.display = 'block';

    if (DEMO_MODE) {
      if (file) image_url = URL.createObjectURL(file);
      const payload = { name, description, price, sort_order, category_id, featured, in_stock, image_url };

      if (editingProductId) {
        const idx = demoProducts.findIndex((p) => p.id === editingProductId);
        if (idx !== -1) demoProducts[idx] = { ...demoProducts[idx], ...payload };
      } else {
        demoProducts.push({ id: nextDemoId('demo-prod'), ...payload });
      }

      submitBtn.disabled = false;
      statusEl.textContent = 'Guardado en modo demo (no se guarda en Supabase).';
      resetProductForm();
      await loadProducts();
      return;
    }

    if (file) {
      const path = `${Date.now()}-${file.name.replace(/\s+/g, '_')}`;
      const { error: uploadError } = await supabaseClient.storage.from('products').upload(path, file);
      if (uploadError) {
        statusEl.style.color = '#e0575a';
        statusEl.textContent = 'Error al subir imagen: ' + uploadError.message;
        submitBtn.disabled = false;
        return;
      }
      const { data: publicUrlData } = supabaseClient.storage.from('products').getPublicUrl(path);
      image_url = publicUrlData.publicUrl;
    }

    const payload = { name, description, price, sort_order, category_id, featured, in_stock, image_url };

    let error;
    if (editingProductId) {
      ({ error } = await supabaseClient.from('products').update(payload).eq('id', editingProductId));
    } else {
      ({ error } = await supabaseClient.from('products').insert(payload));
    }

    submitBtn.disabled = false;

    if (error) {
      statusEl.style.color = '#e0575a';
      statusEl.textContent = 'Error al guardar: ' + error.message;
      return;
    }

    statusEl.style.color = '';
    statusEl.textContent = 'Guardado correctamente.';
    setTimeout(() => { statusEl.style.display = 'none'; }, 2500);

    resetProductForm();
    await loadProducts();
  });

  document.getElementById('product-cancel').addEventListener('click', resetProductForm);
}

function editProduct(product) {
  editingProductId = product.id;
  document.getElementById('product-id').value = product.id;
  document.getElementById('product-current-image').value = product.image_url || '';
  document.getElementById('product-name').value = product.name;
  document.getElementById('product-description').value = product.description || '';
  document.getElementById('product-price').value = product.price;
  document.getElementById('product-order').value = product.sort_order;
  document.getElementById('product-category').value = product.category_id || '';
  document.getElementById('product-featured').checked = product.featured;
  document.getElementById('product-instock').checked = product.in_stock;
  document.getElementById('product-image').value = '';

  const preview = document.getElementById('image-preview');
  if (product.image_url) {
    preview.src = product.image_url;
    preview.style.display = 'block';
  } else {
    preview.style.display = 'none';
  }

  document.getElementById('product-form-title').textContent = 'Editar producto';
  document.getElementById('product-cancel').style.display = 'inline-flex';
  document.querySelector('[data-tab="productos"]').click();
  document.getElementById('product-form').scrollIntoView({ behavior: 'smooth' });
}

function resetProductForm() {
  editingProductId = null;
  document.getElementById('product-form').reset();
  document.getElementById('product-id').value = '';
  document.getElementById('product-current-image').value = '';
  document.getElementById('product-instock').checked = true;
  document.getElementById('image-preview').style.display = 'none';
  document.getElementById('product-form-title').textContent = 'Nuevo producto';
  document.getElementById('product-cancel').style.display = 'none';
}

async function deleteProduct(product) {
  if (!confirm(`¿Eliminar "${product.name}"?`)) return;

  if (DEMO_MODE) {
    demoProducts = demoProducts.filter((p) => p.id !== product.id);
    await loadProducts();
    return;
  }

  const { error } = await supabaseClient.from('products').delete().eq('id', product.id);
  if (error) {
    alert('Error al eliminar: ' + error.message);
    return;
  }
  await loadProducts();
}
