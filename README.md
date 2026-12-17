# Service usage dashboard

## Run and test

Requires Node.js 20 or newer. Run `npm start` and open http://localhost:3000. Run `npm test` for the built-in `node:test` suite. There are no runtime dependencies.

## Data fixes applied

- The `Payments-API` row on 2026-10-19 conflicts with `payments-api` and resembles the missing gateway row. Names are normalised to lowercase; this conflicting row is dropped and reported as likely mislabelled. It is not reassigned.
- One exact duplicate `payments-api` row on 2026-10-12 is dropped.
- Both null p95 values remain in the dataset; latency summaries omit them.
- Search cost -$130.28 on 2026-10-09 is converted to +$130.28 and flagged as a sign error.
- The absent `web-gateway` row on 2026-10-19 is reported and not filled with zero.
- The 2026-10-30 search incident is preserved: its errors are 9,911 / 276,439 (about 3.6%), and p95 is 1,389 ms.
- General validation drops and reports malformed calendar dates, unknown services, non-numeric or negative counts, errors above requests, invalid p95 values, and non-numeric cost.

## Decisions and tradeoffs

Data is loaded and cleaned once when the server starts. The API filters the in-memory dataset. Trends use each service's available sorted dates, comparing the latest seven dates with the previous seven; at least three distinct dates are required per window. Headline and service latency use request-weighted averages of daily p95 values, which are only an approximation because percentiles cannot be averaged exactly. The table's sparkline shows requests. Static paths are resolved under `public/` before reading.

## One change I would make next

Add an explicit date label to the sparklines and a small accessible legend so the selected date range is easier to read at a glance.

## Where I stopped

The dashboard, API, cleanup report, and automated tests are implemented. I ran the test suite and started the server locally. I did not verify the page in multiple browsers or against data beyond the supplied file.
