import fs from "node:fs/promises";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { chromium } from "playwright";

const OUTPUT_DIR = path.resolve("data");
const PROJECT_DIR = path.resolve(".");
const WORKBOOK_DIR = path.resolve("/Users/xaviermarco/Documents/Playground/output/spreadsheet");
const WORKBOOK_PATH = path.join(WORKBOOK_DIR, "sage_company_leads.xlsx");
const PYTHON_VENDOR_DIR = path.join(PROJECT_DIR, ".vendor", "python");
const MASTER_JSON = path.join(OUTPUT_DIR, "master.json");
const MASTER_CSV = path.join(OUTPUT_DIR, "master.csv");
const BATCH_JSON = path.join(OUTPUT_DIR, "final.json");
const BATCH_CSV = path.join(OUTPUT_DIR, "final.csv");
const INTERMEDIATE_JSON = path.join(OUTPUT_DIR, "intermediate.json");
const ERRORS_JSON = path.join(OUTPUT_DIR, "errors.json");
const REJECTIONS_JSON = path.join(OUTPUT_DIR, "rejections.json");
const SEARCH_ENGINE = "https://www.bing.com/search?q=";
const REQUEST_DELAY_MS = 1500;
const NAVIGATION_TIMEOUT_MS = 25000;
const DEFAULT_MAX_COMPANIES = 50;
const DEFAULT_MAX_RESULTS_PER_QUERY = 10;
const DEFAULT_HEADLESS = true;

const DEFAULT_SEARCH_QUERIES = [
  '"Sage Intacct" "customer story"',
  '"Sage Intacct" "case study"',
  '"Sage Intacct" "uses"',
  '"Sage Intacct" "implemented"',
  '"Sage Intacct" "migrated to"',
  '"Sage Intacct" "careers"',
  '"Sage Intacct" "job"',
  '"Sage 100" "uses"',
  '"Sage 300" "uses"',
  '"Sage X3" "uses"',
  '"Sage 100" "career"',
  '"Sage 300" "career"',
  '"Sage" ERP "customer story"',
  '"experience with Sage Intacct"',
  '"experience with Sage 100"',
  '"experience with Sage 300"',
  '"Controller" "Sage Intacct"',
  '"CFO" "Sage Intacct"',
  '"accounts payable" "Sage Intacct"',
  '"ERP" "Sage Intacct"'
];

const SAGE_PRODUCTS = [
  "Sage Intacct",
  "Sage 100",
  "Sage 300",
  "Sage X3",
  "Sage 50",
  "Sage ERP"
];

const CEO_TITLES = [
  "Chief Executive Officer",
  "CEO",
  "President and CEO",
  "President & CEO",
  "Managing Director",
  "General Manager"
];

const CFO_TITLES = [
  "Chief Financial Officer",
  "CFO",
  "Executive Vice President, Finance",
  "EVP Finance",
  "SVP Finance",
  "VP Finance",
  "Vice President of Finance",
  "Finance Director",
  "Director of Finance",
  "Chief Accounting Officer"
];

const LEADERSHIP_PATHS = [
  "/leadership",
  "/about/leadership",
  "/about-us/leadership",
  "/team",
  "/our-team",
  "/leadership-team",
  "/executive-team",
  "/company/leadership",
  "/company/team",
  "/about",
  "/about-us",
  "/investors/corporate-governance/management",
  "/investors"
];

const BLOCKED_HOST_FRAGMENTS = [
  "linkedin.com",
  "zoominfo.com",
  "rocketreach.co",
  "facebook.com",
  "instagram.com",
  "crunchbase.com"
];

const SOURCE_ONLY_DOMAINS = [
  "sage.com",
  "armanino.com",
  "forvismazars.us",
  "rsmus.com",
  "bkd.com"
];

const GENERIC_TITLE_PATTERNS = [
  /\bimplementation partner\b/i,
  /\bhow to implement\b/i,
  /\bprofessional services\b/i,
  /\bresources\b/i,
  /\bconsulting\b/i,
  /\bcompare\b/i,
  /\bpricing\b/i,
  /\bimplementation\b/i
];

const VENDOR_EVIDENCE_PATTERNS = [
  /\bcustomer story\b/i,
  /\bcase study\b/i,
  /\bsuccess story\b/i,
  /\bsuccess stories\b/i
];

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function cleanText(value) {
  return (value || "").replace(/\s+/g, " ").trim();
}

function toRootDomain(hostname) {
  const clean = hostname.replace(/^www\./, "").toLowerCase();
  const parts = clean.split(".");
  if (parts.length <= 2) return clean;
  return parts.slice(-2).join(".");
}

