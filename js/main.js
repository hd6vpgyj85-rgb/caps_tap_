let usingSampleCategories = false;
let currentCategories = [];

const PREVIEW_COUNT = 3;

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

  renderSkeletons(document.getElementById('category-grid'), 3);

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

  const entries = currentCategories.map((cat, index) => {
    const items = products.filter((p) => p.category_id === cat.id);
    const featured = items.filter((p) => p.featured);
    const rest = items.filter((p) => !p.featured);
    return {
      cat,
      index,
      total: items.length,
      featuredCount: featured.length,
      preview: featured.concat(rest).slice(0, PREVIEW_COUNT),
    };
  });

  entries.sort((a, b) => (b.featuredCount - a.featuredCount) || (a.index - b.index));

  renderShowcase(entries);
}

function buildMiniProduct(product, categoryName) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'mini-product';
  btn.setAttribute('aria-label', `Ver ${product.name}`);

  const cover = getProductImages(product)[0] || '';
  const sale = hasSalePrice(product);
  const pct = sale ? Math.round((1 - Number(product.price) / Number(product.compare_at_price)) * 100) : 0;
  const tag = isSoldOut(product)
    ? '<span class="mini-tag soldout">Agotado</span>'
    : (sale ? `<span class="mini-tag">-${pct}%</span>` : '');

  const name = document.createElement('span');
  name.className = 'mini-name';
  name.textContent = product.name;

  const price = document.createElement('span');
  price.className = 'mini-price';
  price.textContent = formatMoney(product.price);

  const img = document.createElement('div');
  img.className = 'mini-img' + (cover ? '' : ' no-image');
  img.innerHTML = `<div class="product-img-bg"></div>${tag}`;

  btn.append(img, name, price);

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

  btn.addEventListener('click', () => openModal(product, categoryName));

  return btn;
}

function renderShowcase(entries) {
  const grid = document.getElementById('category-grid');
  grid.innerHTML = '';

  if (entries.length === 0) {
    grid.innerHTML = '<p class="cat-empty">Estamos preparando la tienda. Vuelve muy pronto.</p>';
    return;
  }

  entries.forEach(({ cat, total, preview }) => {
    const card = document.createElement('article');
    card.className = 'cat-card';

    const head = document.createElement('a');
    head.className = 'cat-card-head';
    head.href = categoryUrl(cat);

    const title = document.createElement('h3');
    title.textContent = cat.name;

    const meta = document.createElement('span');
    meta.className = 'cat-card-meta';
    meta.textContent = total === 0
      ? 'Muy pronto'
      : `${total} ${total === 1 ? 'producto' : 'productos'} · Ver todo →`;

    head.append(title, meta);
    card.appendChild(head);

    if (preview.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'cat-empty';
      empty.textContent = 'Estamos preparando esta categoría.';
      card.appendChild(empty);
    } else {
      const row = document.createElement('div');
      row.className = 'cat-preview';
      preview.forEach((p) => row.appendChild(buildMiniProduct(p, cat.name)));
      card.appendChild(row);
    }

    observeReveal(card);
    grid.appendChild(card);
  });
}
