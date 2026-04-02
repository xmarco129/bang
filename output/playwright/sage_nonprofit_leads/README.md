# Sage Nonprofit Lead Research

This folder contains a Playwright-based research script plus a manually validated starter dataset of U.S. nonprofits with meaningful public evidence of Sage usage.

## Files

- `research.mjs`: exploratory Playwright crawler for public web discovery
- `package.json`: local Node/Playwright dependency manifest
- `data/validated_results.csv`: manually validated lead list with evidence and leadership fields
- `data/validated_results.json`: same data in JSON

## Setup

```bash
cd /Users/xaviermarco/Documents/Playground/output/playwright/sage_nonprofit_leads
npm install
npx playwright install chromium
```

## Run the exploratory crawler

Start small and inspect results between batches:

```bash
cd /Users/xaviermarco/Documents/Playground/output/playwright/sage_nonprofit_leads
npm run research -- --max-orgs=10 --per-query=5
```

Artifacts are written to `data/`:

- `final.csv`
- `final.json`
- `intermediate.json`
- `errors.json`

## Notes

- The crawler uses only public pages and is intended for low-volume, reviewable batches.
- The validated dataset is the current best audited output from this run and should be preferred over raw crawler output when accuracy matters.
- Leadership blanks are intentional where a current public finance or operations leader could not be confirmed without guessing.
