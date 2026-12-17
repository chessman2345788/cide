const serviceSelect = document.querySelector('#service');
const fromInput = document.querySelector('#from');
const toInput = document.querySelector('#to');
const number = value => new Intl.NumberFormat().format(value);
const percent = value => `${(value * 100).toFixed(2)}%`;
const money = value => new Intl.NumberFormat(undefined, { style: 'currency', currency: 'USD' }).format(value);

function addText(parent, tag, text, className) {
  const node = document.createElement(tag);
  node.textContent = text;
  if (className) node.className = className;
  parent.append(node);
  return node;
}

function sparkline(series) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 126 32'); svg.setAttribute('class', 'spark'); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', 'Daily request volume sparkline');
  const max = Math.max(...series.map(point => point.requests), 1);
  const coords = series.map((point, index) => `${series.length < 2 ? 63 : index * 126 / (series.length - 1)},${29 - point.requests / max * 25}`).join(' ');
  const line = document.createElementNS(svg.namespaceURI, 'polyline');
  line.setAttribute('points', coords); line.setAttribute('fill', 'none'); line.setAttribute('stroke', 'currentColor'); line.setAttribute('stroke-width', '2');
  svg.append(line); return svg;
}

function render(data, issues) {
  document.querySelector('#error-rate').textContent = percent(data.totals.errorRate);
  document.querySelector('#latency').textContent = data.totals.p95Ms === null ? 'No data' : `${Math.round(data.totals.p95Ms)} ms`;
  document.querySelector('#cost').textContent = money(data.totals.costUsd);
  document.querySelector('#cost-rate').textContent = `Cost per 1k requests: ${money(data.totals.costPer1k)}`;
  document.querySelector('#attention-count').textContent = `${data.attention.length} flagged`;
  document.querySelector('#service-count').textContent = `${data.services.length} services`;
  document.querySelector('#updated').textContent = `${number(data.totals.requests)} requests in selected range`;
  const attention = document.querySelector('#attention'); attention.replaceChildren();
  if (!data.attention.length) addText(attention, 'p', 'No services crossed the attention thresholds in this range.', 'quiet');
  for (const item of data.attention) { const card = addText(attention, 'article', '', 'attention-card'); addText(card, 'strong', item.service); addText(card, 'p', item.reason); }
  const body = document.querySelector('#services'); body.replaceChildren();
  for (const item of data.services) {
    const row = document.createElement('tr');
    for (const value of [item.service, number(item.requests), percent(item.errorRate), item.p95Ms === null ? '—' : `${Math.round(item.p95Ms)} ms`, money(item.costUsd)]) addText(row, 'td', value);
    const chartCell = document.createElement('td'); chartCell.append(sparkline(item.series)); row.append(chartCell); body.append(row);
  }
  document.querySelector('#issue-count').textContent = `(${issues.length})`;
  const list = document.querySelector('#issues'); list.replaceChildren();
  for (const issue of issues) addText(list, 'li', `${issue.date || 'Dataset'} · ${issue.service || 'data'}: ${issue.detail}`);
}

async function refresh() {
  const params = new URLSearchParams();
  if (serviceSelect.value) params.set('service', serviceSelect.value);
  if (fromInput.value) params.set('from', fromInput.value);
  if (toInput.value) params.set('to', toInput.value);
  const [dashboardResponse, qualityResponse] = await Promise.all([fetch(`/api/dashboard?${params}`), fetch('/api/quality')]);
  const dashboard = await dashboardResponse.json();
  if (!dashboardResponse.ok) { document.querySelector('#attention').textContent = dashboard.error; return; }
  render(dashboard, (await qualityResponse.json()).issues);
}

async function start() {
  const quality = await fetch('/api/quality').then(response => response.json());
  const serviceNames = [...new Set(quality.issues.filter(issue => issue.service).map(issue => issue.service))];
  const initial = await fetch('/api/dashboard').then(response => response.json());
  for (const item of initial.services) serviceNames.push(item.service);
  for (const name of [...new Set(serviceNames)].sort()) { const option = document.createElement('option'); option.value = name; option.textContent = name; serviceSelect.append(option); }
  serviceSelect.addEventListener('change', refresh); fromInput.addEventListener('change', refresh); toInput.addEventListener('change', refresh);
  render(initial, quality.issues);
}
start().catch(error => { document.querySelector('#attention').textContent = `Could not load dashboard: ${error.message}`; });
