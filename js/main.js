document.addEventListener('DOMContentLoaded', init);

async function init() {
  setupStaticLinks();
  setupModal();
  await loadCategories();
  await loadFeatured();
}

function setupStaticLinks() {
  const greeting = encodeURIComponent('Hola, quiero más información sobre sus productos.');
  const waLink = `https://wa.me/${WHATSAPP_NUMBER}?text=${greeting}`;

  document.getElementById('whatsapp-float').href = waLink;
  document.getElementById('cta-whatsapp').href = waLink;
  document.getElementById('nav-whatsapp').href = waLink;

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

async function loadCategories() {
  const { data, error } = await supabaseClient
    .from('categories')
    .select('*')
    .order('sort_order', { ascending: true });

  if (error) {
    console.error(error);
    return;
  }

  renderCategories(data || []);
}

function renderCategories(categories) {
  const grid = document.getElementById('category-grid');
  grid.innerHTML = '';

  categories.forEach((cat) => {
    const btn = document.createElement('button');
    btn.className = 'category-card';
    btn.dataset.id = cat.id;
    btn.innerHTML = `
      <span class="cat-icon">${getIconSvg(cat.icon)}</span>
      <span class="cat-label">${cat.name}</span>
    `;
    btn.addEventListener('click', () => selectCategory(cat, btn));
    grid.appendChild(btn);
  });
}

async function selectCategory(cat, btnEl) {
  document.querySelectorAll('.category-card').forEach((b) => b.classList.remove('active'));
  btnEl.classList.add('active');

  document.getElementById('productos-title').textContent = cat.name;

  const grid = document.getElementById('products-grid');
  const emptyMsg = document.getElementById('products-empty');
  grid.innerHTML = '<p class="loading-msg">Cargando...</p>';
  emptyMsg.hidden = true;

  const { data, error } = await supabaseClient
    .from('products')
    .select('*')
    .eq('category_id', cat.id)
    .eq('in_stock', true)
    .order('sort_order', { ascending: true });

  grid.innerHTML = '';

  if (error || !data || data.length === 0) {
    emptyMsg.hidden = false;
  } else {
    data.forEach((p) => grid.appendChild(buildProductCard(p, cat.name)));
  }

  document.getElementById('productos').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function buildProductCard(product, categoryName) {
  const card = document.createElement('div');
  card.className = 'product-card';
  card.innerHTML = `
    <div class="product-img" style="background-image:url('${product.image_url || ''}')"></div>
    <div class="product-info">
      <h3>${product.name}</h3>
      <p class="product-price">$${Number(product.price).toFixed(2)} MXN</p>
    </div>
  `;
  card.addEventListener('click', () => openModal(product, categoryName));
  return card;
}

async function loadFeatured() {
  const section = document.getElementById('destacados');
  const grid = document.getElementById('featured-grid');

  const { data, error } = await supabaseClient
    .from('products')
    .select('*')
    .eq('featured', true)
    .eq('in_stock', true)
    .order('sort_order', { ascending: true })
    .limit(8);

  if (error || !data || data.length === 0) {
    section.hidden = true;
    return;
  }

  section.hidden = false;
  grid.innerHTML = '';
  data.forEach((p) => grid.appendChild(buildProductCard(p, '')));
}

function openModal(product, categoryName) {
  document.getElementById('modal-img').src = product.image_url || '';
  document.getElementById('modal-category').textContent = categoryName;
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
  document.body.style.overflow = '';
}

function setupModal() {
  document.querySelector('.modal-backdrop').addEventListener('click', closeModal);
  document.querySelector('.modal-close').addEventListener('click', closeModal);
}
