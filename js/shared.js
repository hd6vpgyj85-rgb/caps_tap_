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

const lazyImageObserver = 'IntersectionObserver' in window
  ? new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      lazyImageObserver.unobserve(entry.target);
      const load = entry.target.lazyLoad;
      entry.target.lazyLoad = null;
      if (load) load();
    });
  }, { rootMargin: '300px 300px' })
  : null;

function whenNearViewport(el, load) {
  if (!lazyImageObserver || !el) {
    load();
    return;
  }
  el.lazyLoad = load;
  lazyImageObserver.observe(el);
}

function getProductImages(product) {
  if (Array.isArray(product.images) && product.images.length > 0) return product.images;
  if (product.image_url) return [product.image_url];
  return [];
}

function hasSalePrice(product) {
  return product.compare_at_price && Number(product.compare_at_price) > Number(product.price);
}

function whatsappUrl(text) {
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`;
}

/* ---------- DETALLES: avisos, animaciones, carga ---------- */

function prefersReducedMotion() {
  return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function restartClass(el, cls) {
  if (!el) return;
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
  const done = (e) => {
    if (e.target !== el) return;
    el.classList.remove(cls);
    el.removeEventListener('animationend', done);
  };
  el.addEventListener('animationend', done);
}

function burstFrom(el, palette, count = 16) {
  if (!el || prefersReducedMotion() || !el.animate) return;

  const rect = el.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;

  for (let i = 0; i < count; i += 1) {
    const dot = document.createElement('span');
    const size = 6 + Math.random() * 7;
    const round = Math.random() > 0.4;
    Object.assign(dot.style, {
      position: 'fixed',
      left: `${cx - size / 2}px`,
      top: `${cy - size / 2}px`,
      width: `${size}px`,
      height: `${round ? size : size * 0.55}px`,
      borderRadius: round ? '50%' : '2px',
      background: palette[i % palette.length],
      pointerEvents: 'none',
      zIndex: 9999,
    });
    document.body.appendChild(dot);

    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.6;
    const dist = Math.max(rect.width, rect.height) * 0.35 + 30 + Math.random() * 50;
    const dx = Math.cos(angle) * dist;
    const dy = Math.sin(angle) * dist * 0.8 - 18;
    const spin = (Math.random() - 0.5) * 540;

    dot.animate([
      { transform: 'translate(0,0) scale(0.4) rotate(0deg)', opacity: 1 },
      { transform: `translate(${dx * 0.85}px, ${dy * 0.85}px) scale(1.1) rotate(${spin * 0.7}deg)`, opacity: 1, offset: 0.55 },
      { transform: `translate(${dx}px, ${dy + 26}px) scale(0.6) rotate(${spin}deg)`, opacity: 0 },
    ], { duration: 750 + Math.random() * 250, easing: 'cubic-bezier(.2,.7,.3,1)' }).onfinish = () => dot.remove();
  }
}

function ringsFrom(el, color) {
  if (!el || prefersReducedMotion() || !el.animate) return;

  const rect = el.getBoundingClientRect();
  [0, 140].forEach((delay) => {
    const ring = document.createElement('span');
    Object.assign(ring.style, {
      position: 'fixed',
      left: `${rect.left}px`,
      top: `${rect.top}px`,
      width: `${rect.width}px`,
      height: `${rect.height}px`,
      borderRadius: `${Math.min(rect.height / 2, 999)}px`,
      border: `2px solid ${color}`,
      pointerEvents: 'none',
      zIndex: 9998,
    });
    document.body.appendChild(ring);
    ring.animate([
      { transform: 'scale(1)', opacity: 0.85 },
      { transform: 'scale(1.18, 1.6)', opacity: 0 },
    ], { duration: 650, delay, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'backwards' }).onfinish = () => ring.remove();
  });
}

function flyToCart(fromEl, imageUrl, done) {
  const target = document.getElementById('cart-toggle');
  if (!fromEl || !target || prefersReducedMotion() || !fromEl.animate) {
    done();
    return;
  }

  const start = fromEl.getBoundingClientRect();
  const end = target.getBoundingClientRect();
  const size = 54;
  const sx = start.left + start.width / 2 - size / 2;
  const sy = start.top + start.height / 2 - size / 2;
  const ex = end.left + end.width / 2 - size / 2;
  const ey = end.top + end.height / 2 - size / 2;

  const blob = document.createElement('span');
  Object.assign(blob.style, {
    position: 'fixed',
    left: `${sx}px`,
    top: `${sy}px`,
    width: `${size}px`,
    height: `${size}px`,
    borderRadius: '50%',
    border: '2px solid #e8d3a3',
    background: imageUrl ? `#1e1e1e url('${imageUrl}') center / cover` : 'radial-gradient(circle at 35% 30%, #f3e2b8, #c9a876)',
    boxShadow: '0 10px 26px rgba(0,0,0,0.55)',
    pointerEvents: 'none',
    zIndex: 10000,
  });
  document.body.appendChild(blob);

  const dx = ex - sx;
  const dy = ey - sy;
  const lift = Math.min(160, Math.abs(dy) * 0.35 + 60);

  const anim = blob.animate([
    { transform: 'translate(0,0) scale(0.3)', opacity: 0 },
    { transform: 'translate(0,-16px) scale(1.15)', opacity: 1, offset: 0.16 },
    { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - lift}px) scale(0.85) rotate(-12deg)`, opacity: 1, offset: 0.58 },
    { transform: `translate(${dx}px, ${dy}px) scale(0.22) rotate(8deg)`, opacity: 0.9 },
  ], { duration: 820, easing: 'cubic-bezier(.45,.05,.4,1)' });

  anim.onfinish = () => {
    blob.remove();
    restartClass(target, 'cart-wiggle');
    burstFrom(target, ['#e8d3a3', '#c9a876', '#3fb97f', '#f4f1ea'], 10);
    done();
  };
}

function setupWhatsappLove() {
  document.addEventListener('click', (e) => {
    const link = e.target.closest && e.target.closest('a[href^="https://wa.me/"]');
    if (!link || e.defaultPrevented) return;

    restartClass(link, 'wa-boing');
    ringsFrom(link, 'rgba(37,211,102,0.9)');
    burstFrom(link, ['#25d366', '#7ff0a8', '#ffffff', '#e8d3a3'], 14);

    const touch = window.matchMedia && window.matchMedia('(hover: none)').matches;
    if (!touch || prefersReducedMotion() || e.metaKey || e.ctrlKey) return;

    e.preventDefault();
    const href = link.href;
    setTimeout(() => { window.location.href = href; }, 480);
  });
}

document.addEventListener('DOMContentLoaded', setupWhatsappLove);

/* ---------- CÓMO COMPRAR ---------- */

let buyGuideReturnFocus = null;
let buyGuidePrevOverflow = '';
let buyGuideCloseTimer = null;

function ensureBuyGuide() {
  let guide = document.getElementById('buy-guide');
  if (guide) return guide;

  const waIcon = '<svg viewBox="0 0 24 24"><path d="M17.5 14.4c-.3-.1-1.7-.9-2-1-.3-.1-.5-.1-.7.1-.2.3-.8 1-.9 1.2-.2.2-.3.2-.6.1-.3-.1-1.3-.5-2.4-1.5-.9-.8-1.5-1.8-1.6-2.1-.2-.3 0-.5.1-.6.1-.1.3-.3.4-.5.1-.1.2-.3.3-.5.1-.2 0-.4 0-.5C10 9 9.4 7.6 9.1 7c-.2-.5-.4-.4-.6-.4h-.5c-.2 0-.5.1-.7.3-.3.3-1 1-1 2.4s1 2.8 1.2 3c.1.2 2 3 4.8 4.3.7.3 1.2.5 1.6.6.7.2 1.3.2 1.8.1.5-.1 1.7-.7 1.9-1.3.2-.7.2-1.2.2-1.3-.1-.1-.3-.2-.6-.3z"/><path d="M12 2a10 10 0 00-8.5 15.3L2 22l4.8-1.3A10 10 0 1012 2zm0 18.2c-1.6 0-3.1-.4-4.4-1.2l-.3-.2-3.1.8.8-3-.2-.3A8.2 8.2 0 1120.2 12 8.2 8.2 0 0112 20.2z"/></svg>';
  const icon = (path) => `<span class="guide-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${path}</svg></span>`;

  guide = document.createElement('div');
  guide.id = 'buy-guide';
  guide.className = 'guide';
  guide.hidden = true;
  guide.setAttribute('role', 'dialog');
  guide.setAttribute('aria-modal', 'true');
  guide.setAttribute('aria-labelledby', 'guide-title');
  guide.innerHTML = `
    <div class="guide-backdrop"></div>
    <div class="guide-card">
      <button type="button" class="guide-close" aria-label="Cerrar">&times;</button>
      <div class="guide-scroll">
        <span class="guide-eyebrow" id="guide-eyebrow">Así de fácil</span>
        <h3 id="guide-title">¿Cómo comprar?</h3>
        <ol class="guide-steps">
          <li><span class="guide-num">1</span><div><strong>Elige lo que te guste</strong><p>Escoge tu producto y tu talla. Si quieres varios, júntalos en el carrito.</p></div></li>
          <li><span class="guide-num">2</span><div><strong>Mándanos un mensaje</strong><p>Toca el botón de WhatsApp y nos llega tu mensaje con los modelos que te gustaron.</p></div></li>
          <li><span class="guide-num">3</span><div><strong>Acordamos la entrega</strong><p>Dentro de WhatsApp nos ponemos de acuerdo para la entrega o el envío de tu producto.</p></div></li>
        </ol>
        <div class="guide-section">
          <h4>Entregas y envíos</h4>
          <ul class="guide-list">
            <li>${icon('<path d="M12 21s-7-6.1-7-11.5a7 7 0 0114 0C19 14.9 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>')}<div><span class="guide-row"><strong>Entrega personal en Tapachula</strong><span class="guide-tag">Sin costo extra</span></span><p>Parque Miguel Hidalgo y Plaza Galerías.</p></div></li>
            <li>${icon('<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>')}<div><strong>Envíos a domicilio</strong><p>Costo extra según el domicilio.</p></div></li>
            <li>${icon('<path d="M3 7h11v9H3z"/><path d="M14 10h4l3 3v3h-7"/><circle cx="7" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/>')}<div><strong>Envíos a todo México</strong><span class="guide-carriers"><span>Estafeta</span><span>DHL</span></span></div></li>
            <li>${icon('<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3a14 14 0 010 18a14 14 0 010-18z"/>')}<div><strong>Envíos a Estados Unidos</strong><span class="guide-carriers"><span>DHL</span></span></div></li>
          </ul>
        </div>
        <div class="guide-section">
          <h4>Antes de pedir</h4>
          <ul class="guide-rules">
            <li>No hay devoluciones.</li>
            <li>Los cambios dependen del producto.</li>
            <li>Si dejas un apartado, ese dinero ya no se regresa.</li>
            <li>No tenemos tienda física: vendemos únicamente por esta página, con entregas y envíos.</li>
          </ul>
        </div>
      </div>
      <div class="guide-footer">
        <p class="guide-agree">Al continuar aceptas estas condiciones.</p>
        <a id="guide-continue" class="btn-whatsapp-big btn-block" href="#" target="_blank" rel="noopener">${waIcon}Continuar a WhatsApp</a>
        <button type="button" class="guide-ok" id="guide-ok">Volver</button>
      </div>
    </div>
  `;
  document.body.appendChild(guide);

  guide.querySelector('.guide-backdrop').addEventListener('click', closeBuyGuide);
  guide.querySelector('.guide-close').addEventListener('click', closeBuyGuide);
  guide.querySelector('#guide-ok').addEventListener('click', closeBuyGuide);
  guide.querySelector('#guide-continue').addEventListener('click', () => {
    setTimeout(closeBuyGuide, 520);
  });

  return guide;
}

