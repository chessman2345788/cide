const test = require('node:test');
const assert = require('node:assert/strict');
const { createServer } = require('../server');

test('API returns clear 400 responses for invalid filters', async t => {
  const server = createServer();
  await new Promise(resolve => server.listen(0, resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}`;
  for (const [query, message] of [['service=unknown', 'Unknown service'], ['from=2026-02-30', 'Invalid from date'], ['from=2026-10-20&to=2026-10-01', 'from must be']]) {
    const response = await fetch(`${base}/api/dashboard?${query}`);
    assert.equal(response.status, 400);
    assert.match((await response.json()).error, new RegExp(message));
  }
});
