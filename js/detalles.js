const FX_REDUCED = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
const FX_FINE_POINTER = !!(window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches);
const FX_HEART = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21l-1.4-1.3C5.4 15 2 12 2 8.3 2 5.3 4.4 3 7.4 3c1.7 0 3.4.8 4.6 2.1C13.2 3.8 14.9 3 16.6 3 19.6 3 22 5.3 22 8.3c0 3.7-3.4 6.7-8.6 11.4z"/></svg>';
const FX_RIPPLE_TARGETS = '.btn-primary, .btn-whatsapp-big, .btn-add-cart, .cookie-ok, .footer-ig, .size-chip.selectable, .quick-card';

document.documentElement.classList.add('fx-ready');

function fxRandom(min, max) {
  return min + Math.random() * (max - min);
}

function fxScrollEffects() {
  const header = document.querySelector('.site-header');
  const hero = document.querySelector('.hero');
  const heroInner = hero && hero.querySelector('.hero-inner');

  let bar = null;
  if (header) {
    bar = document.createElement('span');
    bar.className = 'scroll-progress';
    bar.setAttribute('aria-hidden', 'true');
    header.appendChild(bar);
  }

  const toTop = document.createElement('button');
  toTop.type = 'button';
  toTop.className = 'to-top';
  toTop.setAttribute('aria-label', 'Volver arriba');
  toTop.innerHTML = `
    <svg class="ring" viewBox="0 0 48 48" aria-hidden="true"><circle class="ring-track" cx="24" cy="24" r="22"/><circle class="ring-fill" cx="24" cy="24" r="22"/></svg>
    <svg class="arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg>
  `;
  toTop.addEventListener('click', () => window.scrollTo({ top: 0, behavior: FX_REDUCED ? 'auto' : 'smooth' }));
  document.body.appendChild(toTop);
  const ring = toTop.querySelector('.ring-fill');

  let ticking = false;
  const update = () => {
    ticking = false;
    const y = window.scrollY;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const progress = max > 0 ? Math.min(1, Math.max(0, y / max)) : 0;
    if (bar) bar.style.transform = `scaleX(${progress})`;
    ring.style.strokeDashoffset = (138.2 * (1 - progress)).toFixed(1);
    toTop.classList.toggle('show', y > 700);

    if (heroInner && !FX_REDUCED) {
      const h = hero.offsetHeight;
      if (y <= h) {
        heroInner.style.transform = `translate3d(0, ${(y * 0.28).toFixed(1)}px, 0)`;
        heroInner.style.opacity = Math.max(0, 1 - y / (h * 0.75)).toFixed(3);
      }
    }
  };

  const request = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(update);
  };

  window.addEventListener('scroll', request, { passive: true });
  window.addEventListener('resize', request);
  update();
}

function fxPageTransitions() {
  if (FX_REDUCED) return;

  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const link = e.target.closest && e.target.closest('a[href]');
    if (!link || link.hasAttribute('download') || link.hasAttribute('data-buy-guide')) return;
    if (link.target && link.target !== '_self') return;

    const url = new URL(link.href, window.location.href);
    if (url.origin !== window.location.origin) return;
    if (url.pathname === window.location.pathname && url.search === window.location.search) return;

    e.preventDefault();
    document.documentElement.classList.add('page-leaving');
    setTimeout(() => { window.location.href = url.href; }, 210);
  });

  window.addEventListener('pageshow', () => document.documentElement.classList.remove('page-leaving'));
}

function fxRipples() {
  if (FX_REDUCED) return;

  document.addEventListener('pointerdown', (e) => {
    const el = e.target.closest && e.target.closest(FX_RIPPLE_TARGETS);
    if (!el || el.disabled) return;
    const rect = el.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height) * 2.2;
    const ripple = document.createElement('span');
    ripple.className = 'ripple';
    ripple.style.width = `${size}px`;
    ripple.style.height = `${size}px`;
    ripple.style.left = `${e.clientX - rect.left - size / 2}px`;
    ripple.style.top = `${e.clientY - rect.top - size / 2}px`;
    el.appendChild(ripple);
    setTimeout(() => ripple.remove(), 700);
  }, { passive: true });
}

