#!/usr/bin/env python3
"""Small Google Sheets helper for the Truewind prospecting tracker."""

from __future__ import annotations

import argparse
import csv
import os
import sys
from typing import List

VENDOR_DIR = os.path.join(os.path.dirname(__file__), ".vendor")
if os.path.isdir(VENDOR_DIR) and VENDOR_DIR not in sys.path:
    sys.path.insert(0, VENDOR_DIR)

from google.oauth2 import service_account
from googleapiclient.discovery import build

SCOPES = ["https://www.googleapis.com/auth/spreadsheets"]
DEFAULT_SHEET_ID = "1YB82dMpvYbwimkh4ATyDD26b7fbI_Fn0F_d7EPgAeu0"


def get_env(name: str, required: bool = True) -> str:
    value = os.getenv(name, "").strip()
    if required and not value:
        raise SystemExit(f"Missing required environment variable: {name}")
    return value


def get_service():
    creds_path = get_env("GOOGLE_SERVICE_ACCOUNT_FILE")
    credentials = service_account.Credentials.from_service_account_file(
        creds_path,
        scopes=SCOPES,
    )
    return build("sheets", "v4", credentials=credentials)


def get_sheet_id(cli_value: str | None) -> str:
    return cli_value or os.getenv("GOOGLE_SHEET_ID", DEFAULT_SHEET_ID)


def fetch_values(service, sheet_id: str, range_name: str) -> List[List[str]]:
    response = (
        service.spreadsheets()
        .values()
        .get(spreadsheetId=sheet_id, range=range_name)
        .execute()
    )
    return response.get("values", [])


def write_values(service, sheet_id: str, range_name: str, values: List[List[str]]):
    (
        service.spreadsheets()
        .values()
        .update(
            spreadsheetId=sheet_id,
            range=range_name,
            valueInputOption="RAW",
            body={"values": values},
        )
        .execute()
    )


def append_values(service, sheet_id: str, range_name: str, values: List[List[str]]):
    (
        service.spreadsheets()
        .values()
        .append(
            spreadsheetId=sheet_id,
            range=range_name,
            valueInputOption="RAW",
            insertDataOption="INSERT_ROWS",
            body={"values": values},
        )
        .execute()
    )


def load_csv(path: str) -> List[List[str]]:
    with open(path, newline="", encoding="utf-8") as handle:
        return [row for row in csv.reader(handle)]


def normalize_rows(rows: List[List[str]], width: int) -> List[List[str]]:
    normalized = []
    for row in rows:
        row = list(row[:width])
        if len(row) < width:
            row.extend([""] * (width - len(row)))
        normalized.append(row)
    return normalized


def cmd_show(args):
    service = get_service()
    sheet_id = get_sheet_id(args.sheet_id)
    rows = fetch_values(service, sheet_id, f"{args.tab}!A1:Z200")
    for row in rows:
        print("\t".join(row))


def cmd_import_csv(args):
    service = get_service()
    sheet_id = get_sheet_id(args.sheet_id)
    rows = load_csv(args.csv_path)
    if not rows:
        raise SystemExit("CSV file is empty.")

    if args.replace:
        write_values(service, sheet_id, f"{args.tab}!A1", rows)
        print(f"Replaced {args.tab} with {len(rows) - 1} data rows.")
        return

    append_values(service, sheet_id, f"{args.tab}!A1", rows[1:])
    print(f"Appended {len(rows) - 1} rows to {args.tab}.")


def cmd_move_completed(args):
    service = get_service()
    sheet_id = get_sheet_id(args.sheet_id)
    primary_rows = fetch_values(service, sheet_id, f"{args.primary_tab}!A1:Z5000")
    completed_rows = fetch_values(service, sheet_id, f"{args.completed_tab}!A1:Z5000")

    if not primary_rows:
        raise SystemExit(f"No rows found in {args.primary_tab}.")

    header = primary_rows[0]
    try:
        status_idx = header.index(args.status_column)
        company_idx = header.index("Company")
    except ValueError as exc:
        raise SystemExit(f"Missing expected column: {exc}") from exc

    to_keep = [header]
    to_move = []
    for row in normalize_rows(primary_rows[1:], len(header)):
        if row[status_idx].strip().lower() == args.completed_value.lower():
            to_move.append(row)
        else:
            to_keep.append(row)

    if not to_move:
        print("No completed rows found to move.")
        return

    completed_header = completed_rows[0] if completed_rows else header
    width = len(completed_header)
    to_move = normalize_rows(to_move, width)

    append_values(service, sheet_id, f"{args.completed_tab}!A1", to_move)
    write_values(service, sheet_id, f"{args.primary_tab}!A1", to_keep)
    print(
        f"Moved {len(to_move)} completed rows from {args.primary_tab} to {args.completed_tab}."
    )


def cmd_upsert_company(args):
    service = get_service()
    sheet_id = get_sheet_id(args.sheet_id)
    rows = fetch_values(service, sheet_id, f"{args.tab}!A1:Z5000")
    if not rows:
        raise SystemExit(f"No rows found in {args.tab}.")

    header = rows[0]
    payload = load_csv(args.csv_path)
    if len(payload) < 2:
        raise SystemExit("CSV must contain a header row and at least one data row.")
    incoming_header = payload[0]
    incoming_rows = payload[1:]

    if incoming_header != header:
        raise SystemExit("CSV header does not match the sheet header exactly.")

    company_idx = header.index("Company")
    current = normalize_rows(rows[1:], len(header))
    current_by_company = {row[company_idx]: row for row in current if row[company_idx]}

    for row in normalize_rows(incoming_rows, len(header)):
        company = row[company_idx]
        if not company:
            continue
        current_by_company[company] = row

    merged = [header] + sorted(current_by_company.values(), key=lambda row: row[company_idx])
    write_values(service, sheet_id, f"{args.tab}!A1", merged)
    print(f"Upserted {len(incoming_rows)} rows into {args.tab}.")


def build_parser():
    parser = argparse.ArgumentParser(description="Manage the Truewind prospecting sheet.")
    parser.add_argument("--sheet-id", help="Google Sheet ID. Defaults to env or known sheet.")

    subparsers = parser.add_subparsers(dest="command", required=True)

    show_parser = subparsers.add_parser("show", help="Print rows from a tab.")
    show_parser.add_argument("--tab", default="Primary")
    show_parser.set_defaults(func=cmd_show)

    import_parser = subparsers.add_parser("import-csv", help="Import a CSV into a tab.")
    import_parser.add_argument("csv_path")
    import_parser.add_argument("--tab", default="Primary")
    import_parser.add_argument("--replace", action="store_true")
    import_parser.set_defaults(func=cmd_import_csv)

    move_parser = subparsers.add_parser(
        "move-completed",
        help="Move completed rows from Primary to Completed.",
    )
    move_parser.add_argument("--primary-tab", default="Primary")
    move_parser.add_argument("--completed-tab", default="Completed")
    move_parser.add_argument("--status-column", default="Status")
    move_parser.add_argument("--completed-value", default="Completed")
    move_parser.set_defaults(func=cmd_move_completed)

    upsert_parser = subparsers.add_parser(
        "upsert-company",
        help="Replace or add rows keyed by Company from a CSV.",
    )
    upsert_parser.add_argument("csv_path")
    upsert_parser.add_argument("--tab", default="Primary")
    upsert_parser.set_defaults(func=cmd_upsert_company)

    return parser


def main():
    parser = build_parser()
    args = parser.parse_args()
    args.func(args)


if __name__ == "__main__":
    main()

