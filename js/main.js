let usingSampleCategories = false;
let currentCategories = [];
let currentModalProduct = null;

const SUPABASE_TIMEOUT_MS = 2500;

function withTimeout(builder, ms = SUPABASE_TIMEOUT_MS) {
  return Promise.race([
    Promise.resolve(builder),
    new Promise((resolve) => setTimeout(() => resolve({ data: null, error: { message: 'timeout' } }), ms)),
  ]);
}

document.addEventListener('DOMContentLoaded', init);

async function init() {
  setupStaticLinks();
  setupDraggableWhatsApp();
  setupModal();
  setupMobileMenu();
  setupSearch();
  setupCart();
  setupKeyboardClose();
  await loadCategories();
  await loadFeatured();
}

function setupStaticLinks() {
  const greeting = encodeURIComponent('Hola, quiero más información sobre sus productos.');
  const waLink = `https://wa.me/${WHATSAPP_NUMBER}?text=${greeting}`;

  document.getElementById('whatsapp-float').href = waLink;
  document.getElementById('cta-whatsapp').href = waLink;

  const footerWhatsapp = document.getElementById('footer-whatsapp');
  footerWhatsapp.href = `https://wa.me/${WHATSAPP_NUMBER}`;
  footerWhatsapp.textContent = '+' + WHATSAPP_NUMBER.replace(/(\d{2})(\d{3})(\d{3})(\d{4})/, '$1 $2 $3 $4');

  if (CONTACT_EMAIL) {
    const footerEmail = document.getElementById('footer-email');
    footerEmail.href = `mailto:${CONTACT_EMAIL}`;
    footerEmail.textContent = CONTACT_EMAIL;
    footerEmail.hidden = false;
  }

  document.getElementById('footer-year').textContent = new Date().getFullYear();
}

/* ---------- WHATSAPP FLOTANTE ARRASTRABLE ---------- */

function setupDraggableWhatsApp() {
  const btn = document.getElementById('whatsapp-float');
  const size = 58;
  const margin = 20;

  function placeBottomRight() {
    btn.style.left = Math.max(4, window.innerWidth - size - margin) + 'px';
    btn.style.top = Math.max(4, window.innerHeight - size - margin) + 'px';
  }

  placeBottomRight();
  window.addEventListener('resize', placeBottomRight);

  let dragging = false;
  let moved = false;
  let startX = 0;
  let startY = 0;
  let startLeft = 0;
  let startTop = 0;

  btn.addEventListener('pointerdown', (e) => {
    dragging = true;
    moved = false;
    startX = e.clientX;
    startY = e.clientY;
    const rect = btn.getBoundingClientRect();
    startLeft = rect.left;
    startTop = rect.top;
    btn.setPointerCapture(e.pointerId);
  });

  btn.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) moved = true;

    let newLeft = startLeft + dx;
    let newTop = startTop + dy;
    newLeft = Math.max(4, Math.min(window.innerWidth - size - 4, newLeft));
    newTop = Math.max(4, Math.min(window.innerHeight - size - 4, newTop));

    btn.style.left = newLeft + 'px';
    btn.style.top = newTop + 'px';
  });

  btn.addEventListener('pointerup', () => {
    dragging = false;
  });

  btn.addEventListener('click', (e) => {
    if (moved) {
      e.preventDefault();
      moved = false;
    }
  });
}

/* ---------- CATEGORÍAS ---------- */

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
  grid.innerHTML = '';

  categories.forEach((cat) => {
    const btn = document.createElement('button');
    btn.className = 'category-card';
    btn.type = 'button';
    btn.dataset.id = cat.id;
    btn.innerHTML = `
      <span class="cat-icon">${getIconSvg(cat.icon)}</span>
      <span class="cat-label">${cat.name}</span>
    `;
    btn.addEventListener('click', () => selectCategory(cat, btn));
    grid.appendChild(btn);
  });
}

function renderMobileMenu(categories) {
  const list = document.getElementById('mobile-menu-list');
  list.innerHTML = '';

  categories.forEach((cat) => {
    const item = document.createElement('button');
    item.type = 'button';
    item.className = 'mobile-menu-item';
    item.innerHTML = `
      <span class="cat-icon">${getIconSvg(cat.icon)}</span>
      <span>${cat.name}</span>
    `;
    item.addEventListener('click', () => {
      closeMobileMenu();
      const cardBtn = document.querySelector(`.category-card[data-id="${cat.id}"]`);
      if (cardBtn) selectCategory(cat, cardBtn);
    });
    list.appendChild(item);
  });
}

function categoryNameForId(id) {
  const cat = currentCategories.find((c) => c.id === id);
  return cat ? cat.name : '';
}

