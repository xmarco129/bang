#!/usr/bin/env python3
"""Analyze high-engagement social posts and write results to Google Sheets.

Expected input JSON format:
[
  {
    "text": "Post body here",
    "likes": 120,
    "comments": 18
  }
]

Required environment variables:
- OPENAI_API_KEY
- GOOGLE_SERVICE_ACCOUNT_FILE
- GOOGLE_SHEET_ID

Make sure the target Google Sheet is shared with the service account email from
the JSON credentials file.

Optional environment variables:
- OPENAI_MODEL
- GOOGLE_WORKSHEET_NAME
- HIGH_ENGAGEMENT_PERCENTILE
- MIN_ENGAGEMENT_SCORE
"""

from __future__ import annotations

import argparse
import json
import logging
import math
import os
import re
import sys
from dataclasses import dataclass
from pathlib import Path
from typing import Any

BASE_DIR = Path(__file__).resolve().parent
VENDOR_DIR = BASE_DIR / ".vendor"
if VENDOR_DIR.is_dir() and str(VENDOR_DIR) not in sys.path:
    sys.path.insert(0, str(VENDOR_DIR))

import gspread
from google.oauth2.service_account import Credentials
from openai import OpenAI

SCOPES = [
    "https://www.googleapis.com/auth/spreadsheets",
    "https://www.googleapis.com/auth/drive",
]

DEFAULT_OPENAI_MODEL = "gpt-4.1-mini"
DEFAULT_WORKSHEET_NAME = "Post Analysis"
DEFAULT_HIGH_ENGAGEMENT_PERCENTILE = 0.75
DEFAULT_MIN_ENGAGEMENT_SCORE = 0

SHEET_HEADERS = [
    "text",
    "likes",
    "comments",
    "engagement_score",
    "hook",
    "format",
    "topic",
    "why_performed_well",
]

ANALYSIS_SYSTEM_PROMPT = """
You analyze high-performing social media posts.

Return exactly one JSON object with these keys:
- hook: the main hook or opening line
- format: the post format, such as story, list, hot take, tutorial, case study, breakdown, or Q&A
- topic: the main topic in a short phrase
- why_performed_well: a concise explanation of why the post likely performed well

Rules:
- Return valid JSON only.
- Be concise and specific.
- Infer the format from the writing structure, not the subject matter.
""".strip()


@dataclass(frozen=True)
class SocialPost:
    text: str
    likes: int
    comments: int

    @property
    def engagement_score(self) -> int:
        # Comments usually signal stronger intent than likes, so they are weighted higher.
        return self.likes + (self.comments * 3)


@dataclass(frozen=True)
class PostAnalysis:
    hook: str
    format: str
    topic: str
    why_performed_well: str


@dataclass(frozen=True)
class AnalyzedPostRow:
    text: str
    likes: int
    comments: int
    engagement_score: int
    hook: str
    format: str
    topic: str
    why_performed_well: str

    def to_sheet_row(self) -> list[str]:
        return [
            self.text,
            str(self.likes),
            str(self.comments),
            str(self.engagement_score),
            self.hook,
            self.format,
            self.topic,
            self.why_performed_well,
        ]


def get_env(name: str, default: str | None = None, required: bool = False) -> str:
    value = os.getenv(name, default)
    if value is None:
        value = ""
    value = value.strip()
    if required and not value:
        raise ValueError(f"Missing required environment variable: {name}")
    return value