function openBuyGuide(whatsappHref) {
  const guide = ensureBuyGuide();
  const buying = Boolean(whatsappHref);

  clearTimeout(buyGuideCloseTimer);
  guide.classList.remove('closing');
  guide.classList.toggle('info', !buying);
  guide.querySelector('#guide-eyebrow').textContent = buying ? 'Antes de continuar' : 'Así de fácil';
  guide.querySelector('#guide-ok').textContent = buying ? 'Volver' : 'Entendido';
  guide.querySelector('#guide-continue').href = buying ? whatsappHref : '#';
  guide.querySelector('.guide-scroll').scrollTop = 0;

  if (guide.hidden) {
    buyGuideReturnFocus = document.activeElement;
    buyGuidePrevOverflow = document.body.style.overflow;
  }
  guide.hidden = false;
  document.body.style.overflow = 'hidden';

  requestAnimationFrame(() => {
    const target = buying ? guide.querySelector('#guide-continue') : guide.querySelector('.guide-close');
    target.focus({ preventScroll: true });
  });
}

function isBuyGuideOpen() {
  const guide = document.getElementById('buy-guide');
  return !!guide && !guide.hidden && !guide.classList.contains('closing');
}

function closeBuyGuide() {
  const guide = document.getElementById('buy-guide');
  if (!guide || guide.hidden || guide.classList.contains('closing')) return;

  const finish = () => {
    guide.hidden = true;
    guide.classList.remove('closing');
    document.body.style.overflow = buyGuidePrevOverflow;
    if (buyGuideReturnFocus && buyGuideReturnFocus.focus) buyGuideReturnFocus.focus({ preventScroll: true });
    buyGuideReturnFocus = null;
  };

  if (prefersReducedMotion()) {
    finish();
    return;
  }
  guide.classList.add('closing');
  buyGuideCloseTimer = setTimeout(finish, 240);
}

