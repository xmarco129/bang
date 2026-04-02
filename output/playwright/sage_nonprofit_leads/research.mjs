import fs from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright";

const OUTPUT_DIR = path.resolve("data");
const SEARCH_ENGINE = "https://www.bing.com/search?q=";
const DEFAULT_MAX_RESULTS_PER_QUERY = 10;
const DEFAULT_MAX_ORGS = 30;
const REQUEST_DELAY_MS = 1800;
const NAVIGATION_TIMEOUT_MS = 30000;

const SEARCH_QUERIES = [
  'site:org "Sage Intacct"',
  'site:org "Sage Intacct" nonprofit',
  'site:org "implemented Sage Intacct"',
  'site:org "uses Sage Intacct"',
  'site:org "experience with Sage Intacct"',
  'site:org "controller" "Sage Intacct"',
  'site:org "CFO" "Sage Intacct"',
  'site:org "finance manager" "Sage Intacct"',
  'site:org "accounts payable" "Sage Intacct"',
  'site:org "ERP" "Sage Intacct"',
  'site:org filetype:pdf "Sage Intacct"',
  'site:org filetype:pdf "Sage" "financial system"',
  '"Sage Intacct" nonprofit case study',
  '"Sage Intacct partner" nonprofit',
  '"Sage Intacct" "customer story" nonprofit',
  '"Sage partner" nonprofit client',
  'site:jobs.chronicle.com "Sage Intacct"',
  'site:idealist.org "Sage Intacct"',
  'site:org "careers" "Sage Intacct"',
  'site:org "job" "Sage Intacct"'
];

const FINANCE_TITLES = [
  "Chief Financial Officer",
  "CFO",
  "VP Finance",
  "Vice President of Finance",
  "Finance Director",
  "Director of Finance",
  "Finance Manager",
  "Treasurer",
  "Chief Administrative Officer"
];

const OPERATIONS_TITLES = [
  "Chief Operating Officer",
  "COO",
  "VP Operations",
  "Vice President of Operations",
  "Operations Director",
  "Director of Operations",
  "Chief Administrative Officer",
  "Chief of Staff"
];

const NONPROFIT_KEYWORDS = [
  "501(c)(3)",
  "tax-exempt",
  "nonprofit",
  "not-for-profit",
  "foundation",
  "charity",
  "association",
  "museum"
];

const SAGE_PRODUCTS = [
  "Sage Intacct",
  "Sage",
  "Sage 100",
  "Sage 300",
  "Sage 50",
  "Sage ERP"
];

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function toRootDomain(hostname) {
  const clean = hostname.replace(/^www\./, "").toLowerCase();
  const parts = clean.split(".");
  if (parts.length <= 2) return clean;
  return parts.slice(-2).join(".");
}

function cleanText(value) {
  return (value || "").replace(/\s+/g, " ").trim();
}

function csvEscape(value) {
  const text = value == null ? "" : String(value);
  return `"${text.replace(/"/g, '""')}"`;
}

function snippetAround(text, needleRegex) {
  const match = text.match(needleRegex);
  if (!match || match.index == null) return "";
  const start = Math.max(0, match.index - 120);
  const end = Math.min(text.length, match.index + match[0].length + 160);
  return cleanText(text.slice(start, end));
}

function detectEvidenceType(url, text) {
  const lowerUrl = url.toLowerCase();
  const lowerText = text.toLowerCase();
  if (lowerUrl.endsWith(".pdf")) return "procurement_doc";
  if (lowerUrl.includes("/jobs") || lowerUrl.includes("/careers") || lowerText.includes("job description")) {
    return "job_posting";
  }
  if (lowerText.includes("case study") || lowerUrl.includes("case-study") || lowerUrl.includes("customer-story")) {
    return "case_study";
  }
  if (lowerText.includes("partner")) return "partner_page";
  if (lowerText.includes("request for proposal") || lowerText.includes("rfp")) return "rfp";
  if (lowerText.includes("board packet")) return "board_packet";
  if (lowerText.includes("annual report")) return "annual_report";
  return "careers_page";
}

function detectSageProduct(text) {
  const lower = text.toLowerCase();
  for (const product of SAGE_PRODUCTS) {
    if (lower.includes(product.toLowerCase())) return product;
  }
  return "Sage";
}

function detectSageConfidence(text, url) {
  const lower = text.toLowerCase();
  if (
    /\b(implemented|migrated to|selected|uses|using|powered by)\b/.test(lower) &&
    /\bsage\b/.test(lower)
  ) {
    return "high";
  }
  if ((url.includes("/careers") || url.includes("/jobs") || /\brequire(s|d)? experience\b/.test(lower)) && /\bsage\b/.test(lower)) {
    return "medium";
  }
  if (/\bsage\b/.test(lower)) return "low";
  return "";
}

