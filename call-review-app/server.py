#!/usr/bin/env python3
"""Serve the call review app and persist analyzed reviews to disk."""

from __future__ import annotations

import argparse
import json
import shutil
import threading
from http import HTTPStatus
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any


APP_DIR = Path(__file__).resolve().parent
DATA_DIR = APP_DIR / "data"
DATA_FILE = DATA_DIR / "reviews.json"
BACKUP_FILE = DATA_DIR / "reviews.backup.json"
DATA_LOCK = threading.Lock()


def ensure_data_dir() -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)


def load_reviews() -> list[dict[str, Any]]:
    ensure_data_dir()
    if not DATA_FILE.exists():
        return []
    try:
        parsed = json.loads(DATA_FILE.read_text(encoding="utf-8"))
    except json.JSONDecodeError:
        return []
    return parsed if isinstance(parsed, list) else []


def save_reviews(reviews: list[dict[str, Any]]) -> None:
    ensure_data_dir()
    payload = json.dumps(reviews, indent=2, sort_keys=True)
    temp_file = DATA_FILE.with_suffix(".tmp")
    temp_file.write_text(payload, encoding="utf-8")
    temp_file.replace(DATA_FILE)
    shutil.copy2(DATA_FILE, BACKUP_FILE)


class AppHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args: Any, **kwargs: Any) -> None:
        super().__init__(*args, directory=str(APP_DIR), **kwargs)

    def do_GET(self) -> None:  # noqa: N802
        if self.path == "/api/reviews":
            with DATA_LOCK:
                self._json_response({"reviews": load_reviews()})
            return
        super().do_GET()

    def do_PUT(self) -> None:  # noqa: N802
        if self.path != "/api/reviews":
            self.send_error(HTTPStatus.NOT_FOUND, "Endpoint not found")
            return

        length = int(self.headers.get("Content-Length", "0"))
        raw_body = self.rfile.read(length)
        try:
            payload = json.loads(raw_body.decode("utf-8") or "{}")
        except json.JSONDecodeError:
            self.send_error(HTTPStatus.BAD_REQUEST, "Invalid JSON body")
            return

        reviews = payload.get("reviews")
        if not isinstance(reviews, list):
            self.send_error(HTTPStatus.BAD_REQUEST, "Field 'reviews' must be an array")
            return

        with DATA_LOCK:
            save_reviews(reviews)
        self._json_response({"saved": len(reviews)})

    def do_DELETE(self) -> None:  # noqa: N802
        if self.path != "/api/reviews":
            self.send_error(HTTPStatus.NOT_FOUND, "Endpoint not found")
            return

        with DATA_LOCK:
            save_reviews([])
        self._json_response({"saved": 0})

    def log_message(self, format: str, *args: Any) -> None:
        print(f"[call-review] {self.address_string()} - {format % args}")

    def _json_response(self, payload: dict[str, Any], status: int = 200) -> None:
        encoded = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(encoded)))
        self.end_headers()
        self.wfile.write(encoded)


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Serve the Nooks call review app.")
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=8000)
    return parser.parse_args()


def main() -> int:
    args = parse_args()
    ensure_data_dir()
    server = ThreadingHTTPServer((args.host, args.port), AppHandler)
    print(f"Serving call-review-app at http://{args.host}:{args.port}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