document.addEventListener('click', (e) => {
  if (!e.target.closest) return;

  const info = e.target.closest('[data-buy-guide]');
  if (info) {
    e.preventDefault();
    openBuyGuide(null);
    return;
  }

  const buy = e.target.closest('#modal-whatsapp-btn, #cart-whatsapp-btn');
  if (!buy || !buy.href || buy.getAttribute('href') === '#') return;

  e.preventDefault();
  e.stopPropagation();
  openBuyGuide(buy.href);
}, true);

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && isBuyGuideOpen()) {
    e.stopImmediatePropagation();
    closeBuyGuide();
  }
}, true);

let toastTimer = null;

function showToast(message) {
  let toast = document.getElementById('toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'toast';
    toast.className = 'toast';
    toast.setAttribute('role', 'status');
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2200);
}

let revealObserver = null;

function observeReveal(el) {
  el.classList.add('reveal');

  if (!('IntersectionObserver' in window)) {
    el.classList.add('in');
    return;
  }

  if (!revealObserver) {
    revealObserver = new IntersectionObserver((entries) => {
      entries.filter((e) => e.isIntersecting).forEach((entry, i) => {
        const target = entry.target;
        const delay = Math.min(i, 8) * 70;
        target.style.transitionDelay = delay + 'ms';
        target.classList.add('in');
        revealObserver.unobserve(target);
        setTimeout(() => {
          target.classList.remove('reveal', 'in');
          target.style.transitionDelay = '';
        }, 900 + delay);
      });
    }, { threshold: 0.12 });
  }

  revealObserver.observe(el);
}

function setupReveal() {
  document.querySelectorAll('[data-reveal]').forEach(observeReveal);
}

function renderSkeletons(container, count = 4) {
  container.innerHTML = Array.from({ length: count }, () => `
    <div class="skeleton-card">
      <div class="skeleton-img"></div>
      <div class="skeleton-line"></div>
      <div class="skeleton-line short"></div>
    </div>
  `).join('');
}

