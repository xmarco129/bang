# Nooks Call Review App

Small local app for reviewing pasted or uploaded call CSV exports.

## What it does

- Accepts CSV via paste or file upload
- Optimized for Nooks exports, especially `Call Notes`, `Disposition / Sentiment`, `Call Time`, and `Call Id`
- Builds a lead-level rolodex with call history per lead
- Scores each row for lead strength and conversation quality
- Recommends a follow-up window based on call notes, disposition, and timing language
- Persists saved calls to disk and upserts duplicates by `Call Id`
- Shows summary metrics such as good vs bad conversations, objection trends, and disposition mix
- Runs with a tiny local Python backend

## Run it

From `/Users/xaviermarco/Documents/Playground/call-review-app`:

```bash
python3 server.py
```

Then open `http://localhost:8000`.

## Put it on the web

The simplest always-on setup for this app is a Render web service with a persistent disk.

Files already included for that:

- [`render.yaml`](/Users/xaviermarco/Documents/Playground/render.yaml)
- [`server.py`](/Users/xaviermarco/Documents/Playground/call-review-app/server.py)

Why Render fits this app:

- the app is not static, because it has a Python backend
- the app saves data to `./data/reviews.json`
- Render supports persistent disks for web services, so those saved files survive restarts and deploys

High-level deploy flow:

1. Push this repo to GitHub.
2. Create a new Render Blueprint from that repo.
3. Render will read `render.yaml`.
4. It will deploy the service from `call-review-app/`.
5. The persistent disk will mount at `/opt/render/project/src/data`, which matches where the app stores saved review data on Render.

After deploy, use the Render URL or add a custom domain.

## Notes

- This version uses transparent heuristics, not an LLM.
- Saved data lives on disk in `data/reviews.json` with a backup copy in `data/reviews.backup.json`.
- Duplicate pastes update existing saved rows instead of creating duplicates when `Call Id` is present.
