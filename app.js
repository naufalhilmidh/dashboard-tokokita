const byId = id => document.getElementById(id);
const period = byId('period');
const start = byId('start');
const end = byId('end');
const money = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 });
const decimal = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 });
const monthFormat = new Intl.DateTimeFormat('id-ID', { month: 'short', year: 'numeric', timeZone: 'UTC' });
const dateFormat = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const rupiah = value => 'Rp' + money.format(value);
const compact = value => value >= 1e9 ? 'Rp' + decimal.format(value / 1e9) + ' M'
  : value >= 1e6 ? 'Rp' + decimal.format(value / 1e6) + ' jt'
  : value >= 1e3 ? 'Rp' + decimal.format(value / 1e3) + ' rb' : rupiah(value);
const profit = item => item.revenue - item.cost;
const margin = item => item.revenue ? profit(item) * 100 / item.revenue : null;
const percent = value => value === null ? '—' : decimal.format(value) + '%';
const monthLabel = month => monthFormat.format(new Date(month + '-01'));
const maxDate = (first, second) => first > second ? first : second;
const minDate = (first, second) => first < second ? first : second;
let rows = [];
let earliest;
let latest;
let metric = 'revenue';
let view;
let kpiFrame;
const displayedKpis = {};

function renderKpis(total, hasItems) {
  cancelAnimationFrame(kpiFrame);
  const next = {
    revenue: hasItems ? total.revenue : null,
    cost: hasItems ? total.cost : null,
    profit: hasItems ? profit(total) : null,
    margin: margin(total)
  };
  const previous = { ...displayedKpis };
  const entries = Object.entries(next);
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  for (const [id, target] of entries) {
    const node = byId(id);
    node.title = target === null ? '' : id === 'margin' ? percent(target) : rupiah(target);
    node.setAttribute('aria-label', target === null ? 'Tidak ada nilai' : node.title);
  }

  const paint = progress => {
    for (const [id, target] of entries) {
      const from = previous[id] ?? 0;
      const value = target === null || progress === 1 ? target : from + (target - from) * progress;
      displayedKpis[id] = value;
      byId(id).textContent = value === null ? '—' : id === 'margin' ? percent(value) : compact(value);
    }
  };

  if (!hasItems || reducedMotion || entries.every(([id, target]) => target === previous[id])) {
    paint(1);
    return;
  }

  let started;
  function tick(now) {
    started ??= now;
    const progress = Math.min(1, (now - started) / 680);
    paint(1 - (1 - progress) ** 3);
    if (progress < 1) kpiFrame = requestAnimationFrame(tick);
  }

  paint(0);
  kpiFrame = requestAnimationFrame(tick);
}

function totals(items) {
  return items.reduce((sum, item) => ({
    revenue: sum.revenue + item.revenue,
    cost: sum.cost + item.cost
  }), { revenue: 0, cost: 0 });
}

function groups(items, keyFor, labelFor = keyFor) {
  const grouped = new Map();
  for (const item of items) {
    const key = keyFor(item);
    if (!grouped.has(key)) grouped.set(key, { label: labelFor(item), revenue: 0, cost: 0 });
    const group = grouped.get(key);
    group.revenue += item.revenue;
    group.cost += item.cost;
  }
  return [...grouped.values()].sort((first, second) =>
    second.revenue - first.revenue || first.label.localeCompare(second.label, 'id'));
}

function rank(id, items) {
  const list = byId(id);
  list.replaceChildren();
  if (!items.length) {
    const empty = document.createElement('li');
    empty.textContent = 'Tidak ada data.';
    list.append(empty);
    return;
  }
  for (const item of items.slice(0, 4)) {
    const entry = document.createElement('li');
    entry.tabIndex = 0;
    entry.style.setProperty('--motion-delay', (list.children.length * 45) + 'ms');
    const label = document.createElement('div');
    label.className = 'bar-label';
    const name = document.createElement('span');
    name.textContent = item.label;
    const value = document.createElement('strong');
    value.textContent = compact(item.revenue);
    value.title = rupiah(item.revenue);
    label.append(name, value);
    const track = document.createElement('div');
    track.className = 'bar-track';
    track.setAttribute('aria-hidden', 'true');
    const fill = document.createElement('span');
    fill.className = 'bar-fill';
    fill.style.width = (items[0].revenue ? item.revenue / items[0].revenue * 100 : 0) + '%';
    track.append(fill);
    entry.append(label, track);
    list.append(entry);
  }
}