function fxCardTilt() {
  if (!FX_FINE_POINTER || FX_REDUCED) return;

  let active = null;
  let lastEvent = null;
  let frame = 0;

  const reset = (card) => {
    card.classList.remove('tilting');
    card.style.removeProperty('--rx');
    card.style.removeProperty('--ry');
  };

  const apply = () => {
    frame = 0;
    if (!active || !lastEvent) return;
    const rect = active.getBoundingClientRect();
    const px = Math.min(1, Math.max(0, (lastEvent.clientX - rect.left) / rect.width));
    const py = Math.min(1, Math.max(0, (lastEvent.clientY - rect.top) / rect.height));
    active.style.setProperty('--ry', `${((px - 0.5) * 9).toFixed(2)}deg`);
    active.style.setProperty('--rx', `${((0.5 - py) * 9).toFixed(2)}deg`);
    active.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
    active.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
    active.classList.add('tilting');
  };

  document.addEventListener('pointermove', (e) => {
    const card = e.target.closest && e.target.closest('.product-card');
    if (active && active !== card) reset(active);
    active = card;
    lastEvent = e;
    if (card && !frame) frame = requestAnimationFrame(apply);
  }, { passive: true });

  document.addEventListener('mouseout', (e) => {
    if (!e.relatedTarget && active) {
      reset(active);
      active = null;
    }
  });
}

function fxFlourishes() {
  const items = [];
  document.querySelectorAll('.eyebrow').forEach((el) => {
    el.classList.add('fx');
    items.push(el);
  });
  document.querySelectorAll('.section > h2, .contact-cta h2, .page-head h1').forEach((el) => {
    el.classList.add('fx-title');
    items.push(el);
  });
  document.querySelectorAll('.divider').forEach((el) => items.push(el));

  if (FX_REDUCED || !('IntersectionObserver' in window)) {
    items.forEach((el) => el.classList.add('drawn'));
    return;
  }

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('drawn');
      observer.unobserve(entry.target);
    });
  }, { threshold: 0.4 });

  items.forEach((el) => observer.observe(el));
}

function fxFloatHearts(x, y, count = 9) {
  if (FX_REDUCED) return;
  const palette = ['#e0575a', '#f08a8c', '#e8d3a3', '#c9a876'];
  for (let i = 0; i < count; i += 1) {
    const heart = document.createElement('span');
    heart.className = 'float-heart';
    heart.innerHTML = FX_HEART;
    heart.style.left = `${x}px`;
    heart.style.top = `${y}px`;
    heart.style.setProperty('--s', `${fxRandom(10, 22).toFixed(0)}px`);
    heart.style.setProperty('--dx', `${fxRandom(-70, 70).toFixed(0)}px`);
    heart.style.setProperty('--dy', `${fxRandom(80, 170).toFixed(0)}px`);
    heart.style.setProperty('--r', `${fxRandom(-35, 35).toFixed(0)}deg`);
    heart.style.setProperty('--d', `${fxRandom(1.1, 1.8).toFixed(2)}s`);
    heart.style.setProperty('--c', palette[i % palette.length]);
    heart.style.animationDelay = `${i * 45}ms`;
    document.body.appendChild(heart);
    setTimeout(() => heart.remove(), 2300);
  }
}

function fxFooterLove() {
  document.querySelectorAll('.love-heart').forEach((btn) => {
    btn.addEventListener('click', () => {
      const rect = btn.getBoundingClientRect();
      fxFloatHearts(rect.left + rect.width / 2, rect.top + rect.height / 2, 10);
    });
  });
}

function fxWhatsappBubble() {
  const float = document.getElementById('whatsapp-float');
  if (!float) return;
  try {
    if (sessionStorage.getItem('caps_tap_wa_hola')) return;
  } catch (e) {
    return;
  }

  let tries = 0;
  let bubble = null;

  const hide = () => {
    if (!bubble) return;
    const el = bubble;
    bubble = null;
    el.classList.add('closing');
    setTimeout(() => el.remove(), 260);
  };

  const show = () => {
    const busy = document.hidden
      || document.body.style.overflow === 'hidden'
      || document.querySelector('.cookie-notice');
    if (busy) {
      tries += 1;
      if (tries < 4) setTimeout(show, 8000);
      return;
    }

    try { sessionStorage.setItem('caps_tap_wa_hola', '1'); } catch (e) {}

    bubble = document.createElement('button');
    bubble.type = 'button';
    bubble.className = 'wa-bubble';
    bubble.innerHTML = '¿Te ayudamos a elegir?<small>Respondemos por WhatsApp</small>';
    document.body.appendChild(bubble);

    const r = float.getBoundingClientRect();
    const width = bubble.offsetWidth;
    const height = bubble.offsetHeight;
    const onRight = r.left + r.width / 2 > window.innerWidth / 2;
    let left = onRight ? r.right - width : r.left;
    if (!onRight) bubble.classList.add('left');
    left = Math.min(window.innerWidth - width - 8, Math.max(8, left));
    let top = r.top - height - 12;
    if (top < 70) top = r.bottom + 12;
    bubble.style.left = `${left}px`;
    bubble.style.top = `${top}px`;

    bubble.addEventListener('click', () => {
      hide();
      float.click();
    });
    float.addEventListener('pointerdown', hide, { once: true });
    setTimeout(hide, 7000);
  };

  setTimeout(show, 12000);
}