function detectNonprofit(text) {
  const lower = text.toLowerCase();
  return NONPROFIT_KEYWORDS.find((keyword) => lower.includes(keyword.toLowerCase())) || "";
}

function normalizeWebsite(url) {
  const parsed = new URL(url);
  return `${parsed.protocol}//${toRootDomain(parsed.hostname)}`;
}

async function ensureDir(dir) {
  await fs.mkdir(dir, { recursive: true });
}

async function loadJson(file, fallback) {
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
  const headers = [
    "org_name",
    "org_domain",
    "org_website",
    "nonprofit_status_confirmed",
    "nonprofit_confirmation_url",
    "sage_product_mentioned",
    "sage_evidence_type",
    "sage_evidence_url",
    "sage_evidence_snippet",
    "sage_confidence",
    "cfo_name",
    "cfo_exact_title",
    "cfo_source_url",
    "cfo_source_type",
    "coo_name",
    "coo_exact_title",
    "coo_source_url",
    "coo_source_type",
    "leadership_confidence",
    "notes"
  ];
  const lines = [headers.map(csvEscape).join(",")];
  for (const row of rows) {
    lines.push(headers.map((header) => csvEscape(row[header] ?? "")).join(","));
  }
  await fs.writeFile(file, `${lines.join("\n")}\n`, "utf8");
}

async function openPage(context, url) {
  const page = await context.newPage();
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: NAVIGATION_TIMEOUT_MS });
  await page.waitForTimeout(1200);
  return page;
}

async function searchResults(page, query, maxResults) {
  const url = `${SEARCH_ENGINE}${encodeURIComponent(query)}`;
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: NAVIGATION_TIMEOUT_MS });
  await page.waitForTimeout(1500);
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

async function extractVisibleText(page) {
  return cleanText(await page.evaluate(() => document.body?.innerText || ""));
}

async function extractTitle(page) {
  return cleanText(await page.title());
}

async function maybeFindHomepage(page, url) {
  try {
    const parsed = new URL(url);
    return `${parsed.protocol}//${toRootDomain(parsed.hostname)}`;
  } catch {
    return "";
  }
}

async function candidateFromResult(context, result) {
  let page;
  try {
    page = await openPage(context, result.url);
    const text = await extractVisibleText(page);
    const title = await extractTitle(page);
    const combined = `${title} ${text}`;
    if (!/\bsage\b/i.test(combined)) return null;
    const homepage = await maybeFindHomepage(page, page.url());
    const domain = homepage ? new URL(homepage).hostname : "";
    const evidenceSnippet = snippetAround(combined, /\bSage(?:\s+Intacct|\s+100|\s+300|\s+ERP)?\b/i) || result.snippet;
    const sageConfidence = detectSageConfidence(combined, page.url());
    if (!sageConfidence) return null;
    return {
      org_name: cleanText(title.split("|")[0].split("-")[0]),
      org_domain: domain.replace(/^www\./, ""),
      org_website: homepage,
      nonprofit_status_confirmed: "no",
      nonprofit_confirmation_url: "",
      sage_product_mentioned: detectSageProduct(combined),
      sage_evidence_type: detectEvidenceType(page.url(), combined),
      sage_evidence_url: page.url(),
      sage_evidence_snippet: evidenceSnippet,
      sage_confidence: sageConfidence,
      cfo_name: "",
      cfo_exact_title: "",
      cfo_source_url: "",
      cfo_source_type: "",
      coo_name: "",
      coo_exact_title: "",
      coo_source_url: "",
      coo_source_type: "",
      leadership_confidence: "",
      notes: ""
    };
  } catch (error) {
    return {
      error: `${result.url}: ${error.message}`
    };
  } finally {
    await page?.close().catch(() => {});
    await sleep(REQUEST_DELAY_MS);
  }
}

async function confirmNonprofit(context, candidate) {
  const paths = ["", "/about", "/about-us", "/mission", "/who-we-are"];
  for (const suffix of paths) {
    const page = await context.newPage();
    try {
      await page.goto(`${candidate.org_website}${suffix}`, { waitUntil: "domcontentloaded", timeout: 20000 });
      await page.waitForTimeout(1000);
      const text = await extractVisibleText(page);
      const keyword = detectNonprofit(text);
      if (keyword) {
        candidate.nonprofit_status_confirmed = "yes";
        candidate.nonprofit_confirmation_url = page.url();
        return candidate;
      }
    } catch {
      // ignore
    } finally {
      await page.close().catch(() => {});
      await sleep(500);
    }
  }
  return candidate;
}

