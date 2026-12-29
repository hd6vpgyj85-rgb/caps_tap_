let usingSampleCategories = false;
let currentCategories = [];

const FEATURED_LIMIT = 10;
const HOME_FEATURED_LIMIT = 8;
const EXAMPLE_SLOTS = 4;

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
  setupHeroBackground();
  setupReferences();
  loadReferences();

  await loadCategories();
  renderQuickCategories(null);
  await loadShowcase();
}

const HERO_DEFAULT = { image_url: 'assets/hero-tapachula.jpg', x: 50, y: 38, zoom: 1, shade: 1 };
const HERO_CACHE_KEY = 'caps_tap_hero';
let heroState = null;
let heroToken = 0;

function normalizeHero(value) {
  if (value && typeof value === 'object' && value.none) return { none: true };
  if (!value || typeof value !== 'object' || !value.image_url) return { ...HERO_DEFAULT };
  const num = (v, d, min, max) => (Number.isFinite(Number(v)) ? Math.min(max, Math.max(min, Number(v))) : d);
  return {
    image_url: String(value.image_url),
    x: num(value.x, 50, 0, 100),
    y: num(value.y, 50, 0, 100),
    zoom: num(value.zoom, 1, 1, 3),
    shade: num(value.shade, 1, 0, 2.5),
  };
}

function layoutHero() {
  const bg = document.getElementById('hero-bg');
  if (!bg || !heroState) return;
  const { cfg, iw, ih } = heroState;
  const w = bg.offsetWidth;
  const h = bg.offsetHeight;
  if (!w || !h) return;
  const scale = Math.max(w / iw, h / ih) * cfg.zoom;
  bg.style.backgroundSize = `${Math.ceil(iw * scale)}px ${Math.ceil(ih * scale)}px`;
  bg.style.backgroundPosition = `${cfg.x}% ${cfg.y}%`;
}

function applyHero(cfg) {
  const bg = document.getElementById('hero-bg');
  if (!bg) return;
  const token = ++heroToken;
  const hero = bg.closest('.hero');

  if (cfg.none) {
    heroState = null;
    bg.classList.remove('loaded');
    bg.style.backgroundImage = 'none';
    hero.classList.add('no-image');
    return;
  }

  hero.classList.remove('no-image');
  const probe = new Image();
  probe.onload = () => {
    if (token !== heroToken) return;
    heroState = { cfg, iw: probe.naturalWidth, ih: probe.naturalHeight };
    bg.style.backgroundImage = `url("${cfg.image_url}")`;
    bg.closest('.hero').style.setProperty('--hero-shade', String(cfg.shade));
    layoutHero();
    bg.classList.add('loaded');
  };
  probe.onerror = () => {
    if (token === heroToken && cfg.image_url !== HERO_DEFAULT.image_url) applyHero({ ...HERO_DEFAULT });
  };
  probe.src = cfg.image_url;
}

const HERO_MOBILE_QUERY = window.matchMedia('(max-width: 767px)');
let heroSettings = null;

function normalizeHeroSettings(value) {
  if (value && typeof value === 'object' && (value.desktop || value.mobile)) {
    return { desktop: normalizeHero(value.desktop), mobile: normalizeHero(value.mobile || value.desktop) };
  }
  const one = normalizeHero(value);
  return { desktop: one, mobile: { ...one } };
}

function applyHeroForDevice() {
  if (!heroSettings) return;
  applyHero(HERO_MOBILE_QUERY.matches ? heroSettings.mobile : heroSettings.desktop);
}