function csvEscape(value) {
  const text = value == null ? "" : String(value);
  return `"${text.replace(/"/g, '""')}"`;
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function titleVariants(title) {
  const escaped = escapeRegex(title);
  return new RegExp(escaped.replace(/\\\s+/g, "\\s+"), "i");
}

function snippetAround(text, needleRegex) {
  const match = text.match(needleRegex);
  if (!match || match.index == null) return "";
  const start = Math.max(0, match.index - 140);
  const end = Math.min(text.length, match.index + match[0].length + 180);
  return cleanText(text.slice(start, end));
}

function detectSageProduct(text) {
  const lower = text.toLowerCase();
  for (const product of SAGE_PRODUCTS) {
    if (lower.includes(product.toLowerCase())) return product;
  }
  return "Sage";
}

function detectEvidenceType(url, text) {
  const lowerUrl = url.toLowerCase();
  const lowerText = text.toLowerCase();
  if (lowerUrl.endsWith(".pdf")) return "public_document";
  if (lowerText.includes("case study") || lowerUrl.includes("case-study") || lowerUrl.includes("success-stories")) {
    return "case_study";
  }
  if (lowerText.includes("customer story") || lowerUrl.includes("customer-story")) return "customer_story";
  if (lowerUrl.includes("/jobs") || lowerUrl.includes("/careers") || lowerText.includes("job description")) {
    return "job_posting";
  }
  if (lowerText.includes("partner")) return "partner_page";
  if (lowerText.includes("press release") || lowerUrl.includes("/news/")) return "press_release";
  return "web_page";
}

function detectSageConfidence(text, url) {
  const lower = text.toLowerCase();
  if (/\b(implemented|migrated to|selected|uses|using|runs on|powered by|switched to)\b/.test(lower) && /\bsage\b/.test(lower)) {
    return "high";
  }
  if ((url.includes("/careers") || url.includes("/jobs") || /\brequire(s|d)?\s+experience\b/.test(lower)) && /\bsage\b/.test(lower)) {
    return "medium";
  }
  return /\bsage\b/.test(lower) ? "low" : "";
}

function companyNameFromTitle(title, domain) {
  const left = cleanText(title.split("|")[0].split(" - ")[0]);
  if (left && left.length >= 3) return left;
  return domain.split(".")[0];
}

function companyNameFromVendorTitle(title) {
  const clean = cleanText(title);
  const first = clean.split("|")[0].split(" - ")[0];
  const stripped = cleanText(
    first
      .replace(/\b(customer story|case study|success story|success stories)\b/gi, "")
      .replace(/\bwith\s+sage.*$/i, "")
      .replace(/\buses\s+sage.*$/i, "")
      .replace(/\bimplemented\s+sage.*$/i, "")
      .replace(/\bmigrated\s+to\s+sage.*$/i, "")
      .replace(/\bpowered by\s+sage.*$/i, "")
      .replace(/\s{2,}/g, " ")
  );
  return stripped;
}

function looksLikeCompanyDomain(urlString) {
  try {
    const hostname = new URL(urlString).hostname.toLowerCase();
    return !BLOCKED_HOST_FRAGMENTS.some((fragment) => hostname.includes(fragment));
  } catch {
    return false;
  }
}

function isSourceOnlyDomain(hostname) {
  return SOURCE_ONLY_DOMAINS.includes(toRootDomain(hostname));
}

function looksGenericTitle(title) {
  return GENERIC_TITLE_PATTERNS.some((pattern) => pattern.test(title));
}

function hasVendorEvidenceTitle(title) {
  return VENDOR_EVIDENCE_PATTERNS.some((pattern) => pattern.test(title));
}

function buildNotes(candidate) {
  const notes = [];
  if (!candidate.ceo_name) notes.push("No public CEO found");
  if (!candidate.cfo_name) notes.push("No public CFO found");
  return notes.join("; ");
}

async function ensureDir(dir) {
  await fs.mkdir(dir, { recursive: true });
}

async function writeJson(file, data) {
  await fs.writeFile(file, `${JSON.stringify(data, null, 2)}\n`, "utf8");
}

async function readJson(file, fallback) {
  try {
    return JSON.parse(await fs.readFile(file, "utf8"));
  } catch {
    return fallback;
  }
}

async function resetBatchFiles() {
  await writeJson(INTERMEDIATE_JSON, []);
  await writeJson(BATCH_JSON, []);
  await writeJson(ERRORS_JSON, []);
  await writeJson(REJECTIONS_JSON, []);
  await saveCsv(BATCH_CSV, []);
}

async function resetMasterFiles() {
  await writeJson(MASTER_JSON, []);
  await saveCsv(MASTER_CSV, []);
}

function buildWorkbook() {
  const result = spawnSync(
    "python3",
    [
      path.join(PROJECT_DIR, "build_workbook.py"),
      "--batch-json",
      BATCH_JSON,
      "--master-json",
      MASTER_JSON,
      "--output-xlsx",
      WORKBOOK_PATH
    ],
    {
      cwd: PROJECT_DIR,
      env: {
        ...process.env,
        PYTHONPATH: [PYTHON_VENDOR_DIR, process.env.PYTHONPATH].filter(Boolean).join(":")
      },
      encoding: "utf8"
    }
  );

  if (result.status !== 0) {
    const detail = [result.stdout, result.stderr].filter(Boolean).join("\n").trim();
    throw new Error(detail || "Workbook generation failed");
  }
}

async function saveCsv(file, rows) {
  const headers = [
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
    "notes"
  ];
  const lines = [headers.map(csvEscape).join(",")];
  for (const row of rows) {
    lines.push(headers.map((header) => csvEscape(row[header] ?? "")).join(","));
  }
  await fs.writeFile(file, `${lines.join("\n")}\n`, "utf8");
}

async function loadQueries(filePath) {
  if (!filePath) return DEFAULT_SEARCH_QUERIES;
  const raw = await fs.readFile(filePath, "utf8");
  return raw.split(/\r?\n/).map(cleanText).filter(Boolean);
}

async function loadSeeds(filePath) {
  if (!filePath) return [];
  return JSON.parse(await fs.readFile(filePath, "utf8"));
}

async function searchResults(page, query, maxResults) {
  const url = `${SEARCH_ENGINE}${encodeURIComponent(query)}`;
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: NAVIGATION_TIMEOUT_MS });
  await page.waitForTimeout(1200);
  return page.$$eval("li.b_algo", (nodes, limit) =>
    nodes.slice(0, limit).map((node) => {
      const titleEl = node.querySelector("h2");
      const anchor = node.querySelector("h2 a");
      const snippetEl = node.querySelector(".b_caption p");
      return {
        title: titleEl?.textContent?.trim() || "",
        url: anchor?.href || "",
        snippet: snippetEl?.textContent?.trim() || ""
      };
    }).filter((row) => row.url), maxResults);
}