function svg(tag, attributes = {}, content) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  if (content !== undefined) node.textContent = content;
  return node;
}

function chart(id, height, label, animate) {
  const host = byId(id);
  host.replaceChildren();
  const width = Math.max(220, host.clientWidth);
  const plot = svg('svg', {
    viewBox: [0, 0, width, height].join(' '), role: 'group', 'aria-label': label,
    class: animate ? 'chart-motion' : ''
  });
  const tooltip = document.createElement('div');
  tooltip.className = 'tooltip';
  tooltip.hidden = true;
  host.append(plot, tooltip);
  return { plot, tooltip, width, height, left: 63, right: width - 18, top: 22, bottom: height - 43 };
}

function point(graph, x, y, label, partial = false) {
  const marker = svg('circle', {
    cx: x, cy: y, r: 5, class: 'data-dot' + (partial ? ' partial' : ''),
    tabindex: 0, role: 'img', 'aria-label': label
  });
  const show = () => {
    graph.tooltip.textContent = label;
    graph.tooltip.hidden = false;
    graph.tooltip.style.left = Math.max(0, Math.min(x + 9, graph.width - graph.tooltip.offsetWidth)) + 'px';
    graph.tooltip.style.top = Math.max(0, y - graph.tooltip.offsetHeight - 8) + 'px';
  };
  const hide = () => { graph.tooltip.hidden = true; };
  marker.addEventListener('mouseenter', show);
  marker.addEventListener('focus', show);
  marker.addEventListener('click', () => marker.focus());
  marker.addEventListener('mouseleave', () => { if (document.activeElement !== marker) hide(); });
  marker.addEventListener('blur', hide);
  graph.plot.append(marker);
}

function emptyChart(id) {
  const message = document.createElement('p');
  message.className = 'empty';
  message.textContent = 'Tidak ada data untuk ditampilkan.';
  byId(id).replaceChildren(message);
}

function niceStep(maximum) {
  if (maximum <= 0) return 1;
  const raw = maximum / 4;
  const scale = 10 ** Math.floor(Math.log10(raw));
  return [1, 2, 2.5, 5, 10].find(factor => factor * scale >= raw) * scale;
}

function verticalScale(graph, floor, ceiling, format) {
  const factor = value => graph.bottom - (value - floor) / (ceiling - floor) * (graph.bottom - graph.top);
  for (let index = 0; index <= 4; index++) {
    const value = floor + (ceiling - floor) * index / 4;
    const y = factor(value);
    graph.plot.append(svg('line', { x1: graph.left, x2: graph.right, y1: y, y2: y, class: 'gridline' }),
      svg('text', { x: graph.left - 8, y: y + 4, 'text-anchor': 'end' }, format(value)));
  }
  return factor;
}

function monthsBetween(from, to) {
  const months = [];
  const cursor = new Date(from.slice(0, 7) + '-01');
  while (cursor.toISOString().slice(0, 7) <= to.slice(0, 7)) {
    months.push(cursor.toISOString().slice(0, 7));
    cursor.setUTCMonth(cursor.getUTCMonth() + 1);
  }
  return months;
}

