const SUPABASE_TIMEOUT_MS = 2500;

function withTimeout(builder, ms = SUPABASE_TIMEOUT_MS) {
  return Promise.race([
    Promise.resolve(builder),
    new Promise((resolve) => setTimeout(() => resolve({ data: null, error: { message: 'timeout' } }), ms)),
  ]);
}

function formatMoney(amount) {
  return `$${Number(amount).toFixed(2)} MXN`;
}

function getProductImages(product) {
  if (Array.isArray(product.images) && product.images.length > 0) return product.images;
  if (product.image_url) return [product.image_url];
  return [];
}

function hasSalePrice(product) {
  return product.compare_at_price && Number(product.compare_at_price) > Number(product.price);
}

function setupStaticLinks() {
  const greeting = encodeURIComponent('Hola, quiero más información sobre sus productos.');
  const waLink = `https://wa.me/${WHATSAPP_NUMBER}?text=${greeting}`;

  const float = document.getElementById('whatsapp-float');
  if (float) float.href = waLink;

  const cta = document.getElementById('cta-whatsapp');
  if (cta) cta.href = waLink;

  const footerWhatsapp = document.getElementById('footer-whatsapp');
  if (footerWhatsapp) {
    footerWhatsapp.href = `https://wa.me/${WHATSAPP_NUMBER}`;
    footerWhatsapp.textContent = '+' + WHATSAPP_NUMBER.replace(/(\d{2})(\d{3})(\d{3})(\d{4})/, '$1 $2 $3 $4');
  }

  if (CONTACT_EMAIL) {
    const footerEmail = document.getElementById('footer-email');
    if (footerEmail) {
      footerEmail.href = `mailto:${CONTACT_EMAIL}`;
      footerEmail.textContent = CONTACT_EMAIL;
      footerEmail.hidden = false;
    }
  }

  const year = document.getElementById('footer-year');
  if (year) year.textContent = new Date().getFullYear();
}

/* ---------- WHATSAPP FLOTANTE ARRASTRABLE ---------- */

function setupDraggableWhatsApp() {
  const btn = document.getElementById('whatsapp-float');
  if (!btn) return;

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

/* ---------- TARJETA DE PRODUCTO ---------- */

function buildProductCard(product, categoryName) {
  const card = document.createElement('div');
  card.className = 'product-card';

  const cover = getProductImages(product)[0] || '';
  const sale = hasSalePrice(product);
  const pct = sale ? Math.round((1 - Number(product.price) / Number(product.compare_at_price)) * 100) : 0;

  card.innerHTML = `
    <div class="product-img" style="background-image:url('${cover}')">
      ${product.sample ? '<span class="badge-sample">Ejemplo</span>' : ''}
      ${sale ? `<span class="badge-off">-${pct}%</span>` : ''}
    </div>
    <div class="product-info">
      <h3>${product.name}</h3>
      ${sale
        ? `<p class="product-price-row"><span class="product-price">${formatMoney(product.price)}</span><span class="product-price-old">${formatMoney(product.compare_at_price)}</span></p>`
        : `<p class="product-price">${formatMoney(product.price)}</p>`}
    </div>
  `;

  card.addEventListener('click', () => openModal(product, categoryName));

  return card;
}

/* ---------- MODAL DE PRODUCTO ---------- */

let currentModalProduct = null;

function openModal(product, categoryName) {
  currentModalProduct = product;

  const images = getProductImages(product);
  const mainImg = document.getElementById('modal-img');
  mainImg.src = images[0] || '';

  const thumbs = document.getElementById('modal-thumbs');
  thumbs.innerHTML = '';
  if (images.length > 1) {
    thumbs.hidden = false;
    images.forEach((url, idx) => {
      const thumb = document.createElement('button');
      thumb.type = 'button';
      thumb.className = 'modal-thumb' + (idx === 0 ? ' active' : '');
      thumb.style.backgroundImage = `url('${url}')`;
      thumb.addEventListener('click', () => {
        mainImg.src = url;
        thumbs.querySelectorAll('.modal-thumb').forEach((el) => el.classList.remove('active'));
        thumb.classList.add('active');
      });
      thumbs.appendChild(thumb);
    });
  } else {
    thumbs.hidden = true;
  }

  document.getElementById('modal-category').textContent = categoryName || '';
  document.getElementById('modal-name').textContent = product.name;
  document.getElementById('modal-desc').textContent = product.description || '';

  const priceEl = document.getElementById('modal-price');
  if (hasSalePrice(product)) {
    priceEl.innerHTML = `<span class="modal-price-sale">${formatMoney(product.price)}</span> <span class="modal-price-old">${formatMoney(product.compare_at_price)}</span>`;
  } else {
    priceEl.textContent = formatMoney(product.price);
  }

  const msg = `Hola, me interesa este producto:\n*${product.name}*\nPrecio: ${formatMoney(product.price)}`;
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
      image_url: getProductImages(product)[0] || '',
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
  if (!badge) return;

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
        <span>${formatMoney(item.price)}</span>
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

  document.getElementById('cart-total').textContent = formatMoney(total);

  const lines = cart.map((i) => `• ${i.name} x${i.qty} — ${formatMoney(i.price * i.qty)}`).join('\n');
  const msg = `Hola, me interesan estos productos:\n${lines}\n\nTotal: ${formatMoney(total)}`;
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

/* ---------- MENÚ DE CATEGORÍAS (móvil) ---------- */

function renderMobileMenu(categories, onSelect) {
  const list = document.getElementById('mobile-menu-list');
  list.innerHTML = '';

  categories.forEach((cat) => {
    const item = document.createElement('button');
    item.type = 'button';
    item.className = 'mobile-menu-item';
    item.innerHTML = `<span>${cat.name}</span>`;
    item.addEventListener('click', () => {
      closeMobileMenu();
      onSelect(cat);
    });
    list.appendChild(item);
  });
}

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
  const menu = document.getElementById('mobile-menu');
  if (menu) menu.hidden = true;
}

/* ---------- CERRAR CON ESCAPE ---------- */

function setupKeyboardClose() {
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    closeModal();
    closeCart();
    closeMobileMenu();
  });
}