async function openPage(context, url) {
  const page = await context.newPage();
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: NAVIGATION_TIMEOUT_MS });
  await page.waitForTimeout(1000);
  return page;
}

async function extractPageText(page) {
  const title = cleanText(await page.title());
  const text = cleanText(await page.evaluate(() => document.body?.innerText || ""));
  return { title, text, combined: cleanText(`${title} ${text}`) };
}

async function buildCandidate(context, result) {
  if (!looksLikeCompanyDomain(result.url)) return null;
  let page;
  try {
    page = await openPage(context, result.url);
    const currentUrl = page.url();
    if (!looksLikeCompanyDomain(currentUrl)) return null;
    const { title, combined } = await extractPageText(page);
    if (!/\bsage\b/i.test(combined)) return null;
    if (looksGenericTitle(title)) return null;
    const parsed = new URL(currentUrl);
    const sourceDomain = toRootDomain(parsed.hostname);
    let companyName = companyNameFromTitle(title, sourceDomain);
    let companyDomain = sourceDomain;
    let companyWebsite = `${parsed.protocol}//${companyDomain}`;
    if (isSourceOnlyDomain(parsed.hostname)) {
      if (!hasVendorEvidenceTitle(title)) return null;
      const vendorName = companyNameFromVendorTitle(title);
      if (!vendorName || /sage\b/i.test(vendorName) || vendorName.length < 4) return null;
      const resolved = await resolveCompanyWebsite(context, vendorName);
      if (!resolved) return null;
      companyName = vendorName;
      companyDomain = resolved.companyDomain;
      companyWebsite = resolved.companyWebsite;
    }
    const sageConfidence = detectSageConfidence(combined, currentUrl);
    if (!["high", "medium"].includes(sageConfidence)) return null;
    return {
      company_name: companyName,
      company_domain: companyDomain,
      company_website: companyWebsite,
      sage_product_mentioned: detectSageProduct(combined),
      sage_evidence_type: detectEvidenceType(currentUrl, combined),
      sage_evidence_url: currentUrl,
      sage_evidence_snippet: snippetAround(combined, /\bSage(?:\s+Intacct|\s+100|\s+300|\s+X3|\s+ERP)?\b/i) || result.snippet,
      sage_confidence: sageConfidence,
      ceo_name: "",
      ceo_exact_title: "",
      ceo_source_url: "",
      ceo_source_type: "",
      cfo_name: "",
      cfo_exact_title: "",
      cfo_source_url: "",
      cfo_source_type: "",
      leadership_confidence: "",
      notes: ""
    };
  } catch (error) {
    return { error: `${result.url}: ${error.message}` };
  } finally {
    await page?.close().catch(() => {});
    await sleep(REQUEST_DELAY_MS);
  }
}

