const filterState = {
  sort: 'default',
  min: '',
  max: '',
  onlyOffers: false,
  onlyAvailable: false,
  sizes: [],
  brands: [],
  categories: [],
};

let filterOpts = null;
let filterResultCount = 0;

const SIZE_ORDER = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL'];

function escAttr(value) {
  return String(value).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
}

function activeFilterCount() {
  let count = 0;
  if (filterState.min !== '' || filterState.max !== '') count += 1;
  if (filterState.onlyOffers) count += 1;
  if (filterState.onlyAvailable) count += 1;
  count += filterState.sizes.length + filterState.brands.length + filterState.categories.length;
  return count;
}

function resetFilters() {
  filterState.min = '';
  filterState.max = '';
  filterState.onlyOffers = false;
  filterState.onlyAvailable = false;
  filterState.sizes = [];
  filterState.brands = [];
  filterState.categories = [];
}

function applyProductFilters(products) {
  const list = products.filter((p) => {
    const price = Number(p.price);
    if (filterState.min !== '' && price < Number(filterState.min)) return false;
    if (filterState.max !== '' && price > Number(filterState.max)) return false;
    if (filterState.onlyOffers && !hasSalePrice(p)) return false;
    if (filterState.onlyAvailable && isSoldOut(p)) return false;
    if (filterState.sizes.length && !(Array.isArray(p.sizes) && p.sizes.some((s) => filterState.sizes.includes(s)))) return false;
    if (filterState.brands.length && !filterState.brands.includes(p.brand)) return false;
    if (filterState.categories.length && !filterState.categories.includes(p.category_id)) return false;
    return true;
  });

  if (filterState.sort === 'price-asc') list.sort((a, b) => Number(a.price) - Number(b.price));
  if (filterState.sort === 'price-desc') list.sort((a, b) => Number(b.price) - Number(a.price));
  if (filterState.sort === 'name') list.sort((a, b) => a.name.localeCompare(b.name, 'es'));

  return list;
}

function sortSizes(sizes) {
  return sizes.slice().sort((a, b) => {
    const ia = SIZE_ORDER.indexOf(String(a).toUpperCase());
    const ib = SIZE_ORDER.indexOf(String(b).toUpperCase());
    if (ia !== -1 && ib !== -1) return ia - ib;
    if (ia !== -1) return -1;
    if (ib !== -1) return 1;
    const na = Number(a);
    const nb = Number(b);
    if (!Number.isNaN(na) && !Number.isNaN(nb)) return na - nb;
    return String(a).localeCompare(String(b), 'es');
  });
}

function setFilterResultCount(count) {
  filterResultCount = count;
  updateFilterBar();
  updateApplyLabel();
}

function updateFilterBar() {
  const badge = document.getElementById('filter-badge');
  if (!badge) return;

  const n = activeFilterCount();
  badge.hidden = n === 0;
  badge.textContent = n;
}

function updateApplyLabel() {
  const btn = document.getElementById('filter-apply');
  if (!btn) return;

  btn.textContent = filterResultCount === 0
    ? 'Sin resultados'
    : `Ver ${filterResultCount} ${filterResultCount === 1 ? 'producto' : 'productos'}`;
}

function chipsHtml(values, selected, group, labelFn) {
  return values
    .map((v) => `<button type="button" class="f-chip${selected.includes(v) ? ' active' : ''}" data-group="${group}" data-value="${escAttr(v)}">${labelFn ? labelFn(v) : escAttr(v)}</button>`)
    .join('');
}