async function selectCategory(cat, btnEl) {
  document.querySelectorAll('.category-card').forEach((b) => b.classList.remove('active'));
  if (btnEl) btnEl.classList.add('active');

  document.getElementById('productos-title').textContent = cat.name;

  const grid = document.getElementById('products-grid');
  const emptyMsg = document.getElementById('products-empty');
  grid.innerHTML = '<p class="loading-msg">Cargando...</p>';
  emptyMsg.hidden = true;
  emptyMsg.textContent = 'Todavía no hay productos en esta categoría.';

  let items = [];

  if (usingSampleCategories) {
    items = SAMPLE_PRODUCTS.filter((p) => p.category_id === cat.id && p.in_stock);
  } else {
    const { data, error } = await withTimeout(
      supabaseClient
        .from('products')
        .select('*')
        .eq('category_id', cat.id)
        .eq('in_stock', true)
        .order('sort_order', { ascending: true })
    );
    items = (!error && data) ? data : [];
  }

  grid.innerHTML = '';

  if (items.length === 0) {
    emptyMsg.hidden = false;
  } else {
    items.forEach((p) => grid.appendChild(buildProductCard(p, cat.name)));
  }

  document.getElementById('productos').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

/* ---------- PRODUCTOS ---------- */

function buildProductCard(product, categoryName) {
  const card = document.createElement('div');
  card.className = 'product-card';
  card.innerHTML = `
    <div class="product-img" style="background-image:url('${product.image_url || ''}')">
      <button class="quick-add" type="button" aria-label="Agregar al carrito">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>
      </button>
      ${product.sample ? '<span class="badge-sample">Ejemplo</span>' : ''}
    </div>
    <div class="product-info">
      <h3>${product.name}</h3>
      <p class="product-price">$${Number(product.price).toFixed(2)} MXN</p>
    </div>
  `;

  card.addEventListener('click', () => openModal(product, categoryName));

  card.querySelector('.quick-add').addEventListener('click', (e) => {
    e.stopPropagation();
    addToCart(product);
    const quickBtn = e.currentTarget;
    quickBtn.classList.add('added');
    setTimeout(() => quickBtn.classList.remove('added'), 700);
  });

  return card;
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

/* ---------- BÚSQUEDA ---------- */

function setupSearch() {
  const bar = document.getElementById('search-bar');
  const toggle = document.getElementById('search-toggle');
  const closeBtn = document.getElementById('search-close');
  const input = document.getElementById('search-input');

  toggle.addEventListener('click', () => {
    bar.hidden = !bar.hidden;
    if (!bar.hidden) input.focus();
  });

  closeBtn.addEventListener('click', () => {
    bar.hidden = true;
    input.value = '';
  });

  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') performSearch(input.value);
  });
}

