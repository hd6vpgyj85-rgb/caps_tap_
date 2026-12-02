let catAll = [];
let catCurrent = null;
let catProducts = [];
let usingSampleCat = false;

document.addEventListener('DOMContentLoaded', initCategoria);

async function initCategoria() {
  setupStaticLinks();
  setupDraggableWhatsApp();
  setupModal();
  setupMobileMenu();
  setupCart();
  setupKeyboardClose();
  setupHeaderScroll();
  setupReveal();

  const closeBtn = document.getElementById('cart-empty-close');
  if (closeBtn) closeBtn.addEventListener('click', closeCart);

  renderSkeletons(document.getElementById('tienda-grid'), 4);

  setupFilters({
    container: document.getElementById('filter-bar'),
    getProducts: () => catProducts,
    getCategories: null,
    onChange: refreshCategoria,
  });

  await loadCategoriaData();
  setupCategoriaSearch();
}

async function loadCategoriaData() {
  const { data, error } = await withTimeout(
    supabaseClient.from('categories').select('*').order('sort_order', { ascending: true })
  );

  if (!error && data && data.length > 0) {
    usingSampleCat = false;
    catAll = data;
  } else {
    usingSampleCat = true;
    catAll = SAMPLE_CATEGORIES;
  }

  renderMobileMenu(catAll);

  const key = new URLSearchParams(window.location.search).get('c');
  catCurrent = catAll.find((c) => c.slug === key || c.id === key) || null;

  renderCategoryPills();

  if (!catCurrent) {
    showCategoryNotFound();
    return;
  }

  document.title = `${catCurrent.name} — CAPS TAP`;
  document.querySelector('meta[property="og:title"]').setAttribute('content', `${catCurrent.name} — Caps Tap`);
  document.getElementById('cat-title').textContent = catCurrent.name;

  if (catCurrent.image_url) applyCategoryBanner(catCurrent.image_url);

  if (usingSampleCat) {
    catProducts = SAMPLE_PRODUCTS.filter((p) => p.category_id === catCurrent.id && p.in_stock);
  } else {
    const res = await withTimeout(
      supabaseClient
        .from('products')
        .select('*')
        .eq('category_id', catCurrent.id)
        .eq('in_stock', true)
        .order('sort_order', { ascending: true })
    );
    catProducts = (!res.error && res.data) ? res.data : [];
  }

  refreshCategoria();
}

function renderCategoryPills() {
  const pills = document.getElementById('cat-pills');
  const all = '<a class="cat-pill" href="tienda.html">Todo</a>';
  pills.innerHTML = all + catAll
    .map((c) => `<a class="cat-pill${catCurrent && c.id === catCurrent.id ? ' active' : ''}" href="${categoryUrl(c)}">${c.name}</a>`)
    .join('');

  const active = pills.querySelector('.active');
  if (active) {
    pills.scrollTo({ left: active.offsetLeft - (pills.clientWidth - active.clientWidth) / 2 });
  }
}

function showCategoryNotFound() {
  document.title = 'Categoría no encontrada — CAPS TAP';
  document.getElementById('cat-title').textContent = 'No encontramos esa categoría';
  document.getElementById('cat-sub').innerHTML = 'Puede que haya cambiado de nombre. <a class="empty-link" href="index.html#categorias">Ver todas las categorías</a>';
  document.querySelector('.search-box').hidden = true;
  document.getElementById('filter-bar').hidden = true;
  document.getElementById('tienda-grid').innerHTML = '';
}

function refreshCategoria() {
  if (!catCurrent) return;

  const raw = document.getElementById('tienda-search-input').value.trim();
  const term = raw.toLowerCase();

  let items = catProducts;
  if (term) items = items.filter((p) => p.name.toLowerCase().includes(term));
  items = applyProductFilters(items);

  renderCategoryProducts(items, raw);
}

function renderCategoryProducts(items, term) {
  const grid = document.getElementById('tienda-grid');
  const emptyMsg = document.getElementById('tienda-empty');
  const count = document.getElementById('tienda-count');
  const sub = document.getElementById('cat-sub');
  const filtering = activeFilterCount() > 0;
  grid.innerHTML = '';

  setFilterResultCount(items.length);

  sub.textContent = catProducts.length === 0
    ? 'Muy pronto habrá productos aquí.'
    : catProducts.length === 1 ? '1 producto' : `${catProducts.length} productos`;

  if (items.length === 0) {
    count.textContent = '';

    if (catProducts.length === 0) {
      const ask = whatsappUrl(`Hola Caps Tap, ando buscando algo de ${catCurrent.name}. ¿Qué tienen?`);
      emptyMsg.innerHTML = `Estamos preparando productos para ${catCurrent.name}. <a class="empty-link" href="${ask}" target="_blank" rel="noopener">Escríbenos</a> y te ayudamos a encontrar lo que buscas.`;
    } else if (filtering) {
      emptyMsg.innerHTML = 'No hay productos con esos filtros. <a class="empty-link" href="#" data-clear-filters>Limpiar filtros</a>';
    } else {
      const ask = whatsappUrl(`Hola Caps Tap, ando buscando: ${term} (${catCurrent.name}). ¿Lo tienen?`);
      emptyMsg.innerHTML = `No encontramos "${term.replace(/</g, '&lt;')}" en ${catCurrent.name}. <a class="empty-link" href="${ask}" target="_blank" rel="noopener">Escríbenos</a> y lo buscamos por ti.`;
    }

    const clear = emptyMsg.querySelector('[data-clear-filters]');
    if (clear) {
      clear.addEventListener('click', (e) => {
        e.preventDefault();
        resetFilters();
        refreshCategoria();
      });
    }

    emptyMsg.hidden = false;
    return;
  }

  emptyMsg.hidden = true;
  count.textContent = (term || filtering) ? (items.length === 1 ? '1 resultado' : `${items.length} resultados`) : '';
  items.forEach((p) => grid.appendChild(buildProductCard(p, catCurrent.name)));
}

function setupCategoriaSearch() {
  const input = document.getElementById('tienda-search-input');
  const clearBtn = document.getElementById('tienda-search-clear');

  input.addEventListener('input', () => {
    clearBtn.hidden = input.value.trim().length === 0;
    refreshCategoria();
  });

  clearBtn.addEventListener('click', () => {
    input.value = '';
    clearBtn.hidden = true;
    refreshCategoria();
    input.focus();
  });
}

function applyCategoryBanner(url) {
  const head = document.querySelector('.page-head');
  const kicker = head.querySelector('.kicker');
  const title = document.getElementById('cat-title');
  if (!head || head.querySelector('.cat-banner')) return;

  const banner = document.createElement('div');
  banner.className = 'cat-banner';
  head.insertBefore(banner, kicker);
  banner.append(kicker, title);
  head.classList.add('has-image');

  const probe = new Image();
  probe.onload = () => { banner.style.backgroundImage = `url('${url}')`; };
  probe.src = url;
}