function fxTabTitle() {
  let saved = null;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      saved = document.title;
      document.title = 'Te esperamos de vuelta · CAPS TAP';
    } else if (saved) {
      document.title = saved;
      saved = null;
    }
  });
}

function fxSearchPlaceholder() {
  const input = document.getElementById('tienda-search-input');
  if (!input || document.getElementById('cat-title') || FX_REDUCED) return;

  const base = input.getAttribute('placeholder') || '';
  const phrases = ['Buscar gorras...', 'Buscar playeras...', 'Buscar hoodies...', 'Buscar crocs...', base];
  let phrase = 0;
  let chars = 0;
  let deleting = false;

  const tick = () => {
    if (document.activeElement === input || input.value) {
      input.setAttribute('placeholder', base);
      setTimeout(tick, 1200);
      return;
    }
    const text = phrases[phrase];
    chars += deleting ? -1 : 1;
    input.setAttribute('placeholder', text.slice(0, chars) || '​');

    let wait = deleting ? 35 : 75;
    if (!deleting && chars >= text.length) {
      deleting = true;
      wait = phrase === phrases.length - 1 ? 4200 : 1500;
    } else if (deleting && chars <= 0) {
      deleting = false;
      phrase = (phrase + 1) % phrases.length;
      wait = 350;
    }
    setTimeout(tick, wait);
  };

  setTimeout(tick, 2200);
}

function fxHero() {
  const hero = document.querySelector('.hero');
  if (!hero || FX_REDUCED) return;

  const h1 = hero.querySelector('h1');
  if (h1) {
    const text = h1.textContent.trim();
    h1.setAttribute('aria-label', text);
    h1.innerHTML = Array.from(text).map((c, i) => (c === ' '
      ? '<span class="sp" aria-hidden="true"> </span>'
      : `<span class="ch" aria-hidden="true" style="--i:${i}">${c}</span>`)).join('');
  }

  const dust = document.createElement('div');
  dust.className = 'hero-dust';
  dust.setAttribute('aria-hidden', 'true');
  const count = window.innerWidth < 700 ? 12 : 22;
  for (let i = 0; i < count; i += 1) {
    const p = document.createElement('span');
    const duration = fxRandom(10, 19);
    p.style.setProperty('--x', `${fxRandom(2, 98).toFixed(1)}%`);
    p.style.setProperty('--s', `${fxRandom(2, 5.5).toFixed(1)}px`);
    p.style.setProperty('--d', `${duration.toFixed(1)}s`);
    p.style.setProperty('--delay', `${(-fxRandom(0, duration)).toFixed(1)}s`);
    p.style.setProperty('--o', fxRandom(0.35, 0.85).toFixed(2));
    p.style.setProperty('--dx', `${fxRandom(-50, 50).toFixed(0)}px`);
    dust.appendChild(p);
  }
  const bg = hero.querySelector('.hero-bg');
  if (bg) bg.after(dust);
  else hero.prepend(dust);
}

function fxReferenceLikes() {
  const img = document.getElementById('ref-viewer-img');
  if (!img) return;
  let lastTap = 0;

  img.addEventListener('click', (e) => {
    const now = Date.now();
    if (now - lastTap > 320) {
      lastTap = now;
      return;
    }
    lastTap = 0;
    const figure = img.closest('.ref-viewer-figure');
    if (!figure) return;
    const like = document.createElement('span');
    like.className = 'ref-like';
    like.innerHTML = FX_HEART;
    const rect = figure.getBoundingClientRect();
    const imgRect = img.getBoundingClientRect();
    like.style.left = `${e.clientX - rect.left}px`;
    like.style.top = `${Math.min(e.clientY, imgRect.bottom) - rect.top}px`;
    figure.appendChild(like);
    setTimeout(() => like.remove(), 950);
    fxFloatHearts(e.clientX, e.clientY, 6);
  });
}

document.addEventListener('DOMContentLoaded', () => {
  fxHero();
  fxScrollEffects();
  fxPageTransitions();
  fxRipples();
  fxCardTilt();
  fxFlourishes();
  fxFooterLove();
  fxWhatsappBubble();
  fxTabTitle();
  fxSearchPlaceholder();
  fxReferenceLikes();
});
