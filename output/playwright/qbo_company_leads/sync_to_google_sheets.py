#!/usr/bin/env python3
from __future__ import annotations

import argparse
import csv
import os
import re
import sys
from collections import Counter
from datetime import datetime
from typing import List

VENDOR_DIR = os.path.join("/Users/xaviermarco/Documents/Playground/truewind_sheets", ".vendor")
if os.path.isdir(VENDOR_DIR) and VENDOR_DIR not in sys.path:
    sys.path.insert(0, VENDOR_DIR)

from google.oauth2 import service_account
from googleapiclient.discovery import build

SCOPES = ["https://www.googleapis.com/auth/spreadsheets"]
DEFAULT_CREDS = "/Users/xaviermarco/Documents/Playground/truewind_sheets/service_account.json"
DEFAULT_BATCH_CSV = "/Users/xaviermarco/Documents/Playground/output/playwright/qbo_company_leads/data/final.csv"
DEFAULT_MASTER_CSV = "/Users/xaviermarco/Documents/Playground/output/playwright/qbo_company_leads/data/master.csv"
TAB_NAMES = ["QBO Summary", "QBO New Batch", "QBO Master"]


def extract_sheet_id(value: str) -> str:
    value = value.strip()
    match = re.search(r"/spreadsheets/d/([a-zA-Z0-9-_]+)", value)
    if match:
        return match.group(1)
    return value


def get_service(creds_path: str):
    credentials = service_account.Credentials.from_service_account_file(creds_path, scopes=SCOPES)
    return build("sheets", "v4", credentials=credentials)


def load_csv(pathname: str) -> List[List[str]]:
    with open(pathname, newline="", encoding="utf-8") as handle:
        return [row for row in csv.reader(handle)]


def build_summary_rows(batch_rows: List[List[str]], master_rows: List[List[str]]) -> List[List[str]]:
    batch_data = batch_rows[1:] if len(batch_rows) > 1 else []
    master_data = master_rows[1:] if len(master_rows) > 1 else []
    header_map = {name: idx for idx, name in enumerate(master_rows[0])} if master_rows else {}

    def value(row: List[str], column: str) -> str:
        idx = header_map.get(column)
        if idx is None or idx >= len(row):
            return ""
        return row[idx]

    product_counts = Counter(value(row, "product_confidence") for row in master_data)
    leadership_counts = Counter(value(row, "leadership_confidence") for row in master_data)
    updated_at = datetime.now().strftime("%Y-%m-%d %H:%M")

    rows = [
        ["QBO Company Leads Dashboard", ""],
        ["Updated", updated_at],
        [],
        ["Core Metrics", ""],
        ["Metric", "Value"],
        ["Master companies", str(len(master_data))],
        ["New batch companies", str(len(batch_data))],
        ["Master with CEO", str(sum(1 for row in master_data if value(row, "ceo_name")))],
        ["Master with CFO", str(sum(1 for row in master_data if value(row, "cfo_name")))],
        ["Master with CEO or CFO", str(sum(1 for row in master_data if value(row, "ceo_name") or value(row, "cfo_name")))],
        [],
        ["QBO Confidence", ""],
        ["Level", "Count"],
    ]
    for key in sorted(product_counts):
        rows.append([key or "blank", str(product_counts[key])])
    rows.append([])
    rows.append(["Leadership Confidence", ""])
    rows.append(["Level", "Count"])
    for key in sorted(leadership_counts):
        rows.append([key or "blank", str(leadership_counts[key])])
    return rows


def ensure_tabs(service, sheet_id: str, tab_names: List[str]):
    sheet = service.spreadsheets().get(spreadsheetId=sheet_id).execute()
    existing = {item["properties"]["title"]: item["properties"]["sheetId"] for item in sheet.get("sheets", [])}
    requests = []
    for name in tab_names:
        if name not in existing:
            requests.append({"addSheet": {"properties": {"title": name}}})
    if requests:
        service.spreadsheets().batchUpdate(spreadsheetId=sheet_id, body={"requests": requests}).execute()
        sheet = service.spreadsheets().get(spreadsheetId=sheet_id).execute()
        existing = {item["properties"]["title"]: item["properties"]["sheetId"] for item in sheet.get("sheets", [])}
    return existing


