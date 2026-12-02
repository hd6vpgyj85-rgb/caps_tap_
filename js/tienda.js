let tiendaCategories = [];
let usingSampleTienda = false;
let allTiendaProducts = [];

document.addEventListener('DOMContentLoaded', initTienda);

async function initTienda() {
  setupStaticLinks();
  setupDraggableWhatsApp();
  setupModal();
  setupMobileMenu();
  setupCart();
  setupKeyboardClose();
  setupTiendaSearch();
  await loadTiendaCategories();
  await loadAllProducts();
}

async function loadTiendaCategories() {
  const { data, error } = await withTimeout(
    supabaseClient.from('categories').select('*').order('sort_order', { ascending: true })
  );

  if (!error && data && data.length > 0) {
    usingSampleTienda = false;
    tiendaCategories = data;
  } else {
    usingSampleTienda = true;
    tiendaCategories = SAMPLE_CATEGORIES;
  }

  renderMobileMenu(tiendaCategories, (cat) => {
    window.location.href = `index.html?categoria=${encodeURIComponent(cat.id)}#categorias`;
  });
}

function categoryNameForIdTienda(id) {
  const cat = tiendaCategories.find((c) => c.id === id);
  return cat ? cat.name : '';
}

async function loadAllProducts() {
  const grid = document.getElementById('tienda-grid');
  grid.innerHTML = '<p class="loading-msg">Cargando productos...</p>';

  if (usingSampleTienda) {
    allTiendaProducts = SAMPLE_PRODUCTS.filter((p) => p.in_stock);
  } else {
    const { data, error } = await withTimeout(
      supabaseClient.from('products').select('*').eq('in_stock', true).order('sort_order', { ascending: true })
    );
    allTiendaProducts = (!error && data) ? data : [];
  }

  renderTiendaProducts(allTiendaProducts);
}

function renderTiendaProducts(items) {
  const grid = document.getElementById('tienda-grid');
  const emptyMsg = document.getElementById('tienda-empty');
  grid.innerHTML = '';

  if (items.length === 0) {
    emptyMsg.hidden = false;
    return;
  }

  emptyMsg.hidden = true;
  items.forEach((p) => grid.appendChild(buildProductCard(p, categoryNameForIdTienda(p.category_id))));
}

function setupTiendaSearch() {
  const input = document.getElementById('tienda-search-input');

  input.addEventListener('input', () => {
    const term = input.value.trim().toLowerCase();

    if (!term) {
      renderTiendaProducts(allTiendaProducts);
      return;
    }

    const filtered = allTiendaProducts.filter((p) => p.name.toLowerCase().includes(term));
    renderTiendaProducts(filtered);
  });
}
