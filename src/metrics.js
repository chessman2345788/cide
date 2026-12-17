const ERROR_RATIO = 1.5;
const ERROR_INCREASE = 0.0025;
const P95_RATIO = 1.3;
const P95_INCREASE_MS = 50;
const WINDOW_DAYS = 7;

function summarize(rows) {
  let requests = 0, errors = 0, cost = 0, latencyWeight = 0, latencyRequests = 0;
  for (const row of rows) {
    requests += row.requests; errors += row.errors; cost += row.cost_usd;
    if (row.p95_ms !== null) { latencyWeight += row.p95_ms * row.requests; latencyRequests += row.requests; }
  }
  return { requests, errors, errorRate: requests ? errors / requests : 0, p95Ms: latencyRequests ? latencyWeight / latencyRequests : null, costUsd: cost, costPer1k: requests ? cost / requests * 1000 : 0 };
}

function trendFor(rows) {
  const days = [...new Set(rows.map(row => row.date))].sort();
  const recent = new Set(days.slice(-WINDOW_DAYS));
  const previous = new Set(days.slice(-WINDOW_DAYS * 2, -WINDOW_DAYS));
  const a = rows.filter(row => previous.has(row.date)), b = rows.filter(row => recent.has(row.date));
  const daysA = new Set(a.map(row => row.date)).size, daysB = new Set(b.map(row => row.date)).size;
  if (daysA < 3 || daysB < 3) return { flagged: false, reason: 'Not enough days in both windows.' };
  const before = summarize(a), after = summarize(b);
  const errorsUp = after.errorRate >= before.errorRate * ERROR_RATIO && after.errorRate - before.errorRate >= ERROR_INCREASE;
  const latencyUp = before.p95Ms !== null && after.p95Ms !== null && after.p95Ms >= before.p95Ms * P95_RATIO && after.p95Ms - before.p95Ms >= P95_INCREASE_MS;
  return { flagged: errorsUp || latencyUp, errorRateBefore: before.errorRate, errorRateAfter: after.errorRate, p95Before: before.p95Ms, p95After: after.p95Ms, reason: errorsUp ? 'Error rate rose beyond the attention threshold.' : latencyUp ? 'Latency rose beyond the attention threshold.' : 'No threshold crossed.' };
}

function dashboard(rows, service, from, to) {
  const filtered = rows.filter(row => (!service || row.service === service) && (!from || row.date >= from) && (!to || row.date <= to));
  const services = [...new Set(filtered.map(row => row.service))].sort().map(name => {
    const own = filtered.filter(row => row.service === name);
    return { service: name, ...summarize(own), series: own.sort((a,b) => a.date.localeCompare(b.date)).map(row => ({ date: row.date, requests: row.requests, errors: row.errors, p95_ms: row.p95_ms, cost_usd: row.cost_usd })), trend: trendFor(rows.filter(row => row.service === name)) };
  });
  return { totals: summarize(filtered), services, attention: services.filter(item => item.trend.flagged).map(item => ({ service: item.service, reason: item.trend.reason, trend: item.trend })) };
}
module.exports = { summarize, trendFor, dashboard };
