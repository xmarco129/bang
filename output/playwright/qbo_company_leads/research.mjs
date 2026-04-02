import fs from "node:fs/promises";
import path from "node:path";

const OUTPUT_DIR = path.resolve("data");
const MASTER_JSON = path.join(OUTPUT_DIR, "master.json");
const MASTER_CSV = path.join(OUTPUT_DIR, "master.csv");
const BATCH_JSON = path.join(OUTPUT_DIR, "final.json");
const BATCH_CSV = path.join(OUTPUT_DIR, "final.csv");

const HEADERS = [
  "company_name",
  "company_domain",
  "company_website",
  "product_mentioned",
  "evidence_type",
  "evidence_url",
  "evidence_snippet",
  "product_confidence",
  "ceo_name",
  "ceo_exact_title",
  "ceo_source_url",
  "ceo_source_type",
  "cfo_name",
  "cfo_exact_title",
  "cfo_source_url",
  "cfo_source_type",
  "leadership_confidence",
  "notes"
];

function csvEscape(value) {
  const text = value == null ? "" : String(value);
  return `"${text.replace(/"/g, '""')}"`;
}

async function ensureDir(dir) {
  await fs.mkdir(dir, { recursive: true });
}

async function readJson(file, fallback) {
  try {
    return JSON.parse(await fs.readFile(file, "utf8"));
  } catch {
    return fallback;
  }
}

async function writeJson(file, data) {
  await fs.writeFile(file, `${JSON.stringify(data, null, 2)}\n`, "utf8");
}

async function saveCsv(file, rows) {
  const lines = [HEADERS.map(csvEscape).join(",")];
  for (const row of rows) {
    lines.push(HEADERS.map((header) => csvEscape(row[header] ?? "")).join(","));
  }
  await fs.writeFile(file, `${lines.join("\n")}\n`, "utf8");
}

async function main() {
  const seedFile = process.argv.find((arg) => arg.startsWith("--seed-file="))?.split("=")[1];
  const fresh = process.argv.includes("--fresh");
  await ensureDir(OUTPUT_DIR);

  if (fresh) {
    await writeJson(MASTER_JSON, []);
    await saveCsv(MASTER_CSV, []);
  }

  const master = await readJson(MASTER_JSON, []);
  const seen = new Set(master.map((row) => row.company_domain));
  const seeds = seedFile ? JSON.parse(await fs.readFile(seedFile, "utf8")) : [];
  const batch = [];

  for (const seed of seeds) {
    if (!seed.company_domain || seen.has(seed.company_domain)) continue;
    seen.add(seed.company_domain);
    batch.push({
      company_name: seed.company_name || "",
      company_domain: seed.company_domain || "",
      company_website: seed.company_website || "",
      product_mentioned: seed.product_mentioned || "QuickBooks Online",
      evidence_type: seed.evidence_type || "case_study",
      evidence_url: seed.evidence_url || "",
      evidence_snippet: seed.evidence_snippet || "",
      product_confidence: seed.product_confidence || "high",
      ceo_name: seed.ceo_name || "",
      ceo_exact_title: seed.ceo_exact_title || "",
      ceo_source_url: seed.ceo_source_url || "",
      ceo_source_type: seed.ceo_source_type || "",
      cfo_name: seed.cfo_name || "",
      cfo_exact_title: seed.cfo_exact_title || "",
      cfo_source_url: seed.cfo_source_url || "",
      cfo_source_type: seed.cfo_source_type || "",
      leadership_confidence: seed.leadership_confidence || (seed.ceo_name || seed.cfo_name ? "medium" : "low"),
      notes: seed.notes || ""
    });
  }

  const combined = master.concat(batch);
  await writeJson(BATCH_JSON, batch);
  await saveCsv(BATCH_CSV, batch);
  await writeJson(MASTER_JSON, combined);
  await saveCsv(MASTER_CSV, combined);
  await writeJson(path.join(OUTPUT_DIR, "errors.json"), []);
  await writeJson(path.join(OUTPUT_DIR, "rejections.json"), []);
  console.log(`Saved ${batch.length} new QBO companies to ${BATCH_CSV}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