def clear_and_write(service, sheet_id: str, tab_name: str, values: List[List[str]]) -> None:
    service.spreadsheets().values().clear(
        spreadsheetId=sheet_id,
        range=f"{tab_name}!A:ZZ",
        body={},
    ).execute()
    if not values:
        return
    service.spreadsheets().values().update(
        spreadsheetId=sheet_id,
        range=f"{tab_name}!A1",
        valueInputOption="RAW",
        body={"values": values},
    ).execute()


def rgb(hex_code: str):
    hex_code = hex_code.lstrip("#")
    return {
        "red": int(hex_code[0:2], 16) / 255,
        "green": int(hex_code[2:4], 16) / 255,
        "blue": int(hex_code[4:6], 16) / 255,
    }


def update_column_width(sheet_id: int, start: int, end: int, pixel_size: int):
    return {
        "updateDimensionProperties": {
            "range": {
                "sheetId": sheet_id,
                "dimension": "COLUMNS",
                "startIndex": start,
                "endIndex": end,
            },
            "properties": {"pixelSize": pixel_size},
            "fields": "pixelSize",
        }
    }


def repeat_cell(sheet_id: int, start_row: int, end_row: int, start_col: int, end_col: int, cell_format: dict, fields: str):
    return {
        "repeatCell": {
            "range": {
                "sheetId": sheet_id,
                "startRowIndex": start_row,
                "endRowIndex": end_row,
                "startColumnIndex": start_col,
                "endColumnIndex": end_col,
            },
            "cell": {"userEnteredFormat": cell_format},
            "fields": fields,
        }
    }


def format_summary_sheet(service, sheet_id: str, tab_id: int, rows: List[List[str]]) -> None:
    section_rows = [idx for idx, row in enumerate(rows, start=1) if row and row[0] in {"Core Metrics", "QBO Confidence", "Leadership Confidence"}]
    header_rows = [idx for idx, row in enumerate(rows, start=1) if row and row[0] in {"Metric", "Level"}]
    requests = [
        {
            "mergeCells": {
                "range": {"sheetId": tab_id, "startRowIndex": 0, "endRowIndex": 1, "startColumnIndex": 0, "endColumnIndex": 2},
                "mergeType": "MERGE_ALL",
            }
        },
        {
            "updateSheetProperties": {
                "properties": {"sheetId": tab_id, "gridProperties": {"frozenRowCount": 1}},
                "fields": "gridProperties.frozenRowCount",
            }
        },
        repeat_cell(
            tab_id,
            0,
            1,
            0,
            2,
            {
                "backgroundColor": rgb("27566B"),
                "textFormat": {"foregroundColor": rgb("FFFFFF"), "fontSize": 16, "bold": True},
                "horizontalAlignment": "LEFT",
            },
            "userEnteredFormat(backgroundColor,textFormat,horizontalAlignment)",
        ),
        repeat_cell(
            tab_id,
            1,
            2,
            0,
            2,
            {
                "backgroundColor": rgb("EEF7F9"),
                "textFormat": {"foregroundColor": rgb("4D4D4D"), "italic": True},
            },
            "userEnteredFormat(backgroundColor,textFormat)",
        ),
        update_column_width(tab_id, 0, 1, 220),
        update_column_width(tab_id, 1, 2, 120),
    ]
    for row_number in section_rows:
        requests.append(
            repeat_cell(
                tab_id,
                row_number - 1,
                row_number,
                0,
                2,
                {
                    "backgroundColor": rgb("D9F0F2"),
                    "textFormat": {"bold": True, "foregroundColor": rgb("1F1F1F")},
                },
                "userEnteredFormat(backgroundColor,textFormat)",
            )
        )
    for row_number in header_rows:
        requests.append(
            repeat_cell(
                tab_id,
                row_number - 1,
                row_number,
                0,
                2,
                {
                    "backgroundColor": rgb("3FA7B4"),
                    "textFormat": {"bold": True, "foregroundColor": rgb("FFFFFF")},
                    "horizontalAlignment": "CENTER",
                },
                "userEnteredFormat(backgroundColor,textFormat,horizontalAlignment)",
            )
        )
    service.spreadsheets().batchUpdate(spreadsheetId=sheet_id, body={"requests": requests}).execute()


