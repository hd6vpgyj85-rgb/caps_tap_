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
  setupHeaderScroll();
  setupReveal();
  await loadCategories();
  await loadFeatured();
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
  renderMobileMenu(currentCategories);
}

function renderCategories(categories) {
  const grid = document.getElementById('category-grid');
  grid.innerHTML = categories
    .map((cat) => `<a class="category-card" href="${categoryUrl(cat)}"><span class="cat-label">${cat.name}</span></a>`)
    .join('');
}

function categoryNameForId(id) {
  const cat = currentCategories.find((c) => c.id === id);
  return cat ? cat.name : '';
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
