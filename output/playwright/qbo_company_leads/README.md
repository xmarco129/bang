# QBO Company Lead Research

This workspace mirrors the Sage workflow, but for companies with public evidence that they use QuickBooks Online (`QBO`), then attaches a publicly confirmed `CEO`, `CFO`, or both.

## Files

- `research.mjs`: Playwright crawler for public QBO evidence and leadership enrichment
- `sync_to_google_sheets.py`: syncs `QBO Summary`, `QBO New Batch`, and `QBO Master` tabs
- `data/`: incremental outputs

## Setup

```bash
cd /Users/xaviermarco/Documents/Playground/output/playwright/qbo_company_leads
npm install
npx playwright install chromium
```

## Typical Run

```bash
cd /Users/xaviermarco/Documents/Playground/output/playwright/qbo_company_leads
npm run research -- --max-companies=10 --per-query=8 --queries-file=queries/high_signal_queries.txt
```

## Seeded Run

```bash
cd /Users/xaviermarco/Documents/Playground/output/playwright/qbo_company_leads
npm run research -- --max-companies=50 --seed-file=data/example_seeds.json
```

## Notes

- `final.csv` is the current batch only.
- `master.csv` is the cumulative deduped list across runs.
- Google Sheets tabs are separate from Sage:
  - `QBO Summary`
  - `QBO New Batch`
  - `QBO Master`
