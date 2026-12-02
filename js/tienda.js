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
  setupHeaderScroll();
  setupReveal();
  setupTiendaSearch();
  setupFilters({
    container: document.getElementById('filter-bar'),
    getProducts: () => allTiendaProducts,
    getCategories: () => tiendaCategories,
    onChange: refreshTienda,
  });

  const closeBtn = document.getElementById('cart-empty-close');
  if (closeBtn) closeBtn.addEventListener('click', closeCart);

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

  renderMobileMenu(tiendaCategories);
}

function categoryNameForIdTienda(id) {
  const cat = tiendaCategories.find((c) => c.id === id);
  return cat ? cat.name : '';
}

async function loadAllProducts() {
  const grid = document.getElementById('tienda-grid');
  renderSkeletons(grid, 8);

  if (usingSampleTienda) {
    allTiendaProducts = SAMPLE_PRODUCTS.filter((p) => p.in_stock);
  } else {
    const { data, error } = await withTimeout(
      supabaseClient.from('products').select('*').eq('in_stock', true).order('sort_order', { ascending: true })
    );
    allTiendaProducts = (!error && data) ? data : [];
  }

  refreshTienda();
  openProductFromUrl(allTiendaProducts, categoryNameForIdTienda);
}

function refreshTienda() {
  const raw = document.getElementById('tienda-search-input').value.trim();
  const term = raw.toLowerCase();

  let items = allTiendaProducts;
  if (term) items = items.filter((p) => p.name.toLowerCase().includes(term));
  items = applyProductFilters(items);

  renderTiendaProducts(items, raw);
}

function renderTiendaProducts(items, term) {
  const grid = document.getElementById('tienda-grid');
  const emptyMsg = document.getElementById('tienda-empty');
  const count = document.getElementById('tienda-count');
  const filtering = activeFilterCount() > 0;
  grid.innerHTML = '';

  setFilterResultCount(items.length);

  if (items.length === 0) {
    count.textContent = '';

    if (allTiendaProducts.length === 0) {
      emptyMsg.textContent = 'Estamos preparando la tienda. Vuelve muy pronto.';
    } else if (filtering) {
      emptyMsg.innerHTML = 'No hay productos con esos filtros. <a class="empty-link" href="#" data-clear-filters>Limpiar filtros</a>';
    } else {
      const ask = whatsappUrl(`Hola Caps Tap, ando buscando: ${term}. ¿Lo tienen?`);
      emptyMsg.innerHTML = `No encontramos "${term.replace(/</g, '&lt;')}" por ahora. <a class="empty-link" href="${ask}" target="_blank" rel="noopener">Escríbenos</a> y lo buscamos por ti.`;
    }

    const clear = emptyMsg.querySelector('[data-clear-filters]');
    if (clear) {
      clear.addEventListener('click', (e) => {
        e.preventDefault();
        resetFilters();
        refreshTienda();
      });
    }

    emptyMsg.hidden = false;
    return;
  }

  emptyMsg.hidden = true;

  const narrowed = term || filtering;
  if (narrowed) {
    count.textContent = items.length === 1 ? '1 resultado' : `${items.length} resultados`;
  } else {
    count.textContent = items.length === 1 ? '1 producto' : `${items.length} productos`;
  }

  items.forEach((p) => grid.appendChild(buildProductCard(p, categoryNameForIdTienda(p.category_id))));
}

function setupTiendaSearch() {
  const input = document.getElementById('tienda-search-input');
  const clearBtn = document.getElementById('tienda-search-clear');

  if (window.matchMedia('(hover: hover)').matches) input.focus();

  input.addEventListener('input', () => {
    clearBtn.hidden = input.value.trim().length === 0;
    refreshTienda();
  });

  clearBtn.addEventListener('click', () => {
    input.value = '';
    clearBtn.hidden = true;
    refreshTienda();
    input.focus();
  });
}
