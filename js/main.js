let usingSampleCategories = false;
let currentCategories = [];

document.addEventListener('DOMContentLoaded', init);

async function init() {
  setupStaticLinks();
  setupDraggableWhatsApp();
  setupModal();
  setupMobileMenu();
  setupCart();
  setupKeyboardClose();
  await loadCategories();
  await loadFeatured();
  applyCategoryFromUrl();
}

async function loadCategories() {
  const { data, error } = await withTimeout(
    supabaseClient.from('categories').select('*').order('sort_order', { ascending: true })
  );

  if (!error && data && data.length > 0) {
    usingSampleCategories = false;
    currentCategories = data;
  } else {
    usingSampleCategories = true;
    currentCategories = SAMPLE_CATEGORIES;
  }

  renderCategories(currentCategories);
  renderMobileMenu(currentCategories, (cat) => {
    const cardBtn = document.querySelector(`.category-card[data-id="${cat.id}"]`);
    if (cardBtn) selectCategory(cat, cardBtn);
  });
}

function renderCategories(categories) {
  const grid = document.getElementById('category-grid');
  grid.innerHTML = '';

  categories.forEach((cat) => {
    const btn = document.createElement('button');
    btn.className = 'category-card';
    btn.type = 'button';
    btn.dataset.id = cat.id;
    btn.innerHTML = `<span class="cat-label">${cat.name}</span>`;
    btn.addEventListener('click', () => selectCategory(cat, btn));
    grid.appendChild(btn);
  });
}

function categoryNameForId(id) {
  const cat = currentCategories.find((c) => c.id === id);
  return cat ? cat.name : '';
}

async function selectCategory(cat, btnEl) {
  document.querySelectorAll('.category-card').forEach((b) => b.classList.remove('active'));
  if (btnEl) btnEl.classList.add('active');

  document.getElementById('productos-title').textContent = cat.name;

  const grid = document.getElementById('products-grid');
  const emptyMsg = document.getElementById('products-empty');
  grid.innerHTML = '<p class="loading-msg">Cargando...</p>';
  emptyMsg.hidden = true;
  emptyMsg.textContent = 'Todavía no hay productos en esta categoría.';

  let items = [];

  if (usingSampleCategories) {
    items = SAMPLE_PRODUCTS.filter((p) => p.category_id === cat.id && p.in_stock);
  } else {
    const { data, error } = await withTimeout(
      supabaseClient
        .from('products')
        .select('*')
        .eq('category_id', cat.id)
        .eq('in_stock', true)
        .order('sort_order', { ascending: true })
    );
    items = (!error && data) ? data : [];
  }

  grid.innerHTML = '';

  if (items.length === 0) {
    emptyMsg.hidden = false;
  } else {
    items.forEach((p) => grid.appendChild(buildProductCard(p, cat.name)));
  }

  document.getElementById('productos').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function applyCategoryFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const categoryId = params.get('categoria');
  if (!categoryId) return;

  const cat = currentCategories.find((c) => c.id === categoryId);
  if (!cat) return;

  const cardBtn = document.querySelector(`.category-card[data-id="${cat.id}"]`);
  selectCategory(cat, cardBtn);
}

async function loadFeatured() {
  const section = document.getElementById('destacados');
  const grid = document.getElementById('featured-grid');

  let items = [];

  if (usingSampleCategories) {
    items = SAMPLE_PRODUCTS.filter((p) => p.featured && p.in_stock);
  } else {
    const { data, error } = await withTimeout(
      supabaseClient
        .from('products')
        .select('*')
        .eq('featured', true)
        .eq('in_stock', true)
        .order('sort_order', { ascending: true })
        .limit(8)
    );
    items = (!error && data) ? data : [];
  }

  if (items.length === 0) {
    section.hidden = true;
    return;
  }

  section.hidden = false;
  grid.innerHTML = '';
  items.forEach((p) => grid.appendChild(buildProductCard(p, categoryNameForId(p.category_id))));
}
