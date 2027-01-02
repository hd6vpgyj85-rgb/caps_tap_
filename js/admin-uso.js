const USAGE_GB = 1e9;
const USAGE_DAY_MS = 86400000;
const USAGE_DEFAULT_CYCLE_DAY = 2;
const USAGE_METRICS = [
  { id: 'cached', name: 'Salida en caché', desc: 'Fotos que descargan tus visitantes.', limit: 5 * USAGE_GB, kind: 'cycle', field: 'image_bytes' },
  { id: 'egress', name: 'Salida', desc: 'Datos de productos, precios y textos.', limit: 5 * USAGE_GB, kind: 'cycle', field: 'api_bytes' },
  { id: 'storage', name: 'Almacenamiento', desc: 'Peso de todas las fotos guardadas.', limit: 1 * USAGE_GB, kind: 'size', field: 'storage_bytes' },
  { id: 'db', name: 'Base de datos', desc: 'Productos, categorías y ajustes.', limit: 0.5 * USAGE_GB, kind: 'size', field: 'db_bytes' },
  { id: 'mau', name: 'Usuarios activos', desc: 'Personas que iniciaron sesión en el panel este ciclo.', limit: 50000, kind: 'count', field: 'mau' },
];
const USAGE_ALERT_KEY = 'caps_tap_aviso_uso';
const USAGE_MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

let usageSettings = { cycle_day: USAGE_DEFAULT_CYCLE_DAY, calib: null, history: [] };
let usageStats = null;
let usageLoading = false;

