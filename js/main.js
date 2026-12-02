let usingSampleCategories = false;
let currentCategories = [];

const FEATURED_LIMIT = 10;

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

  renderFeatured(products);
  renderQuickCategories(products);
}

function renderQuickCategories(products) {
  const grid = document.getElementById('quick-grid');
  if (!grid) return;

  const openId = grid.querySelector('.quick-item.open')?.dataset.cat || null;
  grid.innerHTML = '';

  const known = Array.isArray(products);
  const list = known ? products : [];

  currentCategories.forEach((cat) => {
    const items = list.filter((p) => p.category_id === cat.id);
    const featured = items.filter((p) => p.featured);
    const preview = (featured.length ? featured : items).slice(0, FEATURED_LIMIT);
    const withImage = featured.concat(items).find((p) => getProductImages(p).length > 0);
    const cover = withImage ? getProductImages(withImage)[0] : '';

    const item = document.createElement('div');
    item.className = 'quick-item';
    item.dataset.cat = cat.id;

    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'quick-card';
    card.setAttribute('aria-expanded', 'false');

    const bg = document.createElement('span');
    bg.className = 'quick-card-bg';

    const name = document.createElement('span');
    name.className = 'quick-card-name';
    name.textContent = cat.name;

    const meta = document.createElement('span');
    meta.className = 'quick-card-meta';
    meta.textContent = !known ? '\u00a0' : items.length === 0 ? 'Muy pronto' : `${items.length} ${items.length === 1 ? 'producto' : 'productos'}`;

    const chevron = document.createElement('span');
    chevron.className = 'quick-chevron';
    chevron.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>';

    card.append(bg, name, meta, chevron);

    const panel = document.createElement('div');
    panel.className = 'quick-panel';
    const inner = document.createElement('div');
    inner.className = 'quick-panel-inner';
    const body = document.createElement('div');
    body.className = 'quick-panel-body';

    if (!known) {
      body.innerHTML = '<p class="quick-empty">Cargando...</p>';
    } else if (preview.length === 0) {
      const ask = whatsappUrl(`Hola Caps Tap, ¿cuándo tendrán ${cat.name.toLowerCase()}? Me gustaría que me avisen.`);
      body.innerHTML = `<p class="quick-empty">Muy pronto tendremos ${cat.name.toLowerCase()} aquí. <a href="${ask}" target="_blank" rel="noopener">Avísame cuando lleguen</a></p>`;
    } else {
      const title = document.createElement('p');
      title.className = 'quick-panel-title';
      title.textContent = featured.length ? `Destacados de ${cat.name}` : `Lo nuevo en ${cat.name}`;

      const track = document.createElement('div');
      track.className = 'featured-track';
      preview.forEach((p) => {
        const productCard = buildProductCard(p, cat.name);
        productCard.classList.add('in');
        track.appendChild(productCard);
      });

      const more = document.createElement('a');
      more.className = 'cat-block-btn';
      more.href = categoryUrl(cat);
      more.textContent = `Ver todo ${cat.name}`;

      body.append(title, track, more);
    }

    inner.appendChild(body);
    panel.appendChild(inner);
    item.append(card, panel);

    card.addEventListener('click', () => toggleQuickItem(item));

    if (cover) {
      const probe = new Image();
      probe.onload = () => {
        bg.style.backgroundImage = `url('${cover}')`;
        bg.classList.add('loaded');
      };
      probe.src = cover;
    }

    panel.inert = openId !== cat.id;
    if (openId === cat.id) {
      item.classList.add('open');
      card.setAttribute('aria-expanded', 'true');
    }

    observeReveal(item);
    grid.appendChild(item);
  });
}

function toggleQuickItem(item) {
  const grid = document.getElementById('quick-grid');
  const willOpen = !item.classList.contains('open');

  grid.querySelectorAll('.quick-item.open').forEach((other) => {
    other.classList.remove('open');
    other.querySelector('.quick-card').setAttribute('aria-expanded', 'false');
    other.querySelector('.quick-panel').inert = true;
  });

  if (!willOpen) return;

  item.classList.add('open');
  item.querySelector('.quick-card').setAttribute('aria-expanded', 'true');
  item.querySelector('.quick-panel').inert = false;
  const track = item.querySelector('.featured-track');
  if (track) track.scrollLeft = 0;

  setTimeout(() => {
    const rect = item.getBoundingClientRect();
    if (rect.top < 70 || rect.top > window.innerHeight * 0.45) {
      window.scrollBy({ top: rect.top - 84, behavior: 'smooth' });
    }
  }, 120);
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
