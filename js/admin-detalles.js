const ADM_REDUCED = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
const ADM_SUCCESS = /guardad|publicad|cread|actualizad|lista/i;
const ADM_RIPPLE_TARGETS = '.btn, .story-btn, .hero-device, .cat-zoom-btn';

function admLoginDust() {
  const screen = document.getElementById('login-screen');
  if (!screen || ADM_REDUCED) return;
  const dust = document.createElement('div');
  dust.className = 'login-dust';
  dust.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 14; i += 1) {
    const p = document.createElement('span');
    const duration = 11 + Math.random() * 9;
    p.style.setProperty('--x', `${(Math.random() * 96 + 2).toFixed(1)}%`);
    p.style.setProperty('--s', `${(Math.random() * 3 + 2).toFixed(1)}px`);
    p.style.setProperty('--d', `${duration.toFixed(1)}s`);
    p.style.setProperty('--delay', `${(-Math.random() * duration).toFixed(1)}s`);
    p.style.setProperty('--dx', `${(Math.random() * 80 - 40).toFixed(0)}px`);
    dust.appendChild(p);
  }
  screen.prepend(dust);
}

function admLoginShake() {
  const error = document.getElementById('login-error');
  const card = document.querySelector('.login-card');
  if (!error || !card) return;
  new MutationObserver(() => {
    if (error.style.display !== 'block') return;
    card.classList.remove('shake');
    void card.offsetWidth;
    card.classList.add('shake');
  }).observe(error, { attributes: true, attributeFilter: ['style'], childList: true });
}

function admTabEntrance() {
  const mark = (tab) => {
    if (!tab || ADM_REDUCED) return;
    tab.querySelectorAll('.list-item, .product-admin-card, .story-bubble').forEach((el, i) => {
      el.style.setProperty('--n', Math.min(i, 14));
    });
    tab.classList.remove('tab-enter');
    void tab.offsetWidth;
    tab.classList.add('tab-enter');
    clearTimeout(tab.admTimer);
    tab.admTimer = setTimeout(() => tab.classList.remove('tab-enter'), 1300);
  };

  document.querySelectorAll('.nav-btn').forEach((btn) => {
    btn.addEventListener('click', () => mark(document.getElementById(`tab-${btn.dataset.tab}`)));
  });
}

function admCountUp() {
  if (ADM_REDUCED) return;
  const animate = (el, from, to) => {
    const start = performance.now();
    const duration = Math.min(1200, 500 + Math.abs(to - from) * 40);
    el.dataset.counting = '1';
    const step = (now) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      el.textContent = String(Math.round(from + (to - from) * eased));
      if (t < 1) {
        requestAnimationFrame(step);
      } else {
        delete el.dataset.counting;
        el.classList.remove('bumped');
        void el.offsetWidth;
        el.classList.add('bumped');
      }
    };
    requestAnimationFrame(step);
  };

  ['stat-products', 'stat-categories', 'stat-offers'].forEach((id) => {
    const el = document.getElementById(id);
    if (!el) return;
    let last = Number(el.textContent) || 0;
    new MutationObserver(() => {
      if (el.dataset.counting) return;
      const next = Number(el.textContent) || 0;
      const from = last;
      last = next;
      if (next !== from) {
        el.textContent = String(from);
        animate(el, from, next);
      }
    }).observe(el, { childList: true, characterData: true, subtree: true });
  });
}

function admRipples() {
  if (ADM_REDUCED) return;
  document.addEventListener('pointerdown', (e) => {
    const el = e.target.closest && e.target.closest(ADM_RIPPLE_TARGETS);
    if (!el || el.disabled) return;
    const rect = el.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height) * 2.2;
    const ripple = document.createElement('span');
    ripple.className = 'adm-ripple';
    ripple.style.width = `${size}px`;
    ripple.style.height = `${size}px`;
    ripple.style.left = `${e.clientX - rect.left - size / 2}px`;
    ripple.style.top = `${e.clientY - rect.top - size / 2}px`;
    el.appendChild(ripple);
    setTimeout(() => ripple.remove(), 700);
  }, { passive: true });
}

function admToastCelebrate() {
  const watch = (toast) => {
    let wasShown = false;
    let lastText = '';
    const handle = () => {
      const shown = toast.classList.contains('show');
      const text = toast.textContent || '';
      if (!shown) {
        wasShown = false;
        return;
      }
      if (wasShown && text === lastText) return;
      wasShown = true;
      lastText = text;
      toast.classList.remove('restart');
      void toast.offsetWidth;
      toast.classList.add('restart');
      const success = ADM_SUCCESS.test(text) && !/no se pudo|error/i.test(text);
      toast.classList.toggle('success', success);
      if (success && typeof burstFrom === 'function') {
        burstFrom(toast, ['#e8d3a3', '#c9a876', '#fff4d6', '#3fb97f'], /producto|publicad/i.test(text) ? 24 : 14);
      }
    };
    new MutationObserver(handle).observe(toast, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ['class'] });
    return handle;
  };

  const existing = document.getElementById('toast');
  if (existing) {
    watch(existing);
    return;
  }
  const bodyObserver = new MutationObserver(() => {
    const toast = document.getElementById('toast');
    if (!toast) return;
    bodyObserver.disconnect();
    watch(toast)();
  });
  bodyObserver.observe(document.body, { childList: true });
}

function admHeaderShadow() {
  const header = document.querySelector('.admin-header');
  if (!header) return;
  const update = () => header.classList.toggle('scrolled', window.scrollY > 6);
  window.addEventListener('scroll', update, { passive: true });
  update();
}

document.addEventListener('DOMContentLoaded', () => {
  admLoginDust();
  admLoginShake();
  admTabEntrance();
  admCountUp();
  admRipples();
  admToastCelebrate();
  admHeaderShadow();
});
