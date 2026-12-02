let usingSampleCategories = false;
let currentCategories = [];

const FEATURED_LIMIT = 10;
const PREVIEW_COUNT = 4;

document.addEventListener('DOMContentLoaded', init);

async function init() {
  const sharedId = new URLSearchParams(window.location.search).get('p');
  if (sharedId) {
    window.location.replace(`tienda.html?p=${encodeURIComponent(sharedId)}`);
    return;
  }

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
  renderQuickCategories(null);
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
  renderMarquee(currentCategories);
}

function renderMarquee(categories) {
  const track = document.getElementById('marquee-track');
  if (!track || categories.length === 0) return;

  const words = categories.map((c) => c.name).concat('Pedidos por WhatsApp');
  const html = words.map((w) => `<span class="marquee-item"></span>`).join('');
  const groupHtml = `<div class="marquee-group">${html}${html}</div>`;
  track.innerHTML = groupHtml + groupHtml;

  const items = track.querySelectorAll('.marquee-item');
  items.forEach((el, i) => { el.textContent = words[i % words.length]; });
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

  renderQuickCategories(products);
  renderFeatured(products);
  renderCategoryTiles(products);
}

function renderQuickCategories(products) {
  const grid = document.getElementById('quick-grid');
  if (!grid) return;
  grid.innerHTML = '';

  const known = Array.isArray(products);
  const list = known ? products : [];

  currentCategories.forEach((cat) => {
    const items = list.filter((p) => p.category_id === cat.id);
    const featured = items.filter((p) => p.featured);
    const withImage = featured.concat(items).find((p) => getProductImages(p).length > 0);
    const cover = withImage ? getProductImages(withImage)[0] : '';

    const card = document.createElement('a');
    card.className = 'quick-card';
    card.href = categoryUrl(cat);

    const bg = document.createElement('span');
    bg.className = 'quick-card-bg';

    const name = document.createElement('span');
    name.className = 'quick-card-name';
    name.textContent = cat.name;

    const meta = document.createElement('span');
    meta.className = 'quick-card-meta';
    meta.textContent = !known ? '\u00a0' : items.length === 0 ? 'Muy pronto' : `${items.length} ${items.length === 1 ? 'producto' : 'productos'} · Ver todo`;

    card.append(bg, name, meta);

    if (cover) {
      const probe = new Image();
      probe.onload = () => {
        bg.style.backgroundImage = `url('${cover}')`;
        bg.classList.add('loaded');
      };
      probe.src = cover;
    }

    observeReveal(card);
    grid.appendChild(card);
  });
}

function renderFeatured(products) {
  const section = document.getElementById('destacados');
  const track = document.getElementById('featured-track');

  const featured = products.filter((p) => p.featured);
  const items = (featured.length ? featured : products).slice(0, FEATURED_LIMIT);

  const divider = document.getElementById('featured-divider');

  if (items.length === 0) {
    section.hidden = true;
    if (divider) divider.hidden = true;
    return;
  }

  if (divider) divider.hidden = false;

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

function buildExampleProducts(cat) {
  const prices = [299, 349, 399, 449];
  return prices.map((price, i) => ({
    id: `example-${cat.id}-${i}`,
    name: `${cat.name} de ejemplo ${i + 1}`,
    description: 'Producto de ejemplo. Muy pronto tendremos aquí los modelos reales de esta categoría.',
    price,
    compare_at_price: null,
    stock: null,
    brand: 'Caps Tap',
    sizes: [],
    images: [],
    category_id: cat.id,
    featured: false,
    in_stock: true,
    sort_order: i,
    sample: true,
  }));
}

function renderCategoryTiles(products) {
  const grid = document.getElementById('category-grid');
  grid.innerHTML = '';

  const entries = currentCategories
    .map((cat, index) => {
      const items = products.filter((p) => p.category_id === cat.id);
      const featured = items.filter((p) => p.featured);
      const rest = items.filter((p) => !p.featured);
      return {
        cat,
        index,
        total: items.length,
        featuredCount: featured.length,
        preview: items.length ? featured.concat(rest).slice(0, PREVIEW_COUNT) : buildExampleProducts(cat),
      };
    });

  if (entries.length === 0) {
    grid.innerHTML = '<p class="cat-empty">Estamos preparando la tienda. Vuelve muy pronto.</p>';
    return;
  }

  entries.sort((a, b) => ((b.total > 0) - (a.total > 0)) || (b.featuredCount - a.featuredCount) || (a.index - b.index));

  entries.forEach(({ cat, total, preview }) => {
    const block = document.createElement('div');
    block.className = 'cat-block';

    const head = document.createElement('a');
    head.className = 'cat-block-head';
    head.href = categoryUrl(cat);

    const title = document.createElement('h3');
    title.textContent = cat.name;

    const count = document.createElement('span');
    count.textContent = total === 0 ? 'Muy pronto' : `${total} ${total === 1 ? 'producto' : 'productos'}`;

    head.append(title, count);

    const row = document.createElement('div');
    row.className = 'cat-preview-grid';
    preview.forEach((p) => row.appendChild(buildProductCard(p, cat.name)));

    const more = document.createElement('a');
    more.className = 'cat-block-btn';
    more.href = categoryUrl(cat);
    more.textContent = `Ver todo ${cat.name}`;

    block.append(head, row, more);
    grid.appendChild(block);
  });
}