async function performSearch(term) {
  term = term.trim();
  if (!term) return;

  document.querySelectorAll('.category-card').forEach((b) => b.classList.remove('active'));
  document.getElementById('productos-title').textContent = `Resultados para "${term}"`;

  const grid = document.getElementById('products-grid');
  const emptyMsg = document.getElementById('products-empty');
  grid.innerHTML = '<p class="loading-msg">Buscando...</p>';
  emptyMsg.hidden = true;

  let items = [];

  if (usingSampleCategories) {
    const lower = term.toLowerCase();
    items = SAMPLE_PRODUCTS.filter((p) => p.in_stock && p.name.toLowerCase().includes(lower));
  } else {
    const { data, error } = await withTimeout(
      supabaseClient
        .from('products')
        .select('*')
        .eq('in_stock', true)
        .ilike('name', `%${term}%`)
        .order('sort_order', { ascending: true })
    );
    items = (!error && data) ? data : [];
  }

  grid.innerHTML = '';

  if (items.length === 0) {
    emptyMsg.textContent = 'No encontramos productos con ese nombre.';
    emptyMsg.hidden = false;
  } else {
    items.forEach((p) => grid.appendChild(buildProductCard(p, categoryNameForId(p.category_id))));
  }

  document.getElementById('productos').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

/* ---------- MENÚ MÓVIL ---------- */

function setupMobileMenu() {
  const toggle = document.getElementById('menu-toggle');
  const menu = document.getElementById('mobile-menu');

  toggle.addEventListener('click', (e) => {
    e.stopPropagation();
    menu.hidden = !menu.hidden;
  });

  document.addEventListener('click', (e) => {
    const header = document.querySelector('.site-header');
    if (!menu.hidden && !header.contains(e.target)) {
      closeMobileMenu();
    }
  });
}

function closeMobileMenu() {
  document.getElementById('mobile-menu').hidden = true;
}

/* ---------- MODAL DE PRODUCTO ---------- */

function openModal(product, categoryName) {
  currentModalProduct = product;

  document.getElementById('modal-img').src = product.image_url || '';
  document.getElementById('modal-category').textContent = categoryName || '';
  document.getElementById('modal-name').textContent = product.name;
  document.getElementById('modal-price').textContent = `$${Number(product.price).toFixed(2)} MXN`;
  document.getElementById('modal-desc').textContent = product.description || '';

  const msg = `Hola, me interesa este producto:\n*${product.name}*\nPrecio: $${Number(product.price).toFixed(2)} MXN`;
  document.getElementById('modal-whatsapp-btn').href = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(msg)}`;

  document.getElementById('product-modal').classList.add('open');
  document.body.style.overflow = 'hidden';
}

function closeModal() {
  document.getElementById('product-modal').classList.remove('open');
  if (!document.getElementById('cart-modal').classList.contains('open')) {
    document.body.style.overflow = '';
  }
  currentModalProduct = null;
}

function setupModal() {
  document.querySelector('#product-modal .modal-backdrop').addEventListener('click', closeModal);
  document.querySelector('#product-modal .modal-close').addEventListener('click', closeModal);

  document.getElementById('modal-add-cart').addEventListener('click', () => {
    if (!currentModalProduct) return;
    addToCart(currentModalProduct);
    const btn = document.getElementById('modal-add-cart');
    btn.textContent = 'Agregado al carrito';
    btn.disabled = true;
    setTimeout(() => {
      btn.textContent = 'Agregar al carrito';
      btn.disabled = false;
    }, 1200);
  });
}

/* ---------- CARRITO ---------- */

const CART_KEY = 'caps_tap_cart';

function getCart() {
  try {
    return JSON.parse(localStorage.getItem(CART_KEY)) || [];
  } catch (e) {
    return [];
  }
}

function saveCart(cart) {
  localStorage.setItem(CART_KEY, JSON.stringify(cart));
  updateCartBadge();
}

function addToCart(product) {
  const cart = getCart();
  const existing = cart.find((i) => i.id === product.id);

  if (existing) {
    existing.qty += 1;
  } else {
    cart.push({
      id: product.id,
      name: product.name,
      price: Number(product.price),
      image_url: product.image_url || '',
      qty: 1,
    });
  }

  saveCart(cart);
}

function removeFromCart(id) {
  saveCart(getCart().filter((i) => i.id !== id));
  renderCart();
}

function changeQty(id, delta) {
  const cart = getCart();
  const item = cart.find((i) => i.id === id);
  if (!item) return;

  item.qty += delta;

  if (item.qty <= 0) {
    saveCart(cart.filter((i) => i.id !== id));
  } else {
    saveCart(cart);
  }

  renderCart();
}

function updateCartBadge() {
  const cart = getCart();
  const count = cart.reduce((sum, i) => sum + i.qty, 0);
  const badge = document.getElementById('cart-count');

  if (count > 0) {
    badge.textContent = count;
    badge.hidden = false;
  } else {
    badge.hidden = true;
  }
}

function renderCart() {
  const cart = getCart();
  const list = document.getElementById('cart-items');
  const emptyMsg = document.getElementById('cart-empty');
  const summary = document.getElementById('cart-summary');

  list.innerHTML = '';

  if (cart.length === 0) {
    emptyMsg.hidden = false;
    summary.hidden = true;
    return;
  }

  emptyMsg.hidden = true;
  summary.hidden = false;

  let total = 0;

  cart.forEach((item) => {
    total += item.price * item.qty;

    const row = document.createElement('div');
    row.className = 'cart-item';
    row.innerHTML = `
      <div class="cart-item-img" style="background-image:url('${item.image_url}')"></div>
      <div class="cart-item-info">
        <strong>${item.name}</strong>
        <span>$${item.price.toFixed(2)} MXN</span>
        <div class="qty-control">
          <button class="qty-btn" type="button" data-action="dec">-</button>
          <span>${item.qty}</span>
          <button class="qty-btn" type="button" data-action="inc">+</button>
        </div>
      </div>
      <button class="cart-remove" type="button" aria-label="Quitar">&times;</button>
    `;

    row.querySelector('[data-action="dec"]').addEventListener('click', () => changeQty(item.id, -1));
    row.querySelector('[data-action="inc"]').addEventListener('click', () => changeQty(item.id, 1));
    row.querySelector('.cart-remove').addEventListener('click', () => removeFromCart(item.id));

    list.appendChild(row);
  });

  document.getElementById('cart-total').textContent = `$${total.toFixed(2)} MXN`;

  const lines = cart.map((i) => `• ${i.name} x${i.qty} — $${(i.price * i.qty).toFixed(2)} MXN`).join('\n');
  const msg = `Hola, me interesan estos productos:\n${lines}\n\nTotal: $${total.toFixed(2)} MXN`;
  document.getElementById('cart-whatsapp-btn').href = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(msg)}`;
}

function openCart() {
  renderCart();
  document.getElementById('cart-modal').classList.add('open');
  document.body.style.overflow = 'hidden';
}

function closeCart() {
  document.getElementById('cart-modal').classList.remove('open');
  if (!document.getElementById('product-modal').classList.contains('open')) {
    document.body.style.overflow = '';
  }
}

function setupCart() {
  document.getElementById('cart-toggle').addEventListener('click', openCart);
  document.getElementById('cart-close').addEventListener('click', closeCart);
  document.querySelector('#cart-modal .modal-backdrop').addEventListener('click', closeCart);

  document.getElementById('cart-clear').addEventListener('click', () => {
    if (confirm('¿Vaciar el carrito?')) {
      saveCart([]);
      renderCart();
    }
  });

  updateCartBadge();
}

/* ---------- CERRAR CON ESCAPE ---------- */

function setupKeyboardClose() {
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    closeModal();
    closeCart();
    closeMobileMenu();
    document.getElementById('search-bar').hidden = true;
  });
}
