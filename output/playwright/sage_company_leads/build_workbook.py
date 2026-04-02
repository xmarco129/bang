import argparse
import json
import os
from collections import Counter

from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter


HEADER_FILL = PatternFill("solid", fgColor="1F4E78")
HEADER_FONT = Font(color="FFFFFF", bold=True)
TAB_FILL = PatternFill("solid", fgColor="D9EAF7")
LINK_FONT = Font(color="0563C1", underline="single")

HEADERS = [
    "company_name",
    "company_domain",
    "company_website",
    "sage_product_mentioned",
    "sage_evidence_type",
    "sage_evidence_url",
    "sage_evidence_snippet",
    "sage_confidence",
    "ceo_name",
    "ceo_exact_title",
    "ceo_source_url",
    "ceo_source_type",
    "cfo_name",
    "cfo_exact_title",
    "cfo_source_url",
    "cfo_source_type",
    "leadership_confidence",
    "notes",
]


def read_rows(pathname):
    if not os.path.exists(pathname):
        return []
    with open(pathname, "r", encoding="utf-8") as handle:
        return json.load(handle)


def style_header(ws, row_number=1):
    for cell in ws[row_number]:
        cell.fill = HEADER_FILL
        cell.font = HEADER_FONT
        cell.alignment = Alignment(horizontal="center", vertical="center")


def autosize(ws):
    widths = {}
    for row in ws.iter_rows():
        for cell in row:
            value = "" if cell.value is None else str(cell.value)
            widths[cell.column] = min(max(widths.get(cell.column, 0), len(value) + 2), 60)
    for column_index, width in widths.items():
        ws.column_dimensions[get_column_letter(column_index)].width = width


def write_table(ws, rows):
    ws.freeze_panes = "A2"
    ws.auto_filter.ref = f"A1:R{max(2, len(rows) + 1)}"
    ws.append(HEADERS)
    style_header(ws)
    for row in rows:
        values = [row.get(header, "") for header in HEADERS]
        ws.append(values)

    url_columns = {"company_website", "sage_evidence_url", "ceo_source_url", "cfo_source_url"}
    for idx, header in enumerate(HEADERS, start=1):
        if header not in url_columns:
            continue
        for row_index in range(2, len(rows) + 2):
            cell = ws.cell(row=row_index, column=idx)
            if cell.value:
                cell.hyperlink = str(cell.value)
                cell.font = LINK_FONT

    for row in ws.iter_rows(min_row=2):
        for cell in row:
            cell.alignment = Alignment(vertical="top", wrap_text=True)
    autosize(ws)


def build_summary(ws, master_rows, batch_rows):
    ws["A1"] = "Sage Company Leads"
    ws["A1"].font = Font(size=16, bold=True)
    ws["A3"] = "Metric"
    ws["B3"] = "Value"
    ws["A4"] = "Master companies"
    ws["B4"] = len(master_rows)
    ws["A5"] = "New batch companies"
    ws["B5"] = len(batch_rows)
    ws["A6"] = "Master with CEO"
    ws["B6"] = sum(1 for row in master_rows if row.get("ceo_name"))
    ws["A7"] = "Master with CFO"
    ws["B7"] = sum(1 for row in master_rows if row.get("cfo_name"))
    ws["A8"] = "Master with CEO or CFO"
    ws["B8"] = sum(1 for row in master_rows if row.get("ceo_name") or row.get("cfo_name"))

    style_header(ws, 3)
    for cell in ("A10", "B10"):
        ws[cell].fill = TAB_FILL
        ws[cell].font = Font(bold=True)
    ws["A10"] = "Sage Confidence"
    ws["B10"] = "Count"
    sage_counts = Counter(row.get("sage_confidence", "") for row in master_rows)
    line = 11
    for key in sorted(sage_counts):
      ws[f"A{line}"] = key or "blank"
      ws[f"B{line}"] = sage_counts[key]
      line += 1

    ws[f"A{line + 1}"] = "Leadership Confidence"
    ws[f"B{line + 1}"] = "Count"
    ws[f"A{line + 1}"].fill = TAB_FILL
    ws[f"B{line + 1}"].fill = TAB_FILL
    ws[f"A{line + 1}"].font = Font(bold=True)
    ws[f"B{line + 1}"].font = Font(bold=True)
    leadership_counts = Counter(row.get("leadership_confidence", "") for row in master_rows)
    line += 2
    for key in sorted(leadership_counts):
      ws[f"A{line}"] = key or "blank"
      ws[f"B{line}"] = leadership_counts[key]
      line += 1

    ws.column_dimensions["A"].width = 28
    ws.column_dimensions["B"].width = 14


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--batch-json", required=True)
    parser.add_argument("--master-json", required=True)
    parser.add_argument("--output-xlsx", required=True)
    args = parser.parse_args()

    batch_rows = read_rows(args.batch_json)
    master_rows = read_rows(args.master_json)

    wb = Workbook()
    summary = wb.active
    summary.title = "Summary"
    build_summary(summary, master_rows, batch_rows)

    batch_sheet = wb.create_sheet("New Batch")
    write_table(batch_sheet, batch_rows)

    master_sheet = wb.create_sheet("Master")
    write_table(master_sheet, master_rows)

    os.makedirs(os.path.dirname(args.output_xlsx), exist_ok=True)
    wb.save(args.output_xlsx)
    print(args.output_xlsx)


if __name__ == "__main__":
    main()