async function setupHeroBackground() {
  if (!document.getElementById('hero-bg')) return;
  window.addEventListener('resize', layoutHero);
  if (HERO_MOBILE_QUERY.addEventListener) HERO_MOBILE_QUERY.addEventListener('change', applyHeroForDevice);
  else if (HERO_MOBILE_QUERY.addListener) HERO_MOBILE_QUERY.addListener(applyHeroForDevice);

  let cached = null;
  try { cached = JSON.parse(localStorage.getItem(HERO_CACHE_KEY)); } catch (e) { cached = null; }
  const cachedSettings = cached ? normalizeHeroSettings(cached) : null;
  if (cachedSettings) {
    heroSettings = cachedSettings;
    applyHeroForDevice();
  }

  const { data, error } = await withTimeout(
    supabaseClient.from('site_settings').select('value').eq('key', 'hero').limit(1),
    4000
  );

  let settings;
  if (error) {
    settings = cachedSettings || normalizeHeroSettings(null);
  } else {
    const row = Array.isArray(data) ? data[0] : data;
    settings = normalizeHeroSettings(row && row.value);
    try { localStorage.setItem(HERO_CACHE_KEY, JSON.stringify(settings)); } catch (e) {}
  }

  const changed = !cachedSettings || JSON.stringify(cachedSettings) !== JSON.stringify(settings);
  heroSettings = settings;
  if (changed) applyHeroForDevice();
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
    const real = featured.concat(items.filter((p) => !p.featured)).slice(0, FEATURED_LIMIT);
    const preview = real.concat(buildExampleProducts(cat).slice(0, Math.max(0, EXAMPLE_SLOTS - real.length)));
    const withImage = featured.concat(items).find((p) => getProductImages(p).length > 0);
    const cover = cat.image_url || (withImage ? getProductImages(withImage)[0] : '');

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
    } else {
      const title = document.createElement('p');
      title.className = 'quick-panel-title';
      title.textContent = featured.length ? `Destacados de ${cat.name}` : (items.length ? `Lo nuevo en ${cat.name}` : `Muy pronto en ${cat.name}`);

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

      if (items.length === 0) {
        const ask = whatsappUrl(`Hola Caps Tap, ¿cuándo tendrán ${cat.name.toLowerCase()}? Me gustaría que me avisen.`);
        const note = document.createElement('p');
        note.className = 'quick-empty';
        note.innerHTML = `Estos son de ejemplo. <a href="${ask}" target="_blank" rel="noopener">Avísame cuando lleguen</a>`;
        body.appendChild(note);
      }
    }

    inner.appendChild(body);
    panel.appendChild(inner);
    item.append(card, panel);

    card.addEventListener('click', () => toggleQuickItem(item));

    if (cover) {
      whenNearViewport(card, () => {
        const probe = new Image();
        probe.onload = () => {
          bg.style.backgroundImage = `url('${cover}')`;
          bg.classList.add('loaded');
        };
        probe.src = cover;
      });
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

function discountPercent(product) {
  if (!hasSalePrice(product)) return 0;
  return 1 - Number(product.price) / Number(product.compare_at_price);
}

function createdTime(product) {
  const t = product.created_at ? new Date(product.created_at).getTime() : NaN;
  return Number.isFinite(t) ? t : 0;
}

function orderFeatured(products) {
  const byNewest = products.slice().sort((a, b) => createdTime(b) - createdTime(a) || (a.sort_order || 0) - (b.sort_order || 0));

  let best = null;
  products.forEach((p) => {
    if (isSoldOut(p) || discountPercent(p) <= 0) return;
    if (!best) {
      best = p;
      return;
    }
    const diff = discountPercent(p) - discountPercent(best);
    const savedP = Number(p.compare_at_price) - Number(p.price);
    const savedBest = Number(best.compare_at_price) - Number(best.price);
    if (diff > 0.0001 || (Math.abs(diff) <= 0.0001 && (savedP > savedBest || (savedP === savedBest && createdTime(p) > createdTime(best))))) best = p;
  });

  const rest = byNewest.filter((p) => p !== best && !isSoldOut(p)).concat(byNewest.filter((p) => p !== best && isSoldOut(p)));
  return { best, list: (best ? [best] : []).concat(rest).slice(0, HOME_FEATURED_LIMIT) };
}

function renderFeatured(products) {
  const section = document.getElementById('destacados');
  const track = document.getElementById('featured-track');

  const { best, list: real } = orderFeatured(products);
  const examples = buildExampleProducts({ id: 'destacados', name: 'Producto' }).slice(0, Math.max(0, EXAMPLE_SLOTS - real.length));
  const items = real.concat(examples);

  const divider = document.getElementById('featured-divider');
  if (divider) divider.hidden = false;

  track.innerHTML = '';
  items.forEach((p) => {
    const card = buildProductCard(p, p.sample ? '' : categoryNameForId(p.category_id));
    if (best && p === best) {
      card.classList.add('is-best-deal');
      const media = card.querySelector('.product-img');
      const newBadge = media.querySelector('.badge-new');
      if (newBadge) newBadge.remove();
      const badge = document.createElement('span');
      badge.className = 'badge-best';
      badge.textContent = 'Mejor descuento';
      media.appendChild(badge);
    }
    track.appendChild(card);
  });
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

const REFERENCES_FALLBACK = [1, 2, 3, 4].map((n) => ({
  id: `ref-default-${n}`,
  image_url: `assets/referencias/referencia-${n}.jpg`,
  caption: '',
}));
let references = [];
let refViewerIndex = 0;
let refViewerPrevOverflow = '';
let refViewerReturnFocus = null;

async function loadReferences() {
  let list = REFERENCES_FALLBACK;
  try {
    const { data, error } = await withTimeout(
      supabaseClient
        .from('testimonials')
        .select('id, image_url, caption, sort_order, created_at')
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: false }),
      4000
    );
    if (!error && Array.isArray(data)) list = data.filter((r) => r && r.image_url);
  } catch (e) {
    list = REFERENCES_FALLBACK;
  }
  renderReferences(list);
}