def load_dotenv(dotenv_path: str | Path | None = None) -> None:
    path = Path(dotenv_path) if dotenv_path else BASE_DIR / ".env"
    if not path.is_file():
        return

    for raw_line in path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        key = key.strip()
        value = value.strip().strip("'").strip('"')
        os.environ.setdefault(key, value)


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Analyze high-engagement social posts and write the results to Google Sheets."
    )
    parser.add_argument(
        "--input-json",
        required=True,
        help="Path to a JSON file containing a list of posts.",
    )
    parser.add_argument(
        "--sheet-id",
        default=get_env("GOOGLE_SHEET_ID"),
        help="Google Sheet ID or full sheet URL. Defaults to GOOGLE_SHEET_ID.",
    )
    parser.add_argument(
        "--worksheet-name",
        default=get_env("GOOGLE_WORKSHEET_NAME", DEFAULT_WORKSHEET_NAME),
        help=f"Worksheet/tab name. Defaults to {DEFAULT_WORKSHEET_NAME!r}.",
    )
    parser.add_argument(
        "--openai-model",
        default=get_env("OPENAI_MODEL", DEFAULT_OPENAI_MODEL),
        help=f"OpenAI model to use. Defaults to {DEFAULT_OPENAI_MODEL!r}.",
    )
    parser.add_argument(
        "--high-engagement-percentile",
        type=float,
        default=float(
            get_env(
                "HIGH_ENGAGEMENT_PERCENTILE",
                str(DEFAULT_HIGH_ENGAGEMENT_PERCENTILE),
            )
        ),
        help=(
            "Percentile cutoff used when MIN_ENGAGEMENT_SCORE is not set. "
            "Default is 0.75."
        ),
    )
    parser.add_argument(
        "--min-engagement-score",
        type=int,
        default=int(get_env("MIN_ENGAGEMENT_SCORE", str(DEFAULT_MIN_ENGAGEMENT_SCORE))),
        help="Optional absolute minimum engagement score. Default is 0.",
    )
    parser.add_argument(
        "--service-account-file",
        default=get_env("GOOGLE_SERVICE_ACCOUNT_FILE"),
        help="Path to the Google service account JSON file. Defaults to GOOGLE_SERVICE_ACCOUNT_FILE.",
    )
    return parser.parse_args()


def coerce_int(value: Any, field_name: str) -> int:
    if isinstance(value, bool):
        raise ValueError(f"{field_name} must be an integer, not a boolean.")
    try:
        return int(value)
    except (TypeError, ValueError) as exc:
        raise ValueError(f"{field_name} must be an integer. Received: {value!r}") from exc


def load_posts_from_json(input_path: str | Path) -> list[SocialPost]:
    path = Path(input_path)
    with path.open("r", encoding="utf-8") as handle:
        payload = json.load(handle)

    if not isinstance(payload, list):
        raise ValueError("Input JSON must contain a list of posts.")

    posts: list[SocialPost] = []
    for index, item in enumerate(payload, start=1):
        if not isinstance(item, dict):
            raise ValueError(f"Post #{index} must be an object.")

        text = str(item.get("text", "")).strip()
        if not text:
            raise ValueError(f"Post #{index} is missing non-empty 'text'.")

        posts.append(
            SocialPost(
                text=text,
                likes=coerce_int(item.get("likes", 0), f"posts[{index}].likes"),
                comments=coerce_int(item.get("comments", 0), f"posts[{index}].comments"),
            )
        )

    return posts


def percentile_threshold(scores: list[int], percentile: float) -> int:
    if not scores:
        return 0
    bounded_percentile = min(max(percentile, 0.0), 1.0)
    ordered_scores = sorted(scores)
    index = math.ceil((len(ordered_scores) - 1) * bounded_percentile)
    return ordered_scores[index]


def filter_high_engagement_posts(
    posts: list[SocialPost],
    percentile: float = DEFAULT_HIGH_ENGAGEMENT_PERCENTILE,
    min_engagement_score: int = DEFAULT_MIN_ENGAGEMENT_SCORE,
) -> list[SocialPost]:
    if not posts:
        return []

    threshold = max(
        min_engagement_score,
        percentile_threshold([post.engagement_score for post in posts], percentile),
    )
    return [post for post in posts if post.engagement_score >= threshold]


def build_openai_client(api_key: str) -> OpenAI:
    return OpenAI(api_key=api_key)


def extract_sheet_id(value: str) -> str:
    match = re.search(r"/spreadsheets/d/([a-zA-Z0-9-_]+)", value)
    return match.group(1) if match else value.strip()


def build_gspread_client(service_account_file: str) -> gspread.Client:
    if not Path(service_account_file).is_file():
        raise ValueError(
            f"Service account file does not exist: {service_account_file}"
        )
    credentials = Credentials.from_service_account_file(
        service_account_file,
        scopes=SCOPES,
    )
    return gspread.authorize(credentials)


def extract_json_object(raw_text: str) -> dict[str, Any]:
    text = raw_text.strip()

    fenced_match = re.search(r"```(?:json)?\s*(\{.*\})\s*```", text, re.DOTALL)
    if fenced_match:
        text = fenced_match.group(1).strip()

    try:
        parsed = json.loads(text)
    except json.JSONDecodeError:
        object_match = re.search(r"\{.*\}", text, re.DOTALL)
        if not object_match:
            raise ValueError(f"Model response did not contain valid JSON: {raw_text!r}")
        parsed = json.loads(object_match.group(0))

    if not isinstance(parsed, dict):
        raise ValueError(f"Expected a JSON object from the model, received: {type(parsed)!r}")
    return parsed


