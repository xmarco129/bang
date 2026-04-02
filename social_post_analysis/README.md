# Social Post Analysis

This script filters high-engagement social posts, sends them to the OpenAI API for structured analysis, and writes the results to Google Sheets with `gspread`.

## Files

- `analyze_posts_to_sheets.py`: main script
- `.env.example`: environment template
- `posts.sample.json`: sample input payload
- `requirements.txt`: Python dependencies

## Setup

1. Copy `.env.example` to `.env`.
2. Fill in:
   - `OPENAI_API_KEY`
   - `GOOGLE_SHEET_ID`
3. Make sure the Google Sheet is shared with the service account email from `GOOGLE_SERVICE_ACCOUNT_FILE`.
4. Install dependencies into the local vendor directory.

## Install

```bash
python3 -m pip install --target /Users/xaviermarco/Documents/Playground/social_post_analysis/.vendor -r /Users/xaviermarco/Documents/Playground/social_post_analysis/requirements.txt
```

## Run

```bash
python3 /Users/xaviermarco/Documents/Playground/social_post_analysis/analyze_posts_to_sheets.py \
  --input-json /Users/xaviermarco/Documents/Playground/social_post_analysis/posts.sample.json
```

You can override any `.env` value with CLI flags.
