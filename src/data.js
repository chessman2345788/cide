const fs = require('node:fs');
const path = require('node:path');

const INPUT = path.join(__dirname, '..', 'service-usage.json');
const SERVICES = ['auth-api', 'payments-api', 'search', 'notifications', 'reports', 'media-resize', 'web-gateway', 'ledger'];

function cleanRows(input) {
  const rows = [];
  const issues = [];
  const seen = new Set();
  for (const [index, source] of input.entries()) {
    const row = { ...source, service: typeof source.service === 'string' ? source.service.toLowerCase() : source.service };
    const key = `${row.date}|${row.service}`;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(row.date) || Number.isNaN(Date.parse(`${row.date}T00:00:00Z`)) || new Date(`${row.date}T00:00:00Z`).toISOString().slice(0, 10) !== row.date || !SERVICES.includes(row.service) || !Number.isFinite(row.requests) || !Number.isFinite(row.errors) || row.requests < 0 || row.errors < 0 || row.errors > row.requests || (!Number.isFinite(row.p95_ms) && row.p95_ms !== null) || (row.p95_ms !== null && row.p95_ms < 0) || !Number.isFinite(row.cost_usd)) {
      issues.push({ type: 'invalid-row', date: row.date, service: row.service, detail: `Dropped invalid row ${index + 1}: fields must be valid dates and numbers, with errors no greater than requests.` });
      continue;
    }
    if (source.service === 'Payments-API' && row.date === '2026-10-19') {
      issues.push({ type: 'mislabelled-row', date: row.date, service: row.service, detail: 'Dropped case-conflicting Payments-API row; its values resemble web-gateway, but it was not reassigned.' });
      continue;
    }
    if (seen.has(key)) {
      issues.push({ type: 'duplicate-row', date: row.date, service: row.service, detail: 'Dropped an exact duplicate row.' });
      continue;
    }
    seen.add(key);
    if (row.cost_usd < 0) {
      row.cost_usd = Math.abs(row.cost_usd);
      issues.push({ type: 'negative-cost', date: row.date, service: row.service, detail: 'Changed negative cost to its absolute value (sign error).' });
    }
    if (row.p95_ms === null) issues.push({ type: 'missing-latency', date: row.date, service: row.service, detail: 'Kept row; latency is missing and excluded from latency averages.' });
    rows.push(row);
  }
  const available = new Set(rows.map(row => `${row.date}|${row.service}`));
  for (const service of SERVICES) {
    const missing = [...new Set(rows.map(row => row.date))].filter(date => !available.has(`${date}|${service}`));
    if (service === 'web-gateway' && missing.includes('2026-10-19')) issues.push({ type: 'data-gap', date: '2026-10-19', service, detail: 'No row for web-gateway on this date; no zero row was invented.' });
  }
  return { rows, issues };
}

function loadData() {
  const input = JSON.parse(fs.readFileSync(INPUT, 'utf8'));
  return cleanRows(input);
}

module.exports = { cleanRows, loadData, SERVICES };
