# LinkedIn Post Agent

This project collects posts from your LinkedIn feed, saves screenshots plus structured metadata, and now supports pushing structured post analysis into Google Sheets.

The goal is not to clone individual posts. The goal is to reverse engineer:

- opening-hook patterns
- structure and pacing
- CTA style
- image and screenshot usage
- recurring audience angles

## What It Does

1. `collect.mjs` opens a persistent Chromium session with Playwright, lets you sign into LinkedIn manually, scrolls the feed, and saves post data to `data/raw/` plus screenshots to `data/screenshots/`.
2. `analyze.mjs` scores the collected posts, identifies repeated high-signal patterns, and writes a markdown playbook to `reports/`.
3. `sync_to_google_sheets.py` filters the highest-engagement posts, uses the OpenAI Python SDK to analyze each one, and replaces a Google Sheets worksheet with the results.
4. If `OPENAI_API_KEY` is set, the JS analyzer also uses vision on the top post screenshots to add image and messaging observations.

## Setup

```bash
cd /Users/xaviermarco/Documents/Playground/output/playwright/linkedin_post_agent
npm install
npx playwright install chromium
python3 -m pip install --target .vendor -r requirements.txt
```

Create a local `.env` from `.env.example` and fill in:

```bash
OPENAI_API_KEY=your_key_here
GOOGLE_SERVICE_ACCOUNT_FILE=/Users/xaviermarco/Documents/Playground/truewind_sheets/service_account.json
GOOGLE_SHEET_ID=your_google_sheet_id
GOOGLE_WORKSHEET_NAME=LinkedIn Post Analysis
OPENAI_MODEL=gpt-4.1-mini
```

Make sure the target Google Sheet is shared with the service account email from the JSON credentials file.

## Typical Run

```bash
cd /Users/xaviermarco/Documents/Playground/output/playwright/linkedin_post_agent
npm run collect -- --max-posts=30 --scrolls=18
npm run analyze
npm run sheet-sync
```

Or run both steps:

```bash
npm run run -- --max-posts=30 --scrolls=18
```

If you want to sync a specific raw snapshot instead of the latest one:

```bash
python3 sync_to_google_sheets.py --input-json data/raw/feed-2026-04-01T12-00-00-000Z.json
```

## Collector Notes

- The browser is headed on purpose.
- Your login state is stored in `.browser-profile/`.
- On the first run, sign in manually and return to the terminal when prompted.
- Selectors on LinkedIn change often, so expect occasional tuning.

## Outputs

- `data/raw/feed-*.json`: collected feed snapshots
- `data/screenshots/*.png`: per-post screenshots
- `reports/report-*.md`: human-readable playbook
- `reports/report-*.json`: structured scoring and patterns
- `reports/latest.md`: latest markdown report
- `reports/latest.json`: latest JSON report
- Google Sheet worksheet with one row per high-performing post and columns for hook, format, topic, and why it worked

## Limits

- Feed ranking is personalized, so results reflect what LinkedIn already shows your account.
- Public engagement numbers are noisy and not a perfect proxy for conversions.
- This is best used as a pattern-mining tool, not a content-copying tool.
