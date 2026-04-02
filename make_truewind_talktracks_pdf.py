from pathlib import Path


PAGE_WIDTH = 612
PAGE_HEIGHT = 792
LEFT = 54
TOP = 742
BOTTOM = 54
FONT_SIZE_TITLE = 18
FONT_SIZE_HEADING = 13
FONT_SIZE_BODY = 10
LINE_GAP = 14


def escape_pdf_text(text: str) -> str:
    return text.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")


def wrap_text(text: str, max_chars: int) -> list[str]:
    words = text.split()
    if not words:
        return [""]
    lines = []
    current = words[0]
    for word in words[1:]:
        candidate = f"{current} {word}"
        if len(candidate) <= max_chars:
            current = candidate
        else:
            lines.append(current)
            current = word
    lines.append(current)
    return lines


def parse_markdown(md_path: Path) -> list[tuple[str, str]]:
    blocks = []
    for raw_line in md_path.read_text().splitlines():
        line = raw_line.strip()
        if not line:
            continue
        if line.startswith("# "):
            blocks.append(("title", line[2:].strip()))
        elif line.startswith("## "):
            blocks.append(("heading", line[3:].strip()))
        elif line.startswith("- "):
            blocks.append(("bullet", line[2:].strip()))
        else:
            blocks.append(("body", line))
    return blocks


def build_lines(blocks: list[tuple[str, str]]) -> list[tuple[str, str]]:
    lines = []
    for kind, text in blocks:
        if kind == "title":
            lines.append(("title", text))
            lines.append(("spacer", ""))
        elif kind == "heading":
            lines.append(("heading", text))
        elif kind == "bullet":
            wrapped = wrap_text(text, 82)
            for i, wrapped_line in enumerate(wrapped):
                prefix = "\u2022 " if i == 0 else "  "
                lines.append(("body", f"{prefix}{wrapped_line}"))
        elif kind == "body":
            wrapped = wrap_text(text, 88)
            for wrapped_line in wrapped:
                lines.append(("body", wrapped_line))
        lines.append(("spacer", ""))
    return lines


def render_content(lines: list[tuple[str, str]]) -> str:
    y = TOP
    commands = ["BT"]
    for kind, text in lines:
        if kind == "spacer":
            y -= 4
            continue
        if kind == "title":
            size = FONT_SIZE_TITLE
        elif kind == "heading":
            size = FONT_SIZE_HEADING
        else:
            size = FONT_SIZE_BODY
        if y < BOTTOM:
            break
        safe_text = escape_pdf_text(text)
        commands.append(f"/F1 {size} Tf")
        commands.append(f"1 0 0 1 {LEFT} {y} Tm")
        commands.append(f"({safe_text}) Tj")
        y -= LINE_GAP if kind != "title" else 20
    commands.append("ET")
    return "\n".join(commands)


def write_pdf(output_path: Path, content_stream: str) -> None:
    objects = []
    objects.append("<< /Type /Catalog /Pages 2 0 R >>")
    objects.append("<< /Type /Pages /Kids [3 0 R] /Count 1 >>")
    objects.append(
        f"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 {PAGE_WIDTH} {PAGE_HEIGHT}] "
        "/Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>"
    )
    objects.append("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>")
    stream_bytes = content_stream.encode("latin-1", errors="replace")
    objects.append(f"<< /Length {len(stream_bytes)} >>\nstream\n{content_stream}\nendstream")

    pdf = bytearray(b"%PDF-1.4\n")
    offsets = [0]
    for idx, obj in enumerate(objects, start=1):
        offsets.append(len(pdf))
        pdf.extend(f"{idx} 0 obj\n".encode("ascii"))
        pdf.extend(obj.encode("latin-1", errors="replace"))
        pdf.extend(b"\nendobj\n")

    xref_offset = len(pdf)
    pdf.extend(f"xref\n0 {len(objects) + 1}\n".encode("ascii"))
    pdf.extend(b"0000000000 65535 f \n")
    for offset in offsets[1:]:
        pdf.extend(f"{offset:010d} 00000 n \n".encode("ascii"))
    pdf.extend(
        f"trailer\n<< /Size {len(objects) + 1} /Root 1 0 R >>\nstartxref\n{xref_offset}\n%%EOF\n".encode(
            "ascii"
        )
    )
    output_path.write_bytes(pdf)


def main() -> None:
    base = Path(__file__).resolve().parent
    md_path = base / "truewind_talktracks.md"
    pdf_path = base / "truewind_talktracks.pdf"
    blocks = parse_markdown(md_path)
    lines = build_lines(blocks)
    content = render_content(lines)
    write_pdf(pdf_path, content)
    print(pdf_path)


if __name__ == "__main__":
    main()