def format_data_sheet(service, sheet_id: str, tab_id: int, row_count: int, col_count: int) -> None:
    last_row = max(row_count, 1)
    requests = [
        {
            "updateSheetProperties": {
                "properties": {"sheetId": tab_id, "gridProperties": {"frozenRowCount": 1}},
                "fields": "gridProperties.frozenRowCount",
            }
        },
        {
            "setBasicFilter": {
                "filter": {
                    "range": {
                        "sheetId": tab_id,
                        "startRowIndex": 0,
                        "endRowIndex": last_row,
                        "startColumnIndex": 0,
                        "endColumnIndex": col_count,
                    }
                }
            }
        },
        repeat_cell(
            tab_id,
            0,
            1,
            0,
            col_count,
            {
                "backgroundColor": rgb("27566B"),
                "textFormat": {"foregroundColor": rgb("FFFFFF"), "bold": True},
                "horizontalAlignment": "CENTER",
                "wrapStrategy": "WRAP",
            },
            "userEnteredFormat(backgroundColor,textFormat,horizontalAlignment,wrapStrategy)",
        ),
        repeat_cell(
            tab_id,
            1,
            last_row,
            0,
            col_count,
            {
                "verticalAlignment": "TOP",
                "wrapStrategy": "WRAP",
            },
            "userEnteredFormat(verticalAlignment,wrapStrategy)",
        ),
        update_column_width(tab_id, 0, 1, 180),
        update_column_width(tab_id, 1, 2, 140),
        update_column_width(tab_id, 2, 3, 180),
        update_column_width(tab_id, 3, 4, 150),
        update_column_width(tab_id, 4, 5, 130),
        update_column_width(tab_id, 5, 6, 220),
        update_column_width(tab_id, 6, 7, 420),
        update_column_width(tab_id, 7, 8, 120),
        update_column_width(tab_id, 8, 9, 160),
        update_column_width(tab_id, 9, 10, 180),
        update_column_width(tab_id, 10, 11, 220),
        update_column_width(tab_id, 11, 12, 120),
        update_column_width(tab_id, 12, 13, 160),
        update_column_width(tab_id, 13, 14, 180),
        update_column_width(tab_id, 14, 15, 220),
        update_column_width(tab_id, 15, 16, 120),
        update_column_width(tab_id, 16, 17, 130),
        update_column_width(tab_id, 17, 18, 240),
    ]
    service.spreadsheets().batchUpdate(spreadsheetId=sheet_id, body={"requests": requests}).execute()


def main():
    parser = argparse.ArgumentParser(description="Sync QBO company lead outputs to Google Sheets.")
    parser.add_argument("--sheet", required=True, help="Google Sheet URL or sheet ID")
    parser.add_argument("--creds", default=DEFAULT_CREDS)
    parser.add_argument("--batch-csv", default=DEFAULT_BATCH_CSV)
    parser.add_argument("--master-csv", default=DEFAULT_MASTER_CSV)
    args = parser.parse_args()

    sheet_id = extract_sheet_id(args.sheet)
    service = get_service(args.creds)
    batch_rows = load_csv(args.batch_csv)
    master_rows = load_csv(args.master_csv)
    summary_rows = build_summary_rows(batch_rows, master_rows)

    tab_ids = ensure_tabs(service, sheet_id, TAB_NAMES)
    clear_and_write(service, sheet_id, "QBO Summary", summary_rows)
    clear_and_write(service, sheet_id, "QBO New Batch", batch_rows)
    clear_and_write(service, sheet_id, "QBO Master", master_rows)
    format_summary_sheet(service, sheet_id, tab_ids["QBO Summary"], summary_rows)
    format_data_sheet(service, sheet_id, tab_ids["QBO New Batch"], len(batch_rows), len(batch_rows[0]) if batch_rows else 18)
    format_data_sheet(service, sheet_id, tab_ids["QBO Master"], len(master_rows), len(master_rows[0]) if master_rows else 18)
    print(f"Synced QBO Summary, QBO New Batch, and QBO Master to https://docs.google.com/spreadsheets/d/{sheet_id}/edit")


if __name__ == "__main__":
    main()
