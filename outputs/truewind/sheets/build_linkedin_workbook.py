#!/usr/bin/env python3

import csv
import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
VENDOR_DIR = ROOT / "truewind_sheets" / ".vendor"
if str(VENDOR_DIR) not in sys.path:
    sys.path.insert(0, str(VENDOR_DIR))

import xlsxwriter


BASE_DIR = Path(__file__).resolve().parent
PRIMARY_CSV = BASE_DIR / "linkedin_primary_targets.csv"
COMPLETED_CSV = BASE_DIR / "linkedin_completed_targets.csv"
OUTPUT_XLSX = BASE_DIR / "Truewind_LinkedIn_Prospecting_Tracker.xlsx"


def load_csv(path: Path):
    with path.open(newline="", encoding="utf-8") as handle:
        return list(csv.reader(handle))


def apply_widths(worksheet, rows):
    if not rows:
        return
    widths = [len(cell) for cell in rows[0]]
    for row in rows[1:]:
        for i, cell in enumerate(row):
            widths[i] = min(max(widths[i], len(cell)), 60)
    for i, width in enumerate(widths):
        worksheet.set_column(i, i, min(max(width + 2, 14), 42))


def add_sheet(workbook, name, rows):
    worksheet = workbook.add_worksheet(name)
    header_format = workbook.add_format(
        {
            "bold": True,
            "bg_color": "#DDEBF7",
            "border": 1,
            "text_wrap": True,
            "valign": "top",
        }
    )
    cell_format = workbook.add_format(
        {
            "border": 1,
            "text_wrap": True,
            "valign": "top",
        }
    )
    note_format = workbook.add_format(
        {
            "border": 1,
            "text_wrap": True,
            "valign": "top",
            "font_color": "#44546A",
        }
    )

    for row_idx, row in enumerate(rows):
        fmt = header_format if row_idx == 0 else cell_format
        for col_idx, value in enumerate(row):
            if row_idx > 0 and col_idx in {11, 16}:
                fmt = note_format
            worksheet.write(row_idx, col_idx, value, fmt)

    worksheet.freeze_panes(1, 0)
    worksheet.autofilter(0, 0, max(len(rows) - 1, 0), max(len(rows[0]) - 1, 0))
    worksheet.set_row(0, 24)
    apply_widths(worksheet, rows)


def main():
    primary_rows = load_csv(PRIMARY_CSV)
    completed_rows = load_csv(COMPLETED_CSV)

    workbook = xlsxwriter.Workbook(str(OUTPUT_XLSX))
    add_sheet(workbook, "Primary", primary_rows)
    add_sheet(workbook, "Completed", completed_rows)
    workbook.close()
    print(OUTPUT_XLSX)


if __name__ == "__main__":
    main()
