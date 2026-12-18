# Service usage dashboard

Use Node.js 24 or later. Express 5 is the backend. No credentials are required.

On a fresh checkout run `npm ci && npm start` from this directory (PowerShell 7 or bash) and open http://127.0.0.1:3000.
The dashboard opens on the last day in the snapshot. Set PORT to change the port.
Run `npm test` to verify the snapshot.

## Source

[Original assignment dataset](https://hiring.id8devhub.com/datasets/service-usage.json)
is stored unchanged in data/service-usage.json. It covers 1–30 October 2026.
The 241 rows include an exact duplicate. Two service labels differ only in case.
The loader preserves all values, including missing latency and a negative cost.
The header opens all data notes. The button above the metrics opens only the notes for the current selection.


## Cleaning and validation

src/services/dataCleaningService.js returns rows and issues. Source row numbers are one-based positions
in the original array. Invalid records are excluded with field names for review.
Dates must exist, labels must be nonblank, costs must be finite, and latency
must be null or nonnegative and finite. Counts must be nonnegative safe integers.
We assume errors count failed requests and cannot exceed requests.

The October snapshot produces 240 retained rows and seven notices.

- Remove one Oct 12 payment duplicate after comparing all seven source fields.
- Trim and lowercase service names. Record the Oct 19 Payments-API change.
- Flag both distinct payment readings sharing a date and region as a conflict.
  Keep both in provisional totals. Do not infer a replacement service or combine percentiles.
- Flag Oct 19 as missing for web-gateway. Coverage assumes every observed
  service reports daily between the earliest and latest retained dates.
- Keep the two null latency values unknown (Oct 5 media-resize and Oct 15 auth-api).
- Preserve the Oct 9 search cost of -$130.28 pending confirmation of a credit.

Tests reconcile 239 distinct service-days, 44,817,354 requests, 168,255 errors
and $16,730.00 net cost. Run npm test after changing the cleaner.


## Express usage API

After installation, restart with npm start. Run npm test for data and HTTP tests.

- [All services, full snapshot](http://127.0.0.1:3000/api/usage)
- [Final week of search](http://127.0.0.1:3000/api/usage?service=search&from=2026-10-24&to=2026-10-30)

GET /api/usage accepts an optional case-insensitive service and inclusive
from and to dates (YYYY-MM-DD). Omitted dates default to snapshot bounds.
Invalid ranges and unknown services return HTTP 400.

The JSON includes available services and dates, filters, retained record count,
totals, byService ranked by errors, daily observations, matching issues and
snapshot-wide rejected rows. error_rate_pct is 100 times total errors divided
by total requests, or null for zero requests. p95_ms is available only for a
single observation with known latency. Missing days are omitted from daily.
Check records before interpreting zero totals as measured usage.

## Backend organization

Express loads the JSON model once at startup and keeps a cleaned snapshot in
app.locals. Restart after changing the file. Routes map URLs to controllers,
which validate input and return JSON. Services handle cleaning, aggregation
and weekly comparisons without depending on HTTP. The EJS templates in views/ and Vue components
in public/ provide the view layer.

- GET /api/services returns service names and the available date range.
- GET /api/usage?q=api searches service names by case-insensitive substring.
  Combine q with service and dates to narrow the result. A search with no
  matches returns zero records. Quality notes are included in issues.
- GET /api/insights?to=2026-10-30 compares October 24–30 with October 17–23.
  The end date defaults to the latest snapshot day. The same service and q
  filters apply. The from parameter is validated if provided, but the two
  seven-day windows always end at to, even for a single-day dashboard.

A finding requires both error count and weighted error rate to rise.
Rank by additional errors. This can include small changes and is a triage
aid, not a statistical significance test. Services with missing days,
conflicting records or zero weekly traffic appear in skipped. If the
snapshot cannot cover both windows the reason is insufficient_history.


## Dashboard

Select a service or click its table row name to filter the page. Choose a
preset or apply custom dates for totals and the table. Search narrows only
the table. Click column headings to sort. On small screens scroll the table
horizontally for latency and cost. The chart and sparklines show up to 30 days
through the selected end date. Hover or focus the chart and use arrow keys
to read individual days. Rate changes use percentage points (pp).

## View layer

Start with views/dashboard.ejs for the page structure. Express renders the
service options, snapshot bounds and quality notes using EJS. The partials
in views/partials contain the markup for each dashboard section.

Vue 3 mounts on #dashboard. State and API calls live in public/js/dashboard.js.
The chart and table templates in chart.ejs and table.ejs pair with TrendChart.js
and ServiceTable.js. Shared formatting lives in format.js. The install script copies Vue into public/vendor/
from the installed npm package, so the browser needs no CDN or build step.

## Reviewer walkthrough

1. Open the latest day. The 1,693,167 requests provide context for the
   12,884 errors. The weighted error rate is 0.76%.
2. Inspect search from Weekly watch. Its error count increased by 28,661
   between October 17–23 and October 24–30. Choose Last 7 days to see
   the 42,156 errors in the second window.
3. Return to All services. Search for "api" in the table to see two matches.
4. Select web-gateway and set both custom dates to October 19. Expect a
   missing reading. Switch to payments-api to inspect the two related notes.

## What I would change

I would ask the data provider for stable service IDs and a daily service
roster. These would make the October 19 attribution easier to verify and
allow coverage checks to catch a service missing from the entire snapshot.