async function resolveCompanyWebsite(context, companyName) {
  const page = await context.newPage();
  try {
    const results = await searchResults(page, `"${companyName}" official site`, 6);
    for (const result of results) {
      if (!looksLikeCompanyDomain(result.url)) continue;
      const hostname = new URL(result.url).hostname;
      if (isSourceOnlyDomain(hostname)) continue;
      return {
        companyDomain: toRootDomain(hostname),
        companyWebsite: `${new URL(result.url).protocol}//${toRootDomain(hostname)}`
      };
    }
  } finally {
    await page.close().catch(() => {});
    await sleep(REQUEST_DELAY_MS);
  }
  return null;
}

function extractName(lines, index, titleRegex) {
  const windowLines = lines.slice(Math.max(0, index - 3), index + 3);
  for (const line of windowLines) {
    if (titleRegex.test(line)) continue;
    const match = line.match(/\b[A-Z][a-z]+(?:\s+[A-Z][a-z.'-]+){1,3}\b/);
    if (match) return match[0];
  }
  return "";
}

async function findLeaderOnPage(page, titles) {
  const text = await page.evaluate(() => document.body?.innerText || "");
  const lines = text.split(/\n+/).map(cleanText).filter(Boolean);
  for (const title of titles) {
    const regex = titleVariants(title);
    const index = lines.findIndex((line) => regex.test(line));
    if (index === -1) continue;
    const name = extractName(lines, index, regex);
    if (!name) continue;
    return {
      name,
      title: lines[index],
      url: page.url(),
      sourceType: "org_site"
    };
  }
  return null;
}

async function findLeaderViaPaths(context, company, titles) {
  for (const pathSuffix of LEADERSHIP_PATHS) {
    const page = await context.newPage();
    try {
      await page.goto(`${company.company_website}${pathSuffix}`, { waitUntil: "domcontentloaded", timeout: 15000 });
      await page.waitForTimeout(800);
      const leader = await findLeaderOnPage(page, titles);
      if (leader) return leader;
    } catch {
      // ignore
    } finally {
      await page.close().catch(() => {});
      await sleep(300);
    }
  }
  return null;
}

async function findLeaderViaSearch(context, company, titles) {
  const page = await context.newPage();
  try {
    const query = `site:${company.company_domain} ${titles.map((value) => `"${value}"`).join(" OR ")}`;
    const results = await searchResults(page, query, 6);
    for (const result of results) {
      if (!result.url.includes(company.company_domain)) continue;
      const detailPage = await openPage(context, result.url);
      try {
        const leader = await findLeaderOnPage(detailPage, titles);
        if (leader) return leader;
      } finally {
        await detailPage.close().catch(() => {});
      }
    }
  } finally {
    await page.close().catch(() => {});
    await sleep(REQUEST_DELAY_MS);
  }
  return null;
}

async function enrichLeadership(context, company) {
  const ceo = await findLeaderViaPaths(context, company, CEO_TITLES) || await findLeaderViaSearch(context, company, CEO_TITLES);
  const cfo = await findLeaderViaPaths(context, company, CFO_TITLES) || await findLeaderViaSearch(context, company, CFO_TITLES);
  if (ceo) {
    company.ceo_name = ceo.name;
    company.ceo_exact_title = ceo.title;
    company.ceo_source_url = ceo.url;
    company.ceo_source_type = ceo.sourceType;
  }
  if (cfo) {
    company.cfo_name = cfo.name;
    company.cfo_exact_title = cfo.title;
    company.cfo_source_url = cfo.url;
    company.cfo_source_type = cfo.sourceType;
  }
  company.leadership_confidence = company.ceo_name || company.cfo_name ? "high" : "low";
  company.notes = buildNotes(company);
}

async function main() {
  const maxCompanies = Number(process.argv.find((arg) => arg.startsWith("--max-companies="))?.split("=")[1] || DEFAULT_MAX_COMPANIES);
  const maxResultsPerQuery = Number(process.argv.find((arg) => arg.startsWith("--per-query="))?.split("=")[1] || DEFAULT_MAX_RESULTS_PER_QUERY);
  const queriesFile = process.argv.find((arg) => arg.startsWith("--queries-file="))?.split("=")[1];
  const seedFile = process.argv.find((arg) => arg.startsWith("--seed-file="))?.split("=")[1];
  const fresh = process.argv.includes("--fresh");
  const headless = process.argv.includes("--headed") ? false : DEFAULT_HEADLESS;
  const queries = await loadQueries(queriesFile);
  const seeds = await loadSeeds(seedFile);

  await ensureDir(OUTPUT_DIR);
  await ensureDir(WORKBOOK_DIR);
  if (fresh) {
    await resetMasterFiles();
  }
  await resetBatchFiles();

  const masterCompanies = await readJson(MASTER_JSON, []);

  const browser = await chromium.launch({ headless });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36"
  });

  const searchPage = await context.newPage();
  const batchCompanies = [];
  const errors = [];
  const rejections = [];
  const seenEvidenceUrls = new Set();
  const seenDomains = new Set(masterCompanies.map((company) => company.company_domain));

  try {
    if (seeds.length > 0) {
      for (const seed of seeds) {
        if (batchCompanies.length >= maxCompanies) break;
        if (!seed.company_domain || seenDomains.has(seed.company_domain)) continue;
        const candidate = {
          company_name: seed.company_name,
          company_domain: seed.company_domain,
          company_website: seed.company_website,
          sage_product_mentioned: seed.sage_product_mentioned || "Sage Intacct",
          sage_evidence_type: seed.sage_evidence_type || "case_study",
          sage_evidence_url: seed.sage_evidence_url,
          sage_evidence_snippet: seed.sage_evidence_snippet || "",
          sage_confidence: seed.sage_confidence || "high",
          ceo_name: "",
          ceo_exact_title: "",
          ceo_source_url: "",
          ceo_source_type: "",
          cfo_name: "",
          cfo_exact_title: "",
          cfo_source_url: "",
          cfo_source_type: "",
          leadership_confidence: "",
          notes: ""
        };
        seenDomains.add(candidate.company_domain);
        await enrichLeadership(context, candidate);
        batchCompanies.push(candidate);
        await writeJson(INTERMEDIATE_JSON, batchCompanies);
      }
    } else {
      for (const query of queries) {
        if (batchCompanies.length >= maxCompanies) break;
        const results = await searchResults(searchPage, query, maxResultsPerQuery);
        for (const result of results) {
          if (batchCompanies.length >= maxCompanies) break;
          if (!result.url || seenEvidenceUrls.has(result.url)) continue;
          seenEvidenceUrls.add(result.url);
          const candidate = await buildCandidate(context, result);
          if (!candidate) {
            rejections.push({ query, url: result.url, title: result.title, reason: "filtered" });
            continue;
          }
          if (candidate.error) {
            errors.push(candidate.error);
            continue;
          }
          if (seenDomains.has(candidate.company_domain)) continue;
          seenDomains.add(candidate.company_domain);
          await enrichLeadership(context, candidate);
          batchCompanies.push(candidate);
          await writeJson(INTERMEDIATE_JSON, batchCompanies);
        }
      }
    }
  } finally {
    await searchPage.close().catch(() => {});
    await context.close().catch(() => {});
    await browser.close().catch(() => {});
  }

  batchCompanies.sort((a, b) => {
    const sageOrder = { high: 0, medium: 1, low: 2 };
    const leadershipOrder = { high: 0, medium: 1, low: 2 };
    return (
      (sageOrder[a.sage_confidence] ?? 9) - (sageOrder[b.sage_confidence] ?? 9) ||
      (leadershipOrder[a.leadership_confidence] ?? 9) - (leadershipOrder[b.leadership_confidence] ?? 9)
    );
  });

  const combinedCompanies = [...masterCompanies, ...batchCompanies];

  await writeJson(BATCH_JSON, batchCompanies);
  await writeJson(ERRORS_JSON, errors);
  await writeJson(REJECTIONS_JSON, rejections);
  await saveCsv(BATCH_CSV, batchCompanies);
  await writeJson(MASTER_JSON, combinedCompanies);
  await saveCsv(MASTER_CSV, combinedCompanies);
  buildWorkbook();
  console.log(`Saved ${batchCompanies.length} new companies to ${BATCH_CSV}`);
  console.log(`Master list now has ${combinedCompanies.length} companies in ${MASTER_CSV}`);
  console.log(`Workbook updated at ${WORKBOOK_PATH}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
