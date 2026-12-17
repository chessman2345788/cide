const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { loadData, SERVICES } = require('./src/data');
const { dashboard } = require('./src/metrics');

const ROOT = path.join(__dirname, 'public');
const PORT = Number(process.env.PORT) || 3000;
let data;
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml' };
function send(res, status, body, type = 'application/json; charset=utf-8') { res.writeHead(status, { 'Content-Type': type, 'X-Content-Type-Options': 'nosniff' }); res.end(type.startsWith('application/json') ? JSON.stringify(body) : body); }
function handler(req, res) {
  const url = new URL(req.url, 'http://localhost');
  if (req.method !== 'GET') return send(res, 405, { error: 'GET requests only.' });
  if (url.pathname === '/api/quality') return send(res, 200, { issues: data.issues });
  if (url.pathname === '/api/dashboard') {
    const service = url.searchParams.get('service') || '';
    const from = url.searchParams.get('from') || '';
    const to = url.searchParams.get('to') || '';
    if (service && !SERVICES.includes(service)) return send(res, 400, { error: `Unknown service: ${service}` });
    for (const [name, date] of [['from', from], ['to', to]]) if (date && (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(`${date}T00:00:00Z`)) || new Date(`${date}T00:00:00Z`).toISOString().slice(0,10) !== date)) return send(res, 400, { error: `Invalid ${name} date; use a real YYYY-MM-DD date.` });
    if (from && to && from > to) return send(res, 400, { error: 'from must be on or before to.' });
    return send(res, 200, dashboard(data.rows, service, from, to));
  }
  let target;
  try { target = decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname); } catch { return send(res, 400, { error: 'Invalid path.' }); }
  const file = path.resolve(ROOT, `.${target}`);
  if (!file.startsWith(`${ROOT}${path.sep}`) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return send(res, 404, { error: 'Not found.' });
  send(res, 200, fs.readFileSync(file), MIME[path.extname(file)] || 'application/octet-stream');
}
function createServer(initialData = loadData()) { data = initialData; return http.createServer(handler); }
if (require.main === module) createServer().listen(PORT, () => console.log(`Dashboard listening at http://localhost:${PORT}`));
module.exports = { createServer };