def analyze_post(client: OpenAI, post: SocialPost, model: str) -> PostAnalysis:
    user_prompt = json.dumps(
        {
            "post": {
                "text": post.text,
                "likes": post.likes,
                "comments": post.comments,
                "engagement_score": post.engagement_score,
            }
        },
        ensure_ascii=False,
    )

    response = client.responses.create(
        model=model,
        input=[
            {
                "role": "system",
                "content": [{"type": "input_text", "text": ANALYSIS_SYSTEM_PROMPT}],
            },
            {
                "role": "user",
                "content": [{"type": "input_text", "text": user_prompt}],
            },
        ],
        max_output_tokens=300,
    )

    payload = extract_json_object(getattr(response, "output_text", "") or "")
    return PostAnalysis(
        hook=str(payload.get("hook", "")).strip(),
        format=str(payload.get("format", "")).strip(),
        topic=str(payload.get("topic", "")).strip(),
        why_performed_well=str(payload.get("why_performed_well", "")).strip(),
    )


def analyze_posts(
    posts: list[SocialPost],
    client: OpenAI,
    model: str,
) -> list[AnalyzedPostRow]:
    analyzed_rows: list[AnalyzedPostRow] = []
    for index, post in enumerate(posts, start=1):
        logging.info("Analyzing post %s of %s", index, len(posts))
        analysis = analyze_post(client, post, model)
        analyzed_rows.append(
            AnalyzedPostRow(
                text=post.text,
                likes=post.likes,
                comments=post.comments,
                engagement_score=post.engagement_score,
                hook=analysis.hook,
                format=analysis.format,
                topic=analysis.topic,
                why_performed_well=analysis.why_performed_well,
            )
        )
    return analyzed_rows


def get_or_create_worksheet(
    spreadsheet: gspread.Spreadsheet,
    worksheet_name: str,
) -> gspread.Worksheet:
    try:
        return spreadsheet.worksheet(worksheet_name)
    except gspread.WorksheetNotFound:
        return spreadsheet.add_worksheet(title=worksheet_name, rows=1000, cols=20)


def write_results_to_sheet(
    gspread_client: gspread.Client,
    sheet_id: str,
    worksheet_name: str,
    rows: list[AnalyzedPostRow],
) -> None:
    spreadsheet = gspread_client.open_by_key(extract_sheet_id(sheet_id))
    worksheet = get_or_create_worksheet(spreadsheet, worksheet_name)

    sheet_values = [SHEET_HEADERS]
    sheet_values.extend(row.to_sheet_row() for row in rows)

    worksheet.clear()
    worksheet.update(range_name="A1", values=sheet_values)
    worksheet.freeze(rows=1)


def main() -> None:
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s %(levelname)s %(message)s",
    )

    load_dotenv()
    args = parse_args()
    if not args.sheet_id:
        raise ValueError("Missing Google Sheet ID. Pass --sheet-id or set GOOGLE_SHEET_ID.")
    if not args.service_account_file:
        raise ValueError(
            "Missing service account file. Pass --service-account-file or set GOOGLE_SERVICE_ACCOUNT_FILE."
        )

    openai_api_key = get_env("OPENAI_API_KEY", required=True)
    posts = load_posts_from_json(args.input_json)
    high_engagement_posts = filter_high_engagement_posts(
        posts,
        percentile=args.high_engagement_percentile,
        min_engagement_score=args.min_engagement_score,
    )

    logging.info("Loaded %s posts", len(posts))
    logging.info("Selected %s high-engagement posts", len(high_engagement_posts))

    openai_client = build_openai_client(openai_api_key)
    gspread_client = build_gspread_client(args.service_account_file)

    analyzed_rows = analyze_posts(
        posts=high_engagement_posts,
        client=openai_client,
        model=args.openai_model,
    )
    write_results_to_sheet(
        gspread_client=gspread_client,
        sheet_id=args.sheet_id,
        worksheet_name=args.worksheet_name,
        rows=analyzed_rows,
    )

    logging.info(
        "Wrote %s analyzed rows to worksheet %r",
        len(analyzed_rows),
        args.worksheet_name,
    )


if __name__ == "__main__":
    main()
