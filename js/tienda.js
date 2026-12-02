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
  renderSkeletons(grid, 8);

  if (usingSampleTienda) {
    allTiendaProducts = SAMPLE_PRODUCTS.filter((p) => p.in_stock);
  } else {
    const { data, error } = await withTimeout(
      supabaseClient.from('products').select('*').eq('in_stock', true).order('sort_order', { ascending: true })
    );
    allTiendaProducts = (!error && data) ? data : [];
  }

  renderTiendaProducts(allTiendaProducts, '');
}

function renderTiendaProducts(items, term) {
  const grid = document.getElementById('tienda-grid');
  const emptyMsg = document.getElementById('tienda-empty');
  const count = document.getElementById('tienda-count');
  grid.innerHTML = '';

  if (items.length === 0) {
    count.textContent = '';
    if (term) {
      const ask = whatsappUrl(`Hola Caps Tap, ando buscando: ${term}. ¿Lo tienen?`);
      emptyMsg.innerHTML = `No encontramos "${term.replace(/</g, '&lt;')}" por ahora. <a class="empty-link" href="${ask}" target="_blank" rel="noopener">Escríbenos</a> y lo buscamos por ti.`;
    } else {
      emptyMsg.textContent = 'Estamos preparando la tienda. Vuelve muy pronto.';
    }
    emptyMsg.hidden = false;
    return;
  }

  emptyMsg.hidden = true;

  if (term) {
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

  function runSearch() {
    const raw = input.value.trim();
    clearBtn.hidden = raw.length === 0;

    if (!raw) {
      renderTiendaProducts(allTiendaProducts, '');
      return;
    }

    const term = raw.toLowerCase();
    const filtered = allTiendaProducts.filter((p) => p.name.toLowerCase().includes(term));
    renderTiendaProducts(filtered, raw);
  }

  input.addEventListener('input', runSearch);

  clearBtn.addEventListener('click', () => {
    input.value = '';
    runSearch();
    input.focus();
  });
}
