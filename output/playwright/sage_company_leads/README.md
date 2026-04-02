# Sage Company Lead Research

This workspace is for building a large list of companies with public evidence that they use a Sage product, then attaching a publicly confirmed `CEO`, `CFO`, or both.

## Files

- `research.mjs`: Playwright crawler for public Sage evidence and leadership enrichment
- `package.json`: local dependency manifest
- `data/`: incremental outputs

## Setup

```bash
cd /Users/xaviermarco/Documents/Playground/output/playwright/sage_company_leads
npm install
npx playwright install chromium
```

## Pilot Run

```bash
cd /Users/xaviermarco/Documents/Playground/output/playwright/sage_company_leads
npm run research -- --max-companies=10 --per-query=8
```

Or start with the higher-signal query set:

```bash
cd /Users/xaviermarco/Documents/Playground/output/playwright/sage_company_leads
npm run research -- --max-companies=10 --per-query=8 --queries-file=queries/high_signal_queries.txt
```

## Scale Run

Run in reviewable batches. Each run appends only new root domains to the master list and skips duplicates automatically:

```bash
cd /Users/xaviermarco/Documents/Playground/output/playwright/sage_company_leads
npm run research -- --max-companies=10 --per-query=10 --queries-file=queries/high_signal_queries.txt
```

Repeat with broader query sets until you reach the target count. Outputs are written to:

- `data/intermediate.json`
- `data/final.json`
- `data/final.csv`
- `data/master.json`
- `data/master.csv`
- `data/errors.json`

## Seeded Run

If discovery is noisy, feed the crawler a known list of Sage customers and let it focus on CEO/CFO enrichment:

```bash
cd /Users/xaviermarco/Documents/Playground/output/playwright/sage_company_leads
npm run research -- --max-companies=100 --seed-file=data/example_seeds.json
```

## Start Over

If you want to clear the cumulative master list and begin fresh:

```bash
cd /Users/xaviermarco/Documents/Playground/output/playwright/sage_company_leads
npm run research -- --fresh --max-companies=10 --per-query=8 --queries-file=queries/high_signal_queries.txt
```

## Notes

- The script keeps only rows with explicit public Sage mentions at `high` or `medium` confidence.
- Leadership is sourced from official company pages first, then a focused site search.
- `seed-file` mode is the more reliable path when search engines block or return noisy result pages.
- `final.csv` is the current batch only. `master.csv` is the cumulative deduped list across runs.
- Because `900` companies is a large target, plan to run in multiple batches and audit samples between runs.