function setupHeaderScroll() {
  const header = document.querySelector('.site-header');
  if (!header) return;

  const update = () => header.classList.toggle('scrolled', window.scrollY > 8);
  update();
  window.addEventListener('scroll', update, { passive: true });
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

function isNewProduct(product) {
  if (!product.created_at) return false;
  const created = new Date(product.created_at).getTime();
  if (Number.isNaN(created)) return false;
  return Date.now() - created < 14 * 24 * 60 * 60 * 1000;
}

function isExampleProduct(product) {
  return !!product && (product.sample || /^(sample|example)-/.test(String(product.id)));
}

function buildProductCard(product, categoryName) {
  const card = document.createElement('div');
  card.className = 'product-card';

  const cover = getProductImages(product)[0] || '';
  const sale = hasSalePrice(product);
  const pct = sale ? Math.round((1 - Number(product.price) / Number(product.compare_at_price)) * 100) : 0;

  const stock = product.stock === null || product.stock === undefined ? null : Number(product.stock);
  const fewLeft = stock !== null && stock > 0 && stock <= 3;

  card.innerHTML = `
    <div class="product-img${cover ? '' : ' no-image'}">
      <div class="product-img-bg"></div>
      ${product.sample ? '<span class="badge-sample">Ejemplo</span>' : (isNewProduct(product) ? '<span class="badge-new">Nuevo</span>' : '')}
      ${isSoldOut(product) ? '<span class="badge-soldout">Agotado</span>' : (sale ? `<span class="badge-off">-${pct}%</span>` : '')}
    </div>
    <div class="product-info">
      <h3>${product.name}</h3>
      ${sale
        ? `<p class="product-price-row"><span class="product-price">${formatMoney(product.price)}</span><span class="product-price-old">${formatMoney(product.compare_at_price)}</span></p>`
        : `<p class="product-price">${formatMoney(product.price)}</p>`}
      ${fewLeft ? `<span class="product-hint">${stock === 1 ? 'Última pieza' : 'Últimas piezas'}</span>` : ''}
    </div>
  `;

  if (cover) {
    const bg = card.querySelector('.product-img-bg');
    whenNearViewport(card, () => {
      const probe = new Image();
      probe.onload = () => {
        bg.style.backgroundImage = `url('${cover}')`;
        bg.classList.add('loaded');
      };
      probe.onerror = () => card.querySelector('.product-img').classList.add('no-image');
      probe.src = cover;
    });
  }

  card.tabIndex = 0;
  card.setAttribute('role', 'button');
  card.setAttribute('aria-label', `Ver ${product.name}`);
  card.addEventListener('click', () => openModal(product, categoryName));
  card.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      openModal(product, categoryName);
    }
  });

  observeReveal(card);

  return card;
}

/* ---------- MODAL DE PRODUCTO ---------- */

let currentModalProduct = null;
let selectedSize = null;
let modalImages = [];
let modalIndex = 0;

function isSoldOut(product) {
  return product.stock !== null && product.stock !== undefined && Number(product.stock) <= 0;
}

function goToModalImage(index, instant = false) {
  const track = document.getElementById('modal-track');
  if (modalImages.length === 0) return;

  const target = Math.max(0, Math.min(modalImages.length - 1, index));
  track.scrollTo({ left: target * track.clientWidth, behavior: instant ? 'auto' : 'smooth' });
}

function syncModalIndex() {
  const track = document.getElementById('modal-track');
  if (!track.clientWidth || modalImages.length === 0) return;

  modalIndex = Math.max(0, Math.min(modalImages.length - 1, Math.round(track.scrollLeft / track.clientWidth)));

  document.querySelectorAll('#modal-thumbs .modal-thumb').forEach((el, idx) => {
    el.classList.toggle('active', idx === modalIndex);
  });
  document.getElementById('modal-count').textContent = `${modalIndex + 1} / ${modalImages.length}`;
  document.getElementById('modal-prev').disabled = modalIndex === 0;
  document.getElementById('modal-next').disabled = modalIndex === modalImages.length - 1;
}

function resetAddButton() {
  const btn = document.getElementById('modal-add-cart');
  const product = currentModalProduct;
  const soldOut = product && isSoldOut(product);
  const example = isExampleProduct(product);
  btn.classList.remove('added');
  btn.disabled = !!soldOut || example;
  if (example) btn.textContent = 'Producto de ejemplo';
  else if (soldOut) btn.textContent = 'Agotado por ahora';
  else btn.textContent = selectedSize ? `Agregar talla ${selectedSize}` : 'Agregar al carrito';
}

function modalSizes() {
  const product = currentModalProduct;
  return product && Array.isArray(product.sizes) ? product.sizes : [];
}

function updateModalWhatsapp() {
  const product = currentModalProduct;
  if (!product) return;

  let msg;
  if (isExampleProduct(product)) {
    msg = 'Hola Caps Tap, vi su página y me interesa ver qué modelos tienen disponibles.';
  } else if (isSoldOut(product)) {
    msg = `Hola Caps Tap, me interesa este producto que vi agotado:\n*${product.name}*${selectedSize ? `\nTalla: ${selectedSize}` : ''}\n¿Cuándo vuelve a estar disponible?`;
  } else {
    msg = `Hola Caps Tap, me interesa este producto:\n*${product.name}*${selectedSize ? `\nTalla: ${selectedSize}` : ''}\nPrecio: ${formatMoney(product.price)}\n¿Lo tienen disponible?`;
  }
  document.getElementById('modal-whatsapp-btn').href = whatsappUrl(msg);
}