function renderReferences(list) {
  references = list.slice();
  const section = document.getElementById('referencias');
  const divider = document.getElementById('refs-divider');
  const track = document.getElementById('refs-track');
  if (!section || !track) return;

  track.innerHTML = '';
  section.hidden = list.length === 0;
  if (divider) divider.hidden = list.length === 0;

  list.forEach((ref, index) => {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'ref-card';
    card.setAttribute('aria-label', ref.caption ? `Ver referencia: ${ref.caption}` : `Ver referencia ${index + 1}`);

    const img = document.createElement('img');
    img.alt = ref.caption || `Referencia de cliente ${index + 1}`;
    img.loading = 'lazy';
    img.decoding = 'async';
    img.addEventListener('load', () => img.classList.add('loaded'));
    img.addEventListener('error', () => {
      card.remove();
      references = references.filter((r) => r !== ref);
      const section = document.getElementById('referencias');
      if (!references.length) {
        section.hidden = true;
        if (divider) divider.hidden = true;
      }
      updateRefsControls();
    });
    img.src = ref.image_url;
    if (img.complete && img.naturalWidth) img.classList.add('loaded');
    card.appendChild(img);

    if (ref.caption) {
      const caption = document.createElement('span');
      caption.className = 'ref-caption';
      caption.textContent = ref.caption;
      card.appendChild(caption);
    }

    card.addEventListener('click', () => openRefViewer(references.indexOf(ref)));
    track.appendChild(card);
  });

  track.scrollLeft = 0;
  updateRefsControls();
}