function renderTrend(animate = true) {
  const note = byId('trend-note');
  note.hidden = true;
  if (!view.items.length) return emptyChart('trend');
  const { items, from, to } = view;
  const series = new Map(groups(items, item => item.date.slice(0, 7)).map(item => [item.label, item]));
  const chartData = monthsBetween(from, to).map(month => {
    const item = series.get(month);
    const monthEnd = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).toISOString().slice(0, 10);
    return { month, value: item ? (metric === 'revenue' ? item.revenue : profit(item)) : null,
      partial: from > month + '-01' || to < monthEnd };
  });
  const graph = chart('trend', 292, metric === 'revenue' ? 'Omzet per bulan' : 'Laba kotor per bulan', animate);
  const values = chartData.flatMap(item => item.value === null ? [] : [item.value]);
  const step = niceStep(Math.max(...values, 0) - Math.min(...values, 0));
  const floor = Math.floor(Math.min(...values, 0) / step) * step;
  const ceiling = Math.max(floor + step, Math.ceil(Math.max(...values, 0) / step) * step);
  const scale = verticalScale(graph, floor, ceiling, compact);
  const stride = Math.max(1, Math.ceil(chartData.length / Math.max(2, Math.floor((graph.right - graph.left) / 72))));
  let run = [];
  const runs = [];
  const dots = [];
  chartData.forEach((item, index) => {
    const x = chartData.length === 1 ? (graph.left + graph.right) / 2 :
      graph.left + index / (chartData.length - 1) * (graph.right - graph.left);
    if (index % stride === 0 || (index === chartData.length - 1 && index % stride >= stride * .75)) {
      graph.plot.append(svg('text', { x, y: graph.bottom + 24, 'text-anchor':
        chartData.length === 1 ? 'middle' : index === 0 ? 'start' : index === chartData.length - 1 ? 'end' : 'middle' },
      monthLabel(item.month) + (item.partial ? '*' : '')));
    }
    if (item.value === null) {
      if (run.length) runs.push(run);
      run = [];
    } else {
      const dot = { ...item, x, y: scale(item.value) };
      dots.push(dot);
      run.push(dot);
    }
  });
  if (run.length) runs.push(run);
  for (const segment of runs) {
    const path = segment.map(dot => dot.x + ',' + dot.y).join(' ');
    graph.plot.append(svg('polygon', { class: 'trend-area', points: segment[0].x + ',' + scale(0) + ' ' + path +
      ' ' + segment.at(-1).x + ',' + scale(0) }),
    svg('polyline', { class: 'trend-line', points: path, pathLength: 1 }));
  }
  for (const dot of dots) point(graph, dot.x, dot.y,
    monthLabel(dot.month) + (dot.partial ? ' (parsial)' : '') + ' · ' + rupiah(dot.value), dot.partial);
  const notes = [];
  if (chartData.some(item => item.partial)) {
    notes.push('Cincin dan tanda * menunjukkan bulan yang hanya tercakup sebagian.');
    if (to === latest && latest === '2021-04-20') notes.push('Data April 2021 berhenti pada tanggal 20.');
  }
  if (chartData.some(item => item.value === null)) notes.push('Jeda garis menunjukkan bulan tanpa baris penjualan tercatat.');
  if (metric === 'revenue') {
    const highlights = items.filter(item =>
      (item.date === '2020-03-15' && item.code === '200405') ||
      (item.date === '2020-04-20' && item.code === '200406'));
    if (highlights.length) notes.push('Pendorong lonjakan: ' + highlights.map(item =>
      monthLabel(item.date.slice(0, 7)) + ' — ' + item.product + ' (' + compact(item.revenue) + ')').join('; ') + '.');
  }
  note.textContent = notes.join(' ');
  note.hidden = !notes.length;
}