function selectModalSize(size) {
  selectedSize = selectedSize === size ? null : size;
  document.querySelectorAll('#modal-sizes .size-chip').forEach((chip) => {
    const active = chip.dataset.size === selectedSize;
    chip.classList.toggle('active', active);
    chip.setAttribute('aria-pressed', active ? 'true' : 'false');
  });
  resetAddButton();
  updateModalWhatsapp();
}

function productLink(product) {
  const url = new URL('tienda.html', window.location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('p', product.id);
  return url.toString();
}

function isShopPage() {
  return /\/tienda(\.html)?$/.test(window.location.pathname);
}

function syncProductUrl(product) {
  if (!isShopPage() || !window.history.replaceState) return;

  const url = new URL(window.location.href);
  if (product) url.searchParams.set('p', product.id);
  else url.searchParams.delete('p');
  window.history.replaceState(null, '', url.toString());
}

async function shareCurrentProduct() {
  const product = currentModalProduct;
  if (!product) return;

  const link = productLink(product);

  if (navigator.share) {
    try {
      await navigator.share({ title: `${product.name} | Caps Tap`, url: link });
      return;
    } catch (err) {
      if (err && err.name === 'AbortError') return;
    }
  }

  let copied = false;
  try {
    await navigator.clipboard.writeText(link);
    copied = true;
  } catch (err) {
    const field = document.createElement('textarea');
    field.value = link;
    field.style.position = 'fixed';
    field.style.opacity = '0';
    document.body.appendChild(field);
    field.select();
    try { copied = document.execCommand('copy'); } catch (e) { copied = false; }
    field.remove();
  }

  showToast(copied ? 'Enlace copiado' : link);
}

function openProductFromUrl(products, categoryNameFor) {
  const id = new URLSearchParams(window.location.search).get('p');
  if (!id) return;

  const product = products.find((p) => String(p.id) === id);
  if (product) {
    openModal(product, categoryNameFor ? categoryNameFor(product.category_id) : '');
  } else {
    showToast('Ese producto ya no está disponible');
    syncProductUrl(null);
  }
}

function openModal(product, categoryName) {
  currentModalProduct = product;
  selectedSize = null;

  const images = getProductImages(product);
  modalImages = images;
  modalIndex = 0;

  const media = document.getElementById('modal-media');
  const track = document.getElementById('modal-track');
  media.classList.toggle('no-image', images.length === 0);
  track.innerHTML = images
    .map((url) => `<img class="modal-slide" src="${url}" alt="${product.name.replace(/"/g, '&quot;')}" draggable="false">`)
    .join('');
  track.scrollLeft = 0;

  document.getElementById('modal-expand').hidden = images.length === 0;
  const multiple = images.length > 1;
  document.getElementById('modal-prev').hidden = !multiple;
  document.getElementById('modal-next').hidden = !multiple;
  document.getElementById('modal-count').hidden = !multiple;

  const thumbs = document.getElementById('modal-thumbs');
  thumbs.innerHTML = '';
  thumbs.hidden = !multiple;
  if (multiple) {
    images.forEach((url, idx) => {
      const thumb = document.createElement('button');
      thumb.type = 'button';
      thumb.className = 'modal-thumb' + (idx === 0 ? ' active' : '');
      thumb.style.backgroundImage = `url('${url}')`;
      thumb.setAttribute('aria-label', `Ver foto ${idx + 1}`);
      thumb.addEventListener('click', () => goToModalImage(idx));
      thumbs.appendChild(thumb);
    });
  }

  document.getElementById('modal-category').textContent = [categoryName, product.brand].filter(Boolean).join(' · ');
  document.getElementById('modal-name').textContent = product.name;
  document.getElementById('modal-desc').textContent = product.description || '';

  const priceEl = document.getElementById('modal-price');
  if (hasSalePrice(product)) {
    const saved = Number(product.compare_at_price) - Number(product.price);
    priceEl.innerHTML = `<span class="modal-price-sale">${formatMoney(product.price)}</span> <span class="modal-price-old">${formatMoney(product.compare_at_price)}</span><span class="modal-save">Ahorras ${formatMoney(saved)}</span>`;
  } else {
    priceEl.textContent = formatMoney(product.price);
  }

  const sizesEl = document.getElementById('modal-sizes');
  const sizes = Array.isArray(product.sizes) ? product.sizes : [];
  sizesEl.hidden = sizes.length === 0;
  sizesEl.innerHTML = '';
  if (sizes.length) {
    const label = document.createElement('span');
    label.className = 'modal-sizes-label';
    label.textContent = isSoldOut(product) || isExampleProduct(product) ? 'Tallas' : 'Elige tu talla';
    sizesEl.appendChild(label);

    sizes.forEach((size) => {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'size-chip selectable';
      chip.dataset.size = size;
      chip.textContent = size;
      chip.setAttribute('aria-pressed', 'false');
      chip.addEventListener('click', () => selectModalSize(size));
      sizesEl.appendChild(chip);
    });
  }

  const notes = [];
  if (isSoldOut(product)) {
    notes.push('Se agotó por ahora. Escríbenos y te avisamos cuando regrese.');
  } else if (product.stock !== null && product.stock !== undefined && Number(product.stock) <= 3) {
    notes.push(Number(product.stock) === 1 ? 'Queda solo 1 pieza.' : `Quedan solo ${product.stock} piezas.`);
  }
  const noteEl = document.getElementById('modal-note');
  noteEl.hidden = notes.length === 0;
  noteEl.textContent = notes.join(' ');

  if (isExampleProduct(product)) {
    notes.length = 0;
    notes.push('Este es un producto de ejemplo. Muy pronto verás aquí los modelos reales.');
    noteEl.hidden = false;
    noteEl.textContent = notes.join(' ');
  }

  updateModalWhatsapp();
  resetAddButton();

  const shareBtn = document.getElementById('modal-share');
  if (shareBtn) shareBtn.hidden = String(product.id).startsWith('example-');

  syncProductUrl(product);

  document.getElementById('product-modal').classList.add('open');
  document.body.style.overflow = 'hidden';
  requestAnimationFrame(syncModalIndex);
}

/* ---------- VISOR DE FOTOS (pantalla completa) ---------- */

let lightboxIndex = 0;

function ensureLightbox() {
  let box = document.getElementById('lightbox');
  if (box) return box;

  const chevL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>';
  const chevR = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg>';

  box = document.createElement('div');
  box.id = 'lightbox';
  box.className = 'lightbox';
  box.hidden = true;
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-modal', 'true');
  box.setAttribute('aria-label', 'Fotos del producto');
  box.innerHTML = `
    <div id="lightbox-track" class="lightbox-track"></div>
    <button type="button" class="lightbox-close" aria-label="Cerrar">&times;</button>
    <button type="button" id="lightbox-prev" class="lightbox-arrow prev" aria-label="Foto anterior">${chevL}</button>
    <button type="button" id="lightbox-next" class="lightbox-arrow next" aria-label="Foto siguiente">${chevR}</button>
    <span id="lightbox-count" class="lightbox-count"></span>
  `;
  document.body.appendChild(box);

  box.querySelector('#lightbox-track').addEventListener('scroll', syncLightbox, { passive: true });
  box.querySelector('.lightbox-close').addEventListener('click', closeLightbox);
  box.querySelector('#lightbox-prev').addEventListener('click', () => goToLightboxImage(lightboxIndex - 1));
  box.querySelector('#lightbox-next').addEventListener('click', () => goToLightboxImage(lightboxIndex + 1));

  return box;
}

function goToLightboxImage(index, instant = false) {
  const track = document.getElementById('lightbox-track');
  const target = Math.max(0, Math.min(modalImages.length - 1, index));
  track.scrollTo({ left: target * track.clientWidth, behavior: instant ? 'auto' : 'smooth' });
}

function syncLightbox() {
  const track = document.getElementById('lightbox-track');
  if (!track || !track.clientWidth) return;

  lightboxIndex = Math.max(0, Math.min(modalImages.length - 1, Math.round(track.scrollLeft / track.clientWidth)));
  document.getElementById('lightbox-count').textContent = `${lightboxIndex + 1} / ${modalImages.length}`;
  document.getElementById('lightbox-prev').disabled = lightboxIndex === 0;
  document.getElementById('lightbox-next').disabled = lightboxIndex === modalImages.length - 1;
}

function openLightbox(index) {
  if (modalImages.length === 0) return;

  const box = ensureLightbox();
  const multiple = modalImages.length > 1;
  const name = currentModalProduct ? currentModalProduct.name.replace(/"/g, '&quot;') : '';

  document.getElementById('lightbox-track').innerHTML = modalImages
    .map((url) => `<img class="lightbox-slide" src="${url}" alt="${name}" draggable="false">`)
    .join('');
  document.getElementById('lightbox-prev').hidden = !multiple;
  document.getElementById('lightbox-next').hidden = !multiple;
  document.getElementById('lightbox-count').hidden = !multiple;

  box.hidden = false;
  lightboxIndex = index;
  goToLightboxImage(index, true);
  syncLightbox();
}

function isLightboxOpen() {
  const box = document.getElementById('lightbox');
  return !!box && !box.hidden;
}

function closeLightbox() {
  const box = document.getElementById('lightbox');
  if (!box || box.hidden) return;

  box.hidden = true;
  goToModalImage(lightboxIndex, true);
}

function closeModal() {
  document.getElementById('product-modal').classList.remove('open');
  if (!document.getElementById('cart-modal').classList.contains('open')) {
    document.body.style.overflow = '';
  }
  currentModalProduct = null;
  selectedSize = null;
  syncProductUrl(null);
}

function setupModal() {
  const shareBtn = document.getElementById('modal-share');
  if (shareBtn) shareBtn.addEventListener('click', shareCurrentProduct);

  document.querySelector('#product-modal .modal-backdrop').addEventListener('click', closeModal);
  document.querySelector('#product-modal .modal-close').addEventListener('click', closeModal);

  document.getElementById('modal-track').addEventListener('scroll', syncModalIndex, { passive: true });

  document.getElementById('modal-track').addEventListener('click', (e) => {
    if (e.target.classList.contains('modal-slide')) openLightbox(modalIndex);
  });
  document.getElementById('modal-expand').addEventListener('click', () => openLightbox(modalIndex));
  document.getElementById('modal-prev').addEventListener('click', () => goToModalImage(modalIndex - 1));
  document.getElementById('modal-next').addEventListener('click', () => goToModalImage(modalIndex + 1));

  document.getElementById('modal-add-cart').addEventListener('click', () => {
    if (!currentModalProduct || isSoldOut(currentModalProduct) || isExampleProduct(currentModalProduct)) return;

    if (modalSizes().length > 0 && !selectedSize) {
      const sizesEl = document.getElementById('modal-sizes');
      sizesEl.classList.remove('nudge');
      void sizesEl.offsetWidth;
      sizesEl.classList.add('nudge');
      sizesEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      showToast('Elige tu talla primero');
      return;
    }

    const product = currentModalProduct;
    const btn = document.getElementById('modal-add-cart');
    const cover = getProductImages(product)[0] || '';

    addToCart(product, selectedSize, true);

    btn.innerHTML = '<svg class="added-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>Agregado';
    btn.disabled = true;
    btn.classList.remove('added');
    void btn.offsetWidth;
    btn.classList.add('added');
    burstFrom(btn, ['#e8d3a3', '#c9a876', '#3fb97f', '#f4f1ea'], 18);

    flyToCart(btn, cover, updateCartBadge);

    setTimeout(() => {
      btn.classList.remove('added');
      resetAddButton();
    }, 1500);
  });
}

/* ---------- CARRITO ---------- */

const CART_KEY = 'caps_tap_cart';

function cartKey(item) {
  return item.key || (item.size ? `${item.id}|${item.size}` : String(item.id));
}

function getCart() {
  try {
    const items = JSON.parse(localStorage.getItem(CART_KEY)) || [];
    return items.filter((i) => i && !/^(sample|example)-/.test(String(i.id)));
  } catch (e) {
    return [];
  }
}

function saveCart(cart, deferBadge = false) {
  localStorage.setItem(CART_KEY, JSON.stringify(cart));
  if (!deferBadge) updateCartBadge();
}

function addToCart(product, size = null, deferBadge = false) {
  const cart = getCart();
  const key = size ? `${product.id}|${size}` : String(product.id);
  const existing = cart.find((i) => cartKey(i) === key);

  if (existing) {
    existing.qty += 1;
  } else {
    cart.push({
      key,
      id: product.id,
      size: size || null,
      name: product.name,
      price: Number(product.price),
      image_url: getProductImages(product)[0] || '',
      qty: 1,
    });
  }

  saveCart(cart, deferBadge);
  showToast(size ? `Listo, talla ${size} en tu carrito` : 'Listo, agregado a tu carrito');
  if (navigator.vibrate) navigator.vibrate(15);
}

function removeFromCart(key) {
  saveCart(getCart().filter((i) => cartKey(i) !== key));
  renderCart();
}

function changeQty(key, delta) {
  const cart = getCart();
  const item = cart.find((i) => cartKey(i) === key);
  if (!item) return;

  item.qty += delta;

  if (item.qty <= 0) {
    saveCart(cart.filter((i) => cartKey(i) !== key));
  } else {
    saveCart(cart);
  }

  renderCart();
}

let lastCartCount = null;

function updateCartBadge() {
  const cart = getCart();
  const count = cart.reduce((sum, i) => sum + i.qty, 0);
  const badge = document.getElementById('cart-count');
  if (!badge) return;

  if (lastCartCount !== null && count > lastCartCount) {
    badge.classList.remove('bump');
    void badge.offsetWidth;
    badge.classList.add('bump');
  }
  lastCartCount = count;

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
        ${item.size ? `<span class="cart-item-size">Talla ${item.size}</span>` : ''}
        <span>${formatMoney(item.price)}</span>
        <div class="qty-control">
          <button class="qty-btn" type="button" data-action="dec">-</button>
          <span>${item.qty}</span>
          <button class="qty-btn" type="button" data-action="inc">+</button>
        </div>
      </div>
      <button class="cart-remove" type="button" aria-label="Quitar">&times;</button>
    `;

    const key = cartKey(item);
    row.querySelector('[data-action="dec"]').addEventListener('click', () => changeQty(key, -1));
    row.querySelector('[data-action="inc"]').addEventListener('click', () => changeQty(key, 1));
    row.querySelector('.cart-remove').addEventListener('click', () => removeFromCart(key));

    list.appendChild(row);
  });

  document.getElementById('cart-total').textContent = formatMoney(total);

  const lines = cart.map((i) => `• ${i.name}${i.size ? ` (talla ${i.size})` : ''} x${i.qty} — ${formatMoney(i.price * i.qty)}`).join('\n');
  const msg = `Hola Caps Tap, quiero hacer este pedido:\n${lines}\n\nTotal: ${formatMoney(total)}\n¿Me confirman disponibilidad? Gracias.`;
  document.getElementById('cart-whatsapp-btn').href = whatsappUrl(msg);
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

function categoryUrl(cat) {
  return `categoria.html?c=${encodeURIComponent(cat.slug || cat.id)}`;
}

function renderMobileMenu(categories) {
  const list = document.getElementById('mobile-menu-list');
  const all = '<a class="mobile-menu-item" href="tienda.html"><span>Todos los productos</span></a>';
  list.innerHTML = all + categories
    .map((cat) => `<a class="mobile-menu-item" href="${categoryUrl(cat)}"><span>${cat.name}</span></a>`)
    .join('');
  renderDesktopNav(categories);
}

function renderDesktopNav(categories) {
  const nav = document.getElementById('desktop-nav');
  if (!nav) return;

  const page = (window.location.pathname.split('/').pop() || 'index.html').replace(/\.html$/, '') || 'index';
  const currentCat = new URLSearchParams(window.location.search).get('c');

  nav.innerHTML = '';
  const add = (label, href, active) => {
    const link = document.createElement('a');
    link.className = 'desktop-nav-link' + (active ? ' active' : '');
    link.href = href;
    link.textContent = label;
    if (active) link.setAttribute('aria-current', 'page');
    nav.appendChild(link);
  };

  add('Inicio', 'index.html', page === 'index');
  add('Tienda', 'tienda.html', page === 'tienda');
  categories.forEach((cat) => {
    const key = cat.slug || cat.id;
    add(cat.name, categoryUrl(cat), page === 'categoria' && (currentCat === String(key) || currentCat === String(cat.id)));
  });

  const guide = document.createElement('button');
  guide.type = 'button';
  guide.className = 'desktop-nav-link';
  guide.setAttribute('data-buy-guide', '');
  guide.textContent = 'Cómo comprar';
  nav.appendChild(guide);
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
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      const step = e.key === 'ArrowRight' ? 1 : -1;
      if (isLightboxOpen()) {
        goToLightboxImage(lightboxIndex + step);
      } else if (document.getElementById('product-modal').classList.contains('open')) {
        goToModalImage(modalIndex + step);
      }
      return;
    }

    if (e.key !== 'Escape') return;

    if (isLightboxOpen()) {
      closeLightbox();
      return;
    }

    closeModal();
    closeCart();
    closeMobileMenu();
  });
}

const COOKIE_NOTICE_KEY = 'caps_tap_aviso_cookies';

function setupCookieNotice() {
  if (!document.querySelector('.site-footer .footer-legal')) return;
  try {
    if (localStorage.getItem(COOKIE_NOTICE_KEY)) return;
  } catch (e) {
    return;
  }

  setTimeout(() => {
    const notice = document.createElement('div');
    notice.className = 'cookie-notice';
    notice.setAttribute('role', 'region');
    notice.setAttribute('aria-label', 'Aviso de cookies');
    notice.innerHTML = `
      <p><strong>Tu privacidad importa.</strong> Solo guardamos en tu navegador lo necesario para que funcione tu carrito. Sin cookies de publicidad ni rastreo.</p>
      <div class="cookie-actions">
        <a href="privacidad.html#cookies">Más información</a>
        <button type="button" class="cookie-ok">Entendido</button>
      </div>
    `;
    notice.querySelector('.cookie-ok').addEventListener('click', () => {
      try { localStorage.setItem(COOKIE_NOTICE_KEY, '1'); } catch (e) {}
      if (prefersReducedMotion()) {
        notice.remove();
        return;
      }
      notice.classList.add('closing');
      setTimeout(() => notice.remove(), 300);
    });
    document.body.appendChild(notice);
  }, 1200);
}

document.addEventListener('DOMContentLoaded', setupCookieNotice);

const VISIT_SEEN_KEY = 'caps_tap_fotos_vistas';
const VISIT_STORAGE_MARKER = '/storage/v1/object/public/products/';

function setupVisitTracker() {
  if (typeof DEMO_MODE === 'undefined' || DEMO_MODE || typeof SUPABASE_URL === 'undefined') return;
  if (!window.performance || !performance.getEntriesByType || !window.fetch) return;
  try { performance.setResourceTimingBufferSize(1500); } catch (e) {}

  const page = ((location.pathname.split('/').pop() || 'index').replace(/\.html$/, '') || 'index').slice(0, 30);
  let seen;
  try { seen = new Set(JSON.parse(localStorage.getItem(VISIT_SEEN_KEY)) || []); } catch (e) { seen = new Set(); }
  const reported = new Set();
  let apiReported = 0;
  let sends = 0;

  const loadedPaths = () => performance.getEntriesByType('resource')
    .map((entry) => entry.name)
    .filter((name) => name.indexOf(VISIT_STORAGE_MARKER) !== -1)
    .map((name) => {
      try {
        return decodeURIComponent(name.slice(name.indexOf(VISIT_STORAGE_MARKER) + VISIT_STORAGE_MARKER.length).split('?')[0]);
      } catch (e) {
        return null;
      }
    })
    .filter(Boolean);

  const send = () => {
    const fresh = [...new Set(loadedPaths())].filter((p) => !seen.has(p) && !reported.has(p)).slice(0, 300);
    const totalApi = typeof capsApiBytes === 'number' ? capsApiBytes : 0;
    const apiBytes = Math.max(0, Math.min(20000000, Math.round(totalApi - apiReported)));
    if (sends > 0 && fresh.length === 0 && apiBytes < 1024) return;

    fresh.forEach((p) => {
      reported.add(p);
      seen.add(p);
    });
    apiReported += apiBytes;
    try { localStorage.setItem(VISIT_SEEN_KEY, JSON.stringify([...seen].slice(-600))); } catch (e) {}

    const body = JSON.stringify({ page: sends === 0 ? page : `${page}+`, images: fresh, api_bytes: apiBytes });
    sends += 1;
    try {
      fetch(`${SUPABASE_URL}/rest/v1/site_visits`, {
        method: 'POST',
        keepalive: true,
        headers: { apikey: SUPABASE_ANON_KEY, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
        body,
      }).catch(() => {});
    } catch (e) {}
  };

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') send();
  });
  window.addEventListener('pagehide', send);
}

setupVisitTracker();