function renderFilterSheetBody() {
  const body = document.getElementById('filter-body');
  const products = filterOpts.getProducts();
  const categories = filterOpts.getCategories ? filterOpts.getCategories() : [];

  const sizes = sortSizes([...new Set(products.flatMap((p) => (Array.isArray(p.sizes) ? p.sizes : [])))]);
  const brands = [...new Set(products.map((p) => p.brand).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'));
  const prices = products.map((p) => Number(p.price)).filter((n) => !Number.isNaN(n));
  const minPrice = prices.length ? Math.floor(Math.min(...prices)) : 0;
  const maxPrice = prices.length ? Math.ceil(Math.max(...prices)) : 0;

  let html = '';

  if (categories.length > 1) {
    html += `<div class="filter-group"><span class="filter-label">Categoría</span><div class="f-chips">${
      categories.map((c) => `<button type="button" class="f-chip${filterState.categories.includes(c.id) ? ' active' : ''}" data-group="categories" data-value="${escAttr(c.id)}">${escAttr(c.name)}</button>`).join('')
    }</div></div>`;
  }

  html += `<div class="filter-group">
    <span class="filter-label">Precio (MXN)</span>
    <div class="price-row">
      <input type="number" id="filter-min" inputmode="numeric" min="0" placeholder="Desde ${minPrice}" value="${escAttr(filterState.min)}">
      <span>—</span>
      <input type="number" id="filter-max" inputmode="numeric" min="0" placeholder="Hasta ${maxPrice}" value="${escAttr(filterState.max)}">
    </div>
  </div>`;

  html += `<div class="filter-group">
    <button type="button" class="switch-row${filterState.onlyOffers ? ' on' : ''}" data-switch="onlyOffers"><span>Solo ofertas</span><span class="switch"></span></button>
    <button type="button" class="switch-row${filterState.onlyAvailable ? ' on' : ''}" data-switch="onlyAvailable"><span>Solo disponibles</span><span class="switch"></span></button>
  </div>`;

  if (sizes.length) {
    html += `<div class="filter-group"><span class="filter-label">Talla</span><div class="f-chips">${chipsHtml(sizes, filterState.sizes, 'sizes')}</div></div>`;
  }

  if (brands.length > 1) {
    html += `<div class="filter-group"><span class="filter-label">Marca</span><div class="f-chips">${chipsHtml(brands, filterState.brands, 'brands')}</div></div>`;
  }

  body.innerHTML = html;
}

function ensureFilterSheet() {
  let sheet = document.getElementById('filter-sheet');
  if (sheet) return sheet;

  sheet = document.createElement('div');
  sheet.id = 'filter-sheet';
  sheet.className = 'filter-sheet';
  sheet.hidden = true;
  sheet.setAttribute('role', 'dialog');
  sheet.setAttribute('aria-modal', 'true');
  sheet.setAttribute('aria-label', 'Filtros');
  sheet.innerHTML = `
    <div class="filter-backdrop"></div>
    <div class="filter-panel">
      <div class="filter-head">
        <h3>Filtros</h3>
        <button type="button" class="filter-x" aria-label="Cerrar">&times;</button>
      </div>
      <div id="filter-body" class="filter-body"></div>
      <div class="filter-foot">
        <button type="button" id="filter-clear" class="filter-clear">Limpiar</button>
        <button type="button" id="filter-apply" class="filter-apply">Ver productos</button>
      </div>
    </div>
  `;
  document.body.appendChild(sheet);

  sheet.querySelector('.filter-backdrop').addEventListener('click', closeFilterSheet);
  sheet.querySelector('.filter-x').addEventListener('click', closeFilterSheet);
  sheet.querySelector('#filter-apply').addEventListener('click', closeFilterSheet);

  sheet.querySelector('#filter-clear').addEventListener('click', () => {
    resetFilters();
    renderFilterSheetBody();
    filterOpts.onChange();
  });

  const body = sheet.querySelector('#filter-body');

  body.addEventListener('click', (e) => {
    const chip = e.target.closest('.f-chip');
    if (chip) {
      const list = filterState[chip.dataset.group];
      const value = chip.dataset.value;
      const idx = list.indexOf(value);
      if (idx === -1) list.push(value);
      else list.splice(idx, 1);
      chip.classList.toggle('active', idx === -1);
      filterOpts.onChange();
      return;
    }

    const row = e.target.closest('.switch-row');
    if (row) {
      const key = row.dataset.switch;
      filterState[key] = !filterState[key];
      row.classList.toggle('on', filterState[key]);
      filterOpts.onChange();
    }
  });

  body.addEventListener('input', (e) => {
    if (e.target.id === 'filter-min') filterState.min = e.target.value;
    if (e.target.id === 'filter-max') filterState.max = e.target.value;
    if (e.target.id === 'filter-min' || e.target.id === 'filter-max') filterOpts.onChange();
  });

  return sheet;
}

function openFilterSheet() {
  const sheet = ensureFilterSheet();
  renderFilterSheetBody();
  updateApplyLabel();
  sheet.hidden = false;
  document.body.style.overflow = 'hidden';
}

function closeFilterSheet() {
  const sheet = document.getElementById('filter-sheet');
  if (!sheet || sheet.hidden) return;

  sheet.hidden = true;
  document.body.style.overflow = '';
}

function setupFilters(opts) {
  filterOpts = opts;

  const bar = opts.container;
  bar.innerHTML = `
    <button type="button" id="filter-open" class="filter-btn">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/></svg>
      Filtros
      <span id="filter-badge" class="filter-badge" hidden>0</span>
    </button>
    <select id="sort-select" class="sort-select" aria-label="Ordenar productos">
      <option value="default">Ordenar: Recomendado</option>
      <option value="price-asc">Menor precio</option>
      <option value="price-desc">Mayor precio</option>
      <option value="name">Nombre A-Z</option>
    </select>
  `;

  document.getElementById('filter-open').addEventListener('click', openFilterSheet);
  document.getElementById('sort-select').addEventListener('change', (e) => {
    filterState.sort = e.target.value;
    opts.onChange();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeFilterSheet();
  });
}
