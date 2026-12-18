# Service usage dashboard

Use Node.js 24 or later. No package installation or credentials required.

Run `npm start` from this directory and open http://127.0.0.1:3000.
The setup page confirms the retained record and quality notice counts. Set PORT to change the port.
Run `npm test` to verify the snapshot.

## Source

[Original assignment dataset](https://hiring.id8devhub.com/datasets/service-usage.json)
is stored unchanged in data/service-usage.json. It covers 1–30 October 2026.
The 241 rows include an exact duplicate. Two service labels differ only in case.
The loader preserves all values, including missing latency and a negative cost.
Aggregation, the usage API and dashboard are pending.


## Cleaning and validation

src/clean.js returns rows and issues. Source row numbers are one-based positions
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
