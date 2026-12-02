let usingSampleCategories = false;
let currentCategories = [];

const FEATURED_LIMIT = 10;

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

  setupFeaturedCarousel();

  await loadCategories();
  await loadShowcase();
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

  renderMobileMenu(currentCategories);
}

function categoryNameForId(id) {
  const cat = currentCategories.find((c) => c.id === id);
  return cat ? cat.name : '';
}

async function loadShowcase() {
  let products = [];

  if (usingSampleCategories) {
    products = SAMPLE_PRODUCTS.filter((p) => p.in_stock);
  } else {
    const { data, error } = await withTimeout(
      supabaseClient.from('products').select('*').eq('in_stock', true).order('sort_order', { ascending: true })
    );
    products = (!error && data) ? data : [];
  }

  renderFeatured(products);
  renderCategoryTiles(products);
}

function renderFeatured(products) {
  const section = document.getElementById('destacados');
  const track = document.getElementById('featured-track');

  const featured = products.filter((p) => p.featured);
  const items = (featured.length ? featured : products).slice(0, FEATURED_LIMIT);

  if (items.length === 0) {
    section.hidden = true;
    return;
  }

  track.innerHTML = '';
  items.forEach((p) => track.appendChild(buildProductCard(p, categoryNameForId(p.category_id))));
  section.hidden = false;
  track.scrollLeft = 0;
  updateFeaturedControls();
}

function setupFeaturedCarousel() {
  const track = document.getElementById('featured-track');
  const prev = document.querySelector('.featured-arrow.prev');
  const next = document.querySelector('.featured-arrow.next');

  track.addEventListener('scroll', updateFeaturedControls, { passive: true });
  window.addEventListener('resize', updateFeaturedControls);

  const step = () => Math.max(track.clientWidth * 0.8, 200);
  prev.addEventListener('click', () => track.scrollBy({ left: -step(), behavior: 'smooth' }));
  next.addEventListener('click', () => track.scrollBy({ left: step(), behavior: 'smooth' }));
}

function updateFeaturedControls() {
  const track = document.getElementById('featured-track');
  const bar = document.getElementById('featured-progress');
  const prev = document.querySelector('.featured-arrow.prev');
  const next = document.querySelector('.featured-arrow.next');
  if (!track || !bar) return;

  const max = track.scrollWidth - track.clientWidth;
  const visible = track.scrollWidth > 0 ? Math.min(1, track.clientWidth / track.scrollWidth) : 1;
  const ratio = max > 0 ? track.scrollLeft / max : 0;

  bar.style.width = `${Math.max(visible * 100, 12)}%`;
  bar.style.left = `${ratio * (100 - parseFloat(bar.style.width))}%`;

  prev.disabled = track.scrollLeft <= 4;
  next.disabled = max <= 4 || track.scrollLeft >= max - 4;
}

function buildCategoryTile(href, name, meta, cover) {
  const tile = document.createElement('a');
  tile.className = 'cat-tile';
  tile.href = href;

  const img = document.createElement('div');
  img.className = 'cat-tile-img' + (cover ? '' : ' no-image');
  img.innerHTML = '<div class="product-img-bg"></div>';

  const title = document.createElement('span');
  title.className = 'cat-tile-name';
  title.textContent = name;

  const sub = document.createElement('span');
  sub.className = 'cat-tile-meta';
  sub.textContent = meta;

  const btn = document.createElement('span');
  btn.className = 'cat-tile-btn';
  btn.textContent = 'Explorar';

  tile.append(img, title, sub, btn);

  if (cover) {
    const bg = img.querySelector('.product-img-bg');
    const probe = new Image();
    probe.onload = () => {
      bg.style.backgroundImage = `url('${cover}')`;
      bg.classList.add('loaded');
    };
    probe.onerror = () => img.classList.add('no-image');
    probe.src = cover;
  }

  observeReveal(tile);
  return tile;
}

function renderCategoryTiles(products) {
  const grid = document.getElementById('category-grid');
  grid.innerHTML = '';

  if (currentCategories.length === 0) {
    grid.innerHTML = '<p class="cat-empty">Estamos preparando la tienda. Vuelve muy pronto.</p>';
    return;
  }

  const coverOf = (list) => {
    const withImage = list.find((p) => getProductImages(p).length > 0);
    return withImage ? getProductImages(withImage)[0] : '';
  };

  const entries = currentCategories.map((cat, index) => {
    const items = products.filter((p) => p.category_id === cat.id);
    const featured = items.filter((p) => p.featured);
    return {
      cat,
      index,
      total: items.length,
      featuredCount: featured.length,
      cover: coverOf(featured.concat(items)),
    };
  });

  entries.sort((a, b) => (b.featuredCount - a.featuredCount) || (a.index - b.index));

  const allFeatured = products.filter((p) => p.featured);
  const countLabel = (n) => (n === 0 ? 'Muy pronto' : `${n} ${n === 1 ? 'producto' : 'productos'}`);

  grid.appendChild(buildCategoryTile('tienda.html', 'Todo lo disponible', countLabel(products.length), coverOf(allFeatured.concat(products))));

  entries.forEach(({ cat, total, cover }) => {
    grid.appendChild(buildCategoryTile(categoryUrl(cat), cat.name, countLabel(total), cover));
  });
}