async function findLeaderViaSite(context, candidate, searchTerms, kind) {
  const searchPage = await context.newPage();
  try {
    const query = `site:${candidate.org_domain} ${searchTerms.join(" OR ")}`;
    const results = await searchResults(searchPage, query, 5);
    for (const result of results) {
      const page = await openPage(context, result.url);
      try {
        const text = await extractVisibleText(page);
        const lines = text.split(/\n+/).map(cleanText).filter(Boolean);
        for (const title of searchTerms) {
          const titleRegex = new RegExp(title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
          const index = lines.findIndex((line) => titleRegex.test(line));
          if (index === -1) continue;
          const windowLines = lines.slice(Math.max(0, index - 2), index + 3);
          const nameLine = windowLines.find((line) => /\b[A-Z][a-z]+(?:\s+[A-Z][a-z.'-]+){1,3}\b/.test(line) && !titleRegex.test(line));
          const titleLine = windowLines.find((line) => titleRegex.test(line));
          if (nameLine && titleLine) {
            return {
              name: nameLine.match(/\b[A-Z][a-z]+(?:\s+[A-Z][a-z.'-]+){1,3}\b/)?.[0] || "",
              title: titleLine,
              url: page.url(),
              sourceType: "org_site",
              confidence: "high"
            };
          }
        }
      } finally {
        await page.close().catch(() => {});
      }
    }
  } finally {
    await searchPage.close().catch(() => {});
    await sleep(REQUEST_DELAY_MS);
  }
  return null;
}

function buildNotes(candidate) {
  const notes = [];
  if (!candidate.cfo_name) notes.push("No public finance leader found");
  if (!candidate.coo_name) notes.push("No public operations leader found");
  return notes.join("; ");
}

async function main() {
  const maxResultsPerQuery = Number(process.argv.find((arg) => arg.startsWith("--per-query="))?.split("=")[1] || DEFAULT_MAX_RESULTS_PER_QUERY);
  const maxOrgs = Number(process.argv.find((arg) => arg.startsWith("--max-orgs="))?.split("=")[1] || DEFAULT_MAX_ORGS);
  const headless = !process.argv.includes("--headed");

  await ensureDir(OUTPUT_DIR);

  const browser = await chromium.launch({ headless });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36"
  });

  const searchPage = await context.newPage();
  const candidates = [];
  const errors = [];
  const seenEvidenceUrls = new Set();

  try {
    for (const query of SEARCH_QUERIES) {
      if (candidates.length >= maxOrgs) break;
      const results = await searchResults(searchPage, query, maxResultsPerQuery);
      for (const result of results) {
        if (candidates.length >= maxOrgs) break;
        if (!result.url || seenEvidenceUrls.has(result.url)) continue;
        seenEvidenceUrls.add(result.url);
        const candidate = await candidateFromResult(context, result);
        if (!candidate) continue;
        if (candidate.error) {
          errors.push(candidate.error);
          continue;
        }
        if (!candidate.org_domain || !candidate.org_website) continue;
        if (candidates.some((row) => row.org_domain === candidate.org_domain)) continue;
        if (!["high", "medium"].includes(candidate.sage_confidence)) continue;
        await confirmNonprofit(context, candidate);
        if (candidate.nonprofit_status_confirmed !== "yes") continue;
        const financeLeader = await findLeaderViaSite(context, candidate, FINANCE_TITLES, "finance");
        const opsLeader = await findLeaderViaSite(context, candidate, OPERATIONS_TITLES, "operations");
        if (financeLeader) {
          candidate.cfo_name = financeLeader.name;
          candidate.cfo_exact_title = financeLeader.title;
          candidate.cfo_source_url = financeLeader.url;
          candidate.cfo_source_type = financeLeader.sourceType;
        }
        if (opsLeader) {
          candidate.coo_name = opsLeader.name;
          candidate.coo_exact_title = opsLeader.title;
          candidate.coo_source_url = opsLeader.url;
          candidate.coo_source_type = opsLeader.sourceType;
        }
        candidate.leadership_confidence =
          candidate.cfo_name || candidate.coo_name ? "high" : "low";
        candidate.notes = buildNotes(candidate);
        candidates.push(candidate);
        await writeJson(path.join(OUTPUT_DIR, "intermediate.json"), candidates);
      }
    }
  } finally {
    await searchPage.close().catch(() => {});
    await context.close().catch(() => {});
    await browser.close().catch(() => {});
  }

  candidates.sort((a, b) => {
    const sageOrder = { high: 0, medium: 1, low: 2 };
    return (sageOrder[a.sage_confidence] ?? 9) - (sageOrder[b.sage_confidence] ?? 9);
  });

  await writeJson(path.join(OUTPUT_DIR, "final.json"), candidates);
  await writeJson(path.join(OUTPUT_DIR, "errors.json"), errors);
  await saveCsv(path.join(OUTPUT_DIR, "final.csv"), candidates);
  console.log(`Saved ${candidates.length} organizations to ${path.join(OUTPUT_DIR, "final.csv")}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
