# Relay · Service usage dashboard

[Open the deployed dashboard](https://service-dashboard-mt.vercel.app/) · [View the API response](https://service-dashboard-mt.vercel.app/api/services)

Relay helps an operations lead decide which of eight services to investigate first. It uses a fixed snapshot from October 1–30, 2026. The dashboard opens on the last day in the file.

**Start with search.** On October 30, search accounted for 9,911 of 12,884 errors (77%) on just 16% of requests. Its weekly error rate rose from 0.84% to 2.70% while traffic fell. The data shows where to investigate, but it cannot establish the cause.

## Run locally

Use Node.js 24 or later and npm. From the repository root in PowerShell 7 or Bash, run

```sh
npm ci && npm start
```

Open [localhost on port 3000](http://127.0.0.1:3000). Set `PORT` before starting if that port is occupied. After installation, use `npm start` to restart. No database, credentials or separate frontend server are needed.

## Two-minute walkthrough

1. Check **Requests** for traffic volume, **Errors** for impact and **Error rate** for the share of requests that failed. October 30 shows 1,693,167 requests, 12,884 errors and a 0.76% error rate.
2. Click **Inspect search** in Weekly watch. Select **Last 7 days** to see 42,156 errors, up 28,661 from the previous week.
3. Return to **All services**. Type `api` in the table search to see two matches. Search narrows the table only. The service selector filters the entire dashboard.
4. Select `web-gateway` and set both custom dates to October 19. A missing reading appears. Switch to `payments-api` and open the two data notes for that selection.

The date range controls the totals and table. Charts show up to 30 days ending on the selected end date. Hover over the chart or focus it and use arrow keys to inspect a day. Click column headings to sort. On narrow screens, scroll the table horizontally.

## Testing

Run the test suite after installation. The HTTP tests start their own server on a temporary port.

```sh
npm test
```

**Last local run on Node.js 24.16.0** — 16 passed, 0 failed, 0 skipped.

| Test file | Tests | Coverage |
| --- | ---: | --- |
| [usage.test.js](test/usage.test.js) | 1 | Source fields, row count, dates and services |
| [clean.test.js](test/clean.test.js) | 5 | Deduplication, malformed records, conflicting labels, missing days, signed costs and null latency |
| [metrics.test.js](test/metrics.test.js) | 2 | Weighted rates, rounding, currency and percentile handling |
| [api.test.js](test/api.test.js) | 8 | HTTP responses, filters, search, invalid inputs, weekly comparisons, EJS rendering and Vue delivery |

Separate Chrome checks covered desktop and mobile widths, sorting, date changes, skeleton loading, missing data and retry after a failed request. These browser checks are outside `npm test`. After deployment, I verified the live overview, service list and search filter for the final seven days.

## Data handling

The [original dataset](https://hiring.id8devhub.com/datasets/service-usage.json) is stored unchanged in [data/service-usage.json](data/service-usage.json). The [cleaner](src/services/dataCleaningService.js) returns retained rows and notices with one-based source positions where applicable.

| Observation | Treatment |
| --- | --- |
| October 12, payments-api | Remove one exact duplicate after comparing all seven fields. |
| October 19, Payments-API | Trim and lowercase names. Flag the spelling change and the conflict with another payment reading for the same date and region. Keep both in provisional totals. |
| October 19, web-gateway | Show a gap. The source does not establish whether either payment record belongs to the gateway. |
| October 5, media-resize and October 15, auth-api | Preserve both null latency readings and keep the other metrics. |
| October 9, search | Retain the negative $130.28 cost as a possible credit and flag it for review. |

The 241 input rows yield **240 retained rows, 239 distinct service-days and seven notices**. Full-period totals are 44,817,354 requests, 168,255 errors and $16,730.00 in reported net cost.

Invalid dates, blank labels, invalid counts, non-finite costs and invalid latency values cause a record to be excluded and reported. The cleaner assumes errors count failed requests and each observed service reports daily between the earliest and latest retained dates.

## How the numbers work

- Error rate is `100 × total errors / total requests`. A zero denominator yields an unavailable rate. Daily changes in rates use percentage points.
- Costs are summed in cents. A p95 is shown only for a single observation with known latency. Combining daily percentiles would require additional distribution data.
- Weekly watch compares the last seven days ending on the selected date with the preceding seven. Both error count and weighted rate must rise. The service with the most additional errors appears first. This rule can flag small changes.
- Incomplete weeks, conflicting records or zero weekly traffic disqualify a service from comparison. The API reports the reason. Fewer than 14 days of history yields `insufficient_history`.

## API and architecture

| Endpoint | Purpose |
| --- | --- |
| [GET /api/services](https://service-dashboard-mt.vercel.app/api/services) | Service names and snapshot bounds |
| [GET /api/usage](https://service-dashboard-mt.vercel.app/api/usage?service=search&from=2026-10-24&to=2026-10-30) | Totals, daily observations, ranked services, matching notices and rejected records |
| [GET /api/insights](https://service-dashboard-mt.vercel.app/api/insights?to=2026-10-30) | Weekly windows, ranked findings and skipped services |

Usage accepts an exact case-insensitive `service`, a partial name `q` and inclusive `from` and `to` dates in YYYY-MM-DD format. Dates default to the snapshot bounds. Invalid ranges and unknown services return HTTP 400. Check `records` before interpreting zero totals. Insights accepts the same filters but anchors both weeks to `to` regardless of `from`.

Express loads the JSON once at startup. Restart after changing the file. [Routes](src/routes) and [controllers](src/controllers) handle HTTP. The [model](src/models) reads the snapshot and [services](src/services) clean and aggregate it.

[dashboard.ejs](views/dashboard.ejs) assembles the view from [partials](views/partials). [Vue](public/js/dashboard.js) fetches updates without page reloads. The install script copies Vue into `public/vendor/` so Vercel can serve it directly. Vercel uses the default Express export in [src/app.js](src/app.js).

## Development timeline

The brief suggested about one hour. These milestones come from Git commits on December 18, 2026 (IST). The first and last implementation commits are about 43 minutes apart. That interval excludes earlier analysis and does not measure total time spent.

| Time (IST) | Milestone |
| --- | --- |
| 15:24 | Project setup and snapshot loading |
| 15:30 | Validation, usage API and weekly insights |
| 15:37–15:43 | Dashboard layout, Vue and EJS components, loading states and request handling |
| 15:54–15:55 | QA refinements and removal of the GitHub Pages workflow |
| 16:04–16:06 | Vercel fixes for the Express default export and Vue asset delivery |

## How I used Codex

I used Codex to inspect the dataset and plan the work in stages. I chose Express, the MVC structure and Vue with EJS. Codex helped implement each stage, run tests, check browser interactions and diagnose the deployment using Vercel logs.

## What I would change

I would ask the data provider for stable service IDs and a daily roster. Those would help resolve the October 19 conflict and detect a service missing from the entire snapshot.