function usageDayKey(date) {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function usageKeyToDate(key) {
  const [y, m, d] = String(key).split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

function usageShortDate(date) {
  const d = new Date(date);
  return `${d.getDate()} ${USAGE_MONTHS[d.getMonth()]}`;
}

function usageCycle(day, now = new Date()) {
  const cycleDay = Math.min(28, Math.max(1, Number(day) || USAGE_DEFAULT_CYCLE_DAY));
  let y = now.getFullYear();
  let m = now.getMonth();
  let start = new Date(y, m, cycleDay);
  if (now < start) {
    m -= 1;
    if (m < 0) { m = 11; y -= 1; }
    start = new Date(y, m, cycleDay);
  }
  const end = new Date(m === 11 ? y + 1 : y, (m + 1) % 12, cycleDay);
  return { start, end, length: (end - start) / USAGE_DAY_MS };
}

function usageFormat(value, metric) {
  if (metric.kind === 'count') return Math.round(value).toLocaleString('es-MX');
  if (value >= USAGE_GB) return `${(value / USAGE_GB).toFixed(2)} GB`;
  if (value >= 1e6) return `${(value / 1e6).toFixed(value >= 1e8 ? 0 : 1)} MB`;
  if (value > 0) return `${Math.max(1, Math.round(value / 1e3))} KB`;
  return '0';
}

function usageLimitText(metric) {
  return metric.kind === 'count' ? metric.limit.toLocaleString('es-MX') : `${metric.limit / USAGE_GB} GB`;
}

function usageDays() {
  return usageStats && Array.isArray(usageStats.days) ? usageStats.days : [];
}

function usageSum(field, fromKey, toKey) {
  return usageDays()
    .filter((d) => d.day >= fromKey && (!toKey || d.day < toKey))
    .reduce((acc, d) => acc + (Number(d[field]) || 0), 0);
}

function usageDayValue(field, key) {
  const row = usageDays().find((d) => d.day === key);
  return row ? Number(row[field]) || 0 : 0;
}

function usageTrackingStart() {
  if (!usageStats || !usageStats.first_visit) return null;
  const d = new Date(usageStats.first_visit);
  return Number.isNaN(d.getTime()) ? null : d;
}

function usageCalibFactor(metric) {
  const c = usageSettings.calib;
  if (!c || c[metric.id] == null || !c.date || !c.cycle_start) return 1;
  const tracking = usageTrackingStart();
  if (!tracking || usageDayKey(tracking) > c.cycle_start) return 1;
  const calibDate = new Date(c.date);
  const calibKey = usageDayKey(calibDate);
  const dayFraction = (calibDate - usageKeyToDate(calibKey)) / USAGE_DAY_MS;
  const raw = usageSum(metric.field, c.cycle_start, calibKey) + usageDayValue(metric.field, calibKey) * dayFraction;
  if (raw < 20e6) return 1;
  return Math.min(8, Math.max(0.25, Number(c[metric.id]) / raw));
}

function usageCycleMetric(metric, cycle, now) {
  const startKey = usageDayKey(cycle.start);
  const factor = usageCalibFactor(metric);
  const c = usageSettings.calib;
  let current;
  let calibrated = false;

  if (c && c[metric.id] != null && c.cycle_start === startKey && c.date) {
    const calibDate = new Date(c.date);
    const calibKey = usageDayKey(calibDate);
    const dayFraction = (calibDate - usageKeyToDate(calibKey)) / USAGE_DAY_MS;
    const after = usageSum(metric.field, calibKey) - usageDayValue(metric.field, calibKey) * dayFraction;
    current = Number(c[metric.id]) + factor * Math.max(0, after);
    calibrated = true;
  } else {
    current = factor * usageSum(metric.field, startKey);
  }

  const tracking = usageTrackingStart();
  const windowStart = new Date(Math.max(now - 7 * USAGE_DAY_MS, tracking ? tracking.getTime() : now.getTime()));
  const windowKey = usageDayKey(windowStart);
  const elapsed = Math.max(0.25, (now - usageKeyToDate(windowKey)) / USAGE_DAY_MS);
  const rate = tracking ? (factor * usageSum(metric.field, windowKey)) / elapsed : 0;
  const remaining = Math.max(0, (cycle.end - now) / USAGE_DAY_MS);
  const projected = current + rate * remaining;
  let reach = null;
  if (current < metric.limit && projected > metric.limit && rate > 0) {
    reach = new Date(now.getTime() + ((metric.limit - current) / rate) * USAGE_DAY_MS);
  }
  const partial = !calibrated && (!tracking || tracking > cycle.start);

  return { current, rate, projected, reach, calibrated, partial, hasData: !!tracking };
}

function usageSizeMetric(metric, cycle, now) {
  const current = Number(usageStats && usageStats[metric.field]) || 0;
  const key = metric.id === 'db' ? 'db' : 'st';
  const history = (usageSettings.history || [])
    .filter((h) => Number.isFinite(Number(h[key])) && usageKeyToDate(h.d) >= new Date(now - 30 * USAGE_DAY_MS));
  let rate = 0;
  if (history.length) {
    const oldest = history[0];
    const days = (now - usageKeyToDate(oldest.d)) / USAGE_DAY_MS;
    if (days >= 1) rate = Math.max(0, (current - Number(oldest[key])) / days);
  }
  const remaining = Math.max(0, (cycle.end - now) / USAGE_DAY_MS);
  const projected = current + rate * remaining;
  let reach = null;
  if (current < metric.limit && rate > 0) {
    const daysLeft = (metric.limit - current) / rate;
    if (daysLeft <= 180) reach = new Date(now.getTime() + daysLeft * USAGE_DAY_MS);
  }
  return { current, rate, projected, reach, hasData: !!usageStats, history: history.length };
}

function usageEvaluate(metric, cycle, now) {
  let r;
  if (metric.kind === 'cycle') r = usageCycleMetric(metric, cycle, now);
  else if (metric.kind === 'size') r = usageSizeMetric(metric, cycle, now);
  else r = { current: Number(usageStats && usageStats.mau) || 0, rate: 0, projected: Number(usageStats && usageStats.mau) || 0, reach: null, hasData: !!usageStats };

  const pctNow = r.current / metric.limit;
  const pctProj = r.projected / metric.limit;
  const worst = Math.max(pctNow, pctProj);
  r.pctNow = pctNow;
  r.pctProj = pctProj;
  r.level = pctNow >= 1 ? 'over' : worst >= 1 || (r.reach && metric.kind === 'size' && r.reach - now < 60 * USAGE_DAY_MS) ? 'danger' : worst >= 0.7 ? 'warn' : 'ok';
  return r;
}

function usageForecastText(metric, r, cycle) {
  const endText = usageShortDate(cycle.end);
  if (r.level === 'over') {
    return `Ya pasaste el límite. Supabase puede pausar el servicio hasta el ${endText}, cuando empieza el siguiente ciclo.`;
  }
  if (metric.kind === 'cycle') {
    if (!r.hasData) return 'Aún no hay visitas registradas para calcular el ritmo.';
    const projText = `${usageFormat(r.projected, metric)} (${Math.round(r.pctProj * 100)}%)`;
    if (r.reach) return `Al ritmo actual (${usageFormat(r.rate, metric)} por día) llegarías al límite el ${usageShortDate(r.reach)}, antes de que cierre el ciclo el ${endText}.`;
    if (r.level === 'warn') return `Al ritmo actual cerrarás el ciclo con ${projText}. Estás cerca del límite.`;
    return `Al ritmo actual (${usageFormat(r.rate, metric)} por día) cerrarás el ciclo con ${projText}. Vas bien.`;
  }
  if (metric.kind === 'size') {
    if (r.reach) return `Crece unos ${usageFormat(r.rate, metric)} por día. A este ritmo llegaría al límite el ${usageShortDate(r.reach)}.`;
    if (r.history === 0 || r.rate === 0) return r.level === 'warn' ? 'Está cerca del límite. Borra fotos o productos que ya no uses.' : 'Sin crecimiento notable. No se reinicia cada mes: es lo que tienes guardado.';
    return `Crece unos ${usageFormat(r.rate, metric)} por día. Faltan más de 6 meses para el límite.`;
  }
  return r.level === 'ok' ? 'Muy lejos del límite. Solo cuenta a quien entra al panel.' : 'Revisa quién está entrando al panel.';
}

function usageEl(id) {
  return document.getElementById(id);
}

function usageSetBadge(level, text) {
  const badge = usageEl('usage-badge');
  if (!badge) return;
  badge.className = `usage-badge level-${level}`;
  badge.textContent = text;
}

function renderUsageChart(cycle, now) {
  const wrap = usageEl('usage-chart-wrap');
  const chart = usageEl('usage-chart');
  if (!wrap || !chart) return;
  const metric = USAGE_METRICS[0];
  const factor = usageCalibFactor(metric);
  const tracking = usageTrackingStart();
  if (!tracking) {
    wrap.hidden = true;
    return;
  }
  const days = [];
  for (let i = 13; i >= 0; i -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    days.push({ key: usageDayKey(d), date: d, value: factor * usageDayValue(metric.field, usageDayKey(d)) });
  }
  const daily = metric.limit / cycle.length;
  const max = Math.max(daily * 1.25, ...days.map((d) => d.value)) || 1;
  chart.innerHTML = '';
  days.forEach((d, i) => {
    const bar = document.createElement('span');
    bar.className = `usage-col${d.value > daily ? ' high' : ''}${i === days.length - 1 ? ' today' : ''}`;
    bar.style.setProperty('--h', `${Math.max(2, (d.value / max) * 100).toFixed(1)}%`);
    bar.style.setProperty('--i', i);
    bar.title = `${usageShortDate(d.date)}: ${usageFormat(d.value, metric)}`;
    chart.appendChild(bar);
  });
  const line = document.createElement('span');
  line.className = 'usage-line';
  line.style.bottom = `${((daily / max) * 100).toFixed(1)}%`;
  line.setAttribute('aria-hidden', 'true');
  chart.appendChild(line);
  usageEl('usage-chart-legend').textContent = `Línea punteada: máximo por día para no pasarte (${usageFormat(daily, metric)}).`;
  wrap.hidden = false;
}

function renderUsage() {
  const list = usageEl('usage-list');
  if (!list || !usageStats) return;
  const now = new Date();
  const cycle = usageCycle(usageSettings.cycle_day, now);
  const daysLeft = Math.max(0, Math.ceil((cycle.end - now) / USAGE_DAY_MS));
  usageEl('usage-cycle').textContent = `Ciclo del ${usageShortDate(cycle.start)} al ${usageShortDate(cycle.end)} · ${daysLeft === 1 ? 'queda 1 día' : `quedan ${daysLeft} días`}`;

  const order = { ok: 0, warn: 1, danger: 2, over: 3 };
  let worst = 'ok';
  const alerts = [];
  list.innerHTML = '';

  USAGE_METRICS.forEach((metric, index) => {
    const r = usageEvaluate(metric, cycle, now);
    if (order[r.level] > order[worst]) worst = r.level;
    if (r.level === 'over') alerts.push(`${metric.name}: ya pasó el límite`);
    else if (r.level === 'danger') alerts.push(`${metric.name}: ${r.reach ? `llegaría al límite el ${usageShortDate(r.reach)}` : 'se pasaría del límite'}`);

    const item = document.createElement('div');
    item.className = `usage-item level-${r.level}`;
    item.style.setProperty('--i', index);
    item.innerHTML = `
      <div class="usage-row">
        <span class="usage-name"></span>
        <span class="usage-value"></span>
      </div>
      <p class="usage-desc"></p>
      <div class="usage-bar" role="img">
        <span class="usage-proj"></span>
        <span class="usage-fill"></span>
      </div>
      <p class="usage-forecast"></p>
    `;
    item.querySelector('.usage-name').textContent = metric.name;
    item.querySelector('.usage-value').textContent = `${usageFormat(r.current, metric)} de ${usageLimitText(metric)} · ${r.pctNow < 0.01 && r.current > 0 ? '<1' : Math.round(r.pctNow * 100)}%`;
    item.querySelector('.usage-desc').textContent = metric.desc;
    item.querySelector('.usage-bar').setAttribute('aria-label', `${Math.round(r.pctNow * 100)}% usado, ${Math.round(r.pctProj * 100)}% estimado al cierre`);
    item.querySelector('.usage-forecast').textContent = usageForecastText(metric, r, cycle);
    list.appendChild(item);
    requestAnimationFrame(() => requestAnimationFrame(() => {
      item.querySelector('.usage-fill').style.width = `${Math.min(100, r.pctNow * 100).toFixed(1)}%`;
      item.querySelector('.usage-proj').style.width = `${Math.min(100, r.pctProj * 100).toFixed(1)}%`;
    }));
  });

  const labels = { ok: 'Todo bien', warn: 'Atento', danger: 'En riesgo', over: 'Límite superado' };
  usageSetBadge(worst, labels[worst]);

  const alert = usageEl('usage-alert');
  if (alerts.length) {
    alert.textContent = `${alerts.join(' · ')}. Revisa abajo qué hacer.`;
    alert.hidden = false;
  } else {
    alert.hidden = true;
  }

  const cached = usageCycleMetric(USAGE_METRICS[0], cycle, now);
  const notes = [];
  const tracking = usageTrackingStart();
  if (!tracking) notes.push('El conteo empieza con la primera visita a la tienda.');
  else if (cached.partial) notes.push(`Se mide desde el ${usageShortDate(tracking)}. Para más precisión, ajústalo con los datos reales de Supabase.`);
  else if (usageSettings.calib && usageSettings.calib.date) notes.push(`Ajustado con datos reales el ${usageShortDate(usageSettings.calib.date)}.`);
  notes.push('Son cálculos aproximados; el dato exacto siempre está en Supabase.');
  usageEl('usage-note').textContent = notes.join(' ');

  renderUsageChart(cycle, now);

  if ((worst === 'danger' || worst === 'over') && typeof showToast === 'function') {
    let shown = false;
    try { shown = sessionStorage.getItem(USAGE_ALERT_KEY) === '1'; } catch (e) {}
    if (!shown) {
      try { sessionStorage.setItem(USAGE_ALERT_KEY, '1'); } catch (e) {}
      setTimeout(() => showToast(`Atención: ${alerts[0].replace(': ', ' ')}`), 2600);
    }
  }
}

async function readUsageSettings() {
  const { data, error } = await supabaseClient.from('site_settings').select('value').eq('key', 'usage').limit(1);
  if (error) return;
  const row = Array.isArray(data) ? data[0] : data;
  if (row && row.value && typeof row.value === 'object') {
    usageSettings = {
      cycle_day: Number(row.value.cycle_day) || USAGE_DEFAULT_CYCLE_DAY,
      calib: row.value.calib || null,
      history: Array.isArray(row.value.history) ? row.value.history : [],
    };
  }
}

async function saveUsageSettings() {
  if (DEMO_MODE) return { error: null };
  return supabaseClient
    .from('site_settings')
    .upsert({ key: 'usage', value: usageSettings, updated_at: new Date().toISOString() }, { onConflict: 'key' });
}

async function recordUsageHistory() {
  if (!usageStats) return;
  const today = usageDayKey(new Date());
  const history = (usageSettings.history || []).filter((h) => h && h.d && h.d !== today);
  history.push({ d: today, db: Number(usageStats.db_bytes) || 0, st: Number(usageStats.storage_bytes) || 0 });
  const had = (usageSettings.history || []).some((h) => h && h.d === today);
  usageSettings.history = history.slice(-60);
  if (!had) await saveUsageSettings();
}

function demoUsageStats() {
  const now = new Date();
  const days = [];
  for (let i = 24; i >= 0; i -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    const wave = 1 + 0.35 * Math.sin(i / 2);
    days.push({ day: usageDayKey(d), views: Math.round(60 * wave), image_bytes: Math.round(95e6 * wave), api_bytes: Math.round(4e6 * wave) });
  }
  return {
    db_bytes: 28e6,
    storage_bytes: 52e6,
    storage_files: 64,
    mau: 1,
    first_visit: new Date(now - 24 * USAGE_DAY_MS).toISOString(),
    days,
  };
}

function usageMissingSql(error) {
  const msg = `${error && error.message ? error.message : ''} ${error && error.code ? error.code : ''}`;
  return /usage_stats|site_visits|could not find|does not exist|schema cache|PGRST202|42883/i.test(msg);
}

async function loadUsagePanel() {
  if (usageLoading || !usageEl('usage-list')) return;
  usageLoading = true;
  usageSetBadge('loading', 'Calculando');
  const refresh = usageEl('usage-refresh');
  if (refresh) refresh.classList.add('spinning');

  try {
    if (DEMO_MODE) {
      usageStats = demoUsageStats();
      usageSettings = {
        cycle_day: USAGE_DEFAULT_CYCLE_DAY,
        calib: null,
        history: [{ d: usageDayKey(new Date(Date.now() - 20 * USAGE_DAY_MS)), db: 26e6, st: 40e6 }],
      };
    } else {
      await readUsageSettings();
      const cycle = usageCycle(usageSettings.cycle_day);
      const { data, error } = await supabaseClient.rpc('usage_stats', { p_since: cycle.start.toISOString() });
      if (error) {
        usageStats = null;
        usageEl('usage-list').innerHTML = `<p class="usage-empty">${usageMissingSql(error)
          ? 'Falta un paso: ejecuta <strong>supabase/add_usage_stats.sql</strong> en el SQL Editor de Supabase para activar esta sección.'
          : 'No pude leer el uso ahora. Si Supabase está bloqueado por el límite, esta sección vuelve a funcionar cuando se desbloquee.'}</p>`;
        usageSetBadge('loading', 'Sin datos');
        usageEl('usage-chart-wrap').hidden = true;
        usageEl('usage-alert').hidden = true;
        usageEl('usage-note').textContent = '';
        return;
      }
      usageStats = typeof data === 'string' ? JSON.parse(data) : data;
      await recordUsageHistory();
    }
    fillUsageForm();
    renderUsage();
  } catch (e) {
    usageSetBadge('loading', 'Sin datos');
  } finally {
    usageLoading = false;
    if (refresh) refresh.classList.remove('spinning');
  }
}

function fillUsageForm() {
  const day = usageEl('calib-day');
  if (day) day.value = usageSettings.cycle_day || USAGE_DEFAULT_CYCLE_DAY;
}

function parseUsageGb(value) {
  const text = String(value || '').trim().replace(/\s|gb/gi, '');
  if (!text) return null;
  const normalized = text.includes(',') && !text.includes('.') ? text.replace(',', '.') : text.replace(/,/g, '');
  const n = Number(normalized);
  return Number.isFinite(n) && n >= 0 ? n * USAGE_GB : NaN;
}

function setupUsagePanel() {
  const link = usageEl('usage-supabase-link');
  if (link && typeof SUPABASE_URL === 'string') {
    try {
      const ref = new URL(SUPABASE_URL).hostname.split('.')[0];
      link.href = `https://supabase.com/dashboard/project/${ref}`;
    } catch (e) {
      link.href = 'https://supabase.com/dashboard';
    }
  }

  const refresh = usageEl('usage-refresh');
  if (refresh) refresh.addEventListener('click', loadUsagePanel);

  const form = usageEl('usage-calib-form');
  if (!form) return;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const status = usageEl('calib-status');
    const cached = parseUsageGb(usageEl('calib-cached').value);
    const egress = parseUsageGb(usageEl('calib-egress').value);
    const day = Math.round(Number(usageEl('calib-day').value));

    if (Number.isNaN(cached) || Number.isNaN(egress)) {
      status.textContent = 'Escribe solo números, por ejemplo 1.25';
      status.classList.add('error');
      return;
    }
    if (!(day >= 1 && day <= 28)) {
      status.textContent = 'El día del ciclo debe estar entre 1 y 28.';
      status.classList.add('error');
      return;
    }

    usageSettings.cycle_day = day;
    if (cached !== null || egress !== null) {
      const now = new Date();
      usageSettings.calib = {
        date: now.toISOString(),
        cycle_start: usageDayKey(usageCycle(day, now).start),
        cached,
        egress,
      };
    }

    const btn = form.querySelector('button[type="submit"]');
    btn.disabled = true;
    const { error } = await saveUsageSettings();
    btn.disabled = false;
    if (error) {
      status.textContent = 'No se pudo guardar: ' + (typeof friendlyDbError === 'function' ? friendlyDbError(error) : error.message);
      status.classList.add('error');
      return;
    }
    status.textContent = '';
    status.classList.remove('error');
    usageEl('calib-cached').value = '';
    usageEl('calib-egress').value = '';
    usageEl('usage-calib').open = false;
    if (typeof showToast === 'function') showToast('Uso actualizado con los datos reales');
    if (usageStats) renderUsage();
    else loadUsagePanel();
  });
}

document.addEventListener('DOMContentLoaded', setupUsagePanel);