function setupReferences() {
  const track = document.getElementById('refs-track');
  const viewer = document.getElementById('ref-viewer');
  if (!track || !viewer) return;

  const prev = document.querySelector('.refs-arrow.prev');
  const next = document.querySelector('.refs-arrow.next');
  const step = () => Math.max(track.clientWidth * 0.8, 200);
  prev.addEventListener('click', () => track.scrollBy({ left: -step(), behavior: 'smooth' }));
  next.addEventListener('click', () => track.scrollBy({ left: step(), behavior: 'smooth' }));
  track.addEventListener('scroll', updateRefsControls, { passive: true });
  window.addEventListener('resize', updateRefsControls);

  viewer.querySelector('.ref-viewer-close').addEventListener('click', closeRefViewer);
  viewer.querySelector('.ref-viewer-nav.prev').addEventListener('click', () => stepRefViewer(-1));
  viewer.querySelector('.ref-viewer-nav.next').addEventListener('click', () => stepRefViewer(1));
  viewer.addEventListener('click', (e) => {
    if (e.target === viewer || e.target.classList.contains('ref-viewer-figure')) closeRefViewer();
  });

  let startX = null;
  let startY = null;
  viewer.addEventListener('touchstart', (e) => {
    if (e.touches.length !== 1) return;
    startX = e.touches[0].clientX;
    startY = e.touches[0].clientY;
  }, { passive: true });
  viewer.addEventListener('touchend', (e) => {
    if (startX === null) return;
    const dx = e.changedTouches[0].clientX - startX;
    const dy = e.changedTouches[0].clientY - startY;
    startX = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) stepRefViewer(dx < 0 ? 1 : -1);
    else if (dy > 90 && Math.abs(dy) > Math.abs(dx) * 1.5) closeRefViewer();
  });

  document.addEventListener('keydown', (e) => {
    if (viewer.hidden || viewer.classList.contains('closing')) return;
    if (e.key === 'Escape') {
      e.stopPropagation();
      closeRefViewer();
    } else if (e.key === 'ArrowLeft') {
      stepRefViewer(-1);
    } else if (e.key === 'ArrowRight') {
      stepRefViewer(1);
    }
  }, true);
}

function updateRefsControls() {
  const track = document.getElementById('refs-track');
  const prev = document.querySelector('.refs-arrow.prev');
  const next = document.querySelector('.refs-arrow.next');
  if (!track || !prev || !next) return;
  const max = track.scrollWidth - track.clientWidth;
  prev.disabled = track.scrollLeft <= 4;
  next.disabled = max <= 4 || track.scrollLeft >= max - 4;
}

function showRefAt(index) {
  const total = references.length;
  if (!total) return;
  refViewerIndex = (index + total) % total;
  const ref = references[refViewerIndex];
  const img = document.getElementById('ref-viewer-img');
  img.style.animation = 'none';
  void img.offsetWidth;
  img.style.animation = '';
  img.src = ref.image_url;
  img.alt = ref.caption || `Referencia de cliente ${refViewerIndex + 1}`;
  document.getElementById('ref-viewer-caption').textContent = ref.caption || '';
  document.getElementById('ref-viewer-count').textContent = total > 1 ? `${refViewerIndex + 1} / ${total}` : '';

  [1, -1].forEach((d) => {
    const near = references[(refViewerIndex + d + total) % total];
    if (near) new Image().src = near.image_url;
  });
}

function openRefViewer(index) {
  const viewer = document.getElementById('ref-viewer');
  if (!viewer || !references.length) return;
  const single = references.length < 2;
  viewer.querySelectorAll('.ref-viewer-nav').forEach((btn) => { btn.hidden = single; });
  refViewerReturnFocus = document.activeElement;
  showRefAt(index);
  viewer.classList.remove('closing');
  viewer.hidden = false;
  refViewerPrevOverflow = document.body.style.overflow;
  document.body.style.overflow = 'hidden';
  viewer.querySelector('.ref-viewer-close').focus({ preventScroll: true });
}

function stepRefViewer(delta) {
  const viewer = document.getElementById('ref-viewer');
  if (!viewer || viewer.hidden || references.length < 2) return;
  showRefAt(refViewerIndex + delta);
}

function closeRefViewer() {
  const viewer = document.getElementById('ref-viewer');
  if (!viewer || viewer.hidden || viewer.classList.contains('closing')) return;

  const finish = () => {
    viewer.hidden = true;
    viewer.classList.remove('closing');
    document.body.style.overflow = refViewerPrevOverflow;
    if (refViewerReturnFocus && refViewerReturnFocus.focus) refViewerReturnFocus.focus({ preventScroll: true });
    refViewerReturnFocus = null;
  };

  if (prefersReducedMotion()) {
    finish();
    return;
  }
  viewer.classList.add('closing');
  setTimeout(finish, 200);
}
