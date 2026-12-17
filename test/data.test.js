const test = require('node:test');
const assert = require('node:assert/strict');
const { cleanRows, loadData } = require('../src/data');
const { summarize, trendFor } = require('../src/metrics');

test('cleans supplied data anomalies and reports each fixed issue', () => {
  const { rows, issues } = loadData();
  assert.equal(rows.length, 239);
  assert.equal(rows.some(row => row.date === '2026-10-19' && row.service === 'web-gateway'), false);
  assert.equal(rows.some(row => row.date === '2026-10-19' && row.service === 'payments-api' && row.requests === 588000), false);
  assert.equal(rows.filter(row => row.date === '2026-10-12' && row.service === 'payments-api').length, 1);
  assert.equal(rows.find(row => row.date === '2026-10-09' && row.service === 'search').cost_usd, 130.28);
  assert.equal(rows.filter(row => row.p95_ms === null).length, 2);
  for (const type of ['duplicate-row', 'mislabelled-row', 'negative-cost', 'missing-latency', 'data-gap']) assert.ok(issues.some(issue => issue.type === type), type);
});

test('drops invalid rows and lowercases accepted service names', () => {
  const result = cleanRows([{ date: '2026-10-01', service: 'AUTH-API', requests: 10, errors: 1, p95_ms: null, cost_usd: 1 }, { date: '2026-02-30', service: 'search', requests: 1, errors: 2, p95_ms: 2, cost_usd: 3 }]);
  assert.equal(result.rows.length, 1);
  assert.equal(result.rows[0].service, 'auth-api');
  assert.equal(result.issues.filter(issue => issue.type === 'invalid-row').length, 1);
});

test('summarizes error rate and request-weighted latency without treating null as zero', () => {
  const result = summarize([{ requests: 100, errors: 10, p95_ms: 100, cost_usd: 1 }, { requests: 300, errors: 3, p95_ms: 200, cost_usd: 3 }, { requests: 200, errors: 0, p95_ms: null, cost_usd: 2 }]);
  assert.equal(result.errorRate, 13 / 600);
  assert.equal(result.p95Ms, 175);
});

test('flags search incident but not a stable service', () => {
  const rows = loadData().rows;
  assert.equal(trendFor(rows.filter(row => row.service === 'search')).flagged, true);
  assert.equal(trendFor(rows.filter(row => row.service === 'auth-api')).flagged, false);
});
