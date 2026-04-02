# Truewind Call Helper

Small local app for live-call search across Truewind talk tracks.

## What it does

- Stores a talk-track library in browser local storage
- Lets you search by what the prospect actually said
- Ranks the best matching response cards first
- Shows trigger phrases, main response, proof point, and close question
- Ships with a preloaded Truewind library covering openings, discovery, objections, competition, and closing
- Imports CSV or JSON and exports your current library as JSON

## Run it

From `/Users/xaviermarco/Documents/Playground/objection-helper`:

```bash
python3 -m http.server 8010
```

Then open `http://localhost:8010`.

You can also open [index.html](/Users/xaviermarco/Documents/Playground/objection-helper/index.html) directly, but serving it locally is cleaner.

## Recommended CSV headers

```text
category,title,signals,keywords,response,proof,followUp,tags,priority
```

Use `|` or `;` to separate multiple values inside `signals`, `keywords`, or `tags`.

Example:

```csv
category,title,signals,keywords,response,proof,followUp,tags,priority
Timing,Bad timing right now,"timing is bad right now|circle back later","timing|busy|later","That makes sense...","Teams often revisit after they quantify the drag.","Would it be unreasonable to take 15 minutes and map the current process?",stall|timing,5
```