function renderScatter(animate = true) {
  const note = byId('scatter-note');
  note.hidden = true;
  const categories = view.categories.filter(item => margin(item) !== null);
  if (!categories.length) return emptyChart('scatter');
  const graph = chart('scatter', 310, 'Omzet dan margin kotor per kategori', animate);
  const overall = margin(view.total);
  const margins = categories.map(margin);
  const bottomMargin = Math.min(0, Math.floor(Math.min(...margins) / 10) * 10);
  const topMargin = Math.max(10, Math.ceil(Math.max(...margins) / 10) * 10);
  const scaleY = verticalScale(graph, bottomMargin, topMargin, percent);
  const maximum = niceStep(categories[0].revenue) * 4;
  const scaleX = value => graph.left + value / maximum * (graph.right - graph.left);
  const ticks = graph.width < 460 ? 2 : 4;
  for (let index = 0; index <= ticks; index++) {
    const value = maximum * index / ticks;
    graph.plot.append(svg('text', { x: scaleX(value), y: graph.bottom + 17,
      'text-anchor': index === ticks ? 'end' : 'middle' }, compact(value)));
  }
  graph.plot.append(svg('text', { x: graph.left, y: 12 }, 'Margin kotor'),
    svg('text', { x: graph.right, y: graph.height - 4, 'text-anchor': 'end' }, 'Omzet'));
  if (overall !== null) graph.plot.append(svg('line', { x1: graph.left, x2: graph.right,
    y1: scaleY(overall), y2: scaleY(overall), class: 'benchmark' }));
  for (const item of categories.slice().reverse()) point(graph, scaleX(item.revenue), scaleY(margin(item)),
    item.label + ' · ' + rupiah(item.revenue) + ' · Margin ' + percent(margin(item)));
  const leader = categories[0];
  const comparison = margin(leader) < overall ? 'di bawah' : margin(leader) > overall ? 'di atas' : 'sama dengan';
  note.textContent = leader.label + ' menyumbang ' + percent(leader.revenue * 100 / view.total.revenue) +
    ' omzet dengan margin ' + percent(margin(leader)) + ', ' + comparison + ' margin gabungan (' + percent(overall) + ').';
  note.hidden = false;
}

function render() {
  const custom = period.value === 'custom';
  byId('custom-range').hidden = !custom;
  const all = period.value === 'all';
  const from = custom ? start.value : all ? earliest : maxDate(earliest, period.value + '-01-01');
  const to = custom ? end.value : all ? latest : minDate(latest, period.value + '-12-31');
  const valid = Boolean(from && to && from >= earliest && to <= latest && from <= to);
  const status = byId('status');
  status.hidden = valid;
  status.textContent = valid ? '' : 'Pilih rentang tanggal yang valid dalam periode data.';
  const items = valid ? rows.filter(item => item.date >= from && item.date <= to) : [];
  byId('coverage').textContent = valid ? dateFormat.format(new Date(from)) + ' – ' +
    dateFormat.format(new Date(to)) + ' · ' + items.length + ' baris penjualan' : 'Rentang belum valid';
  const total = totals(items);
  const categories = groups(items, item => item.category);
  renderKpis(total, items.length > 0);
  rank('category', categories);
  rank('city', groups(items, item => item.city));
  rank('product', groups(items, item => JSON.stringify([item.code, item.product]), item => item.product));
  view = { items, from, to, total, categories };
  chartWidth = byId('trend').clientWidth;
  renderTrend();
  renderScatter();
}

for (const control of [period, start, end]) control.addEventListener('change', render);
for (const button of document.querySelectorAll('[data-metric]')) {
  button.addEventListener('click', () => {
    metric = button.dataset.metric;
    for (const option of document.querySelectorAll('[data-metric]')) {
      option.setAttribute('aria-pressed', String(option === button));
    }
    if (view) renderTrend();
  });
}
let chartWidth;
new ResizeObserver(([entry]) => {
  const width = Math.round(entry.contentRect.width);
  if (!view || chartWidth === width) return;
  chartWidth = width;
  renderTrend(false);
  renderScatter(false);
}).observe(byId('trend'));

async function initialize() {
  try {
    const response = await fetch('/api/sales');
    if (!response.ok) throw new Error('Dataset gagal dimuat');
    rows = await response.json();
    if (!rows.length) throw new Error('Dataset kosong');
    const dates = rows.map(item => item.date).sort();
    earliest = dates[0];
    latest = dates.at(-1);
    for (const control of [start, end]) {
      control.min = earliest;
      control.max = latest;
    }
    start.value = earliest;
    end.value = latest;
    period.disabled = false;
    render();
  } catch (error) {
    byId('coverage').textContent = 'Data tidak tersedia';
    byId('status').textContent = 'Gagal memuat data. Pastikan server dashboard berjalan, lalu muat ulang halaman.';
    byId('status').hidden = false;
    console.error(error);
  }
}

initialize();
