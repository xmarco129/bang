import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import { chromium } from "playwright";

const ROOT = path.resolve(".");
const RAW_DIR = path.join(ROOT, "data", "raw");
const SCREENSHOT_DIR = path.join(ROOT, "data", "screenshots");
const PROFILE_DIR = path.join(ROOT, ".browser-profile");
const BROWSER_HOME_DIR = path.join(ROOT, ".browser-home");
const FEED_URL = "https://www.linkedin.com/feed/";

function getArg(name, fallback) {
  const prefix = `--${name}=`;
  const match = process.argv.find((arg) => arg.startsWith(prefix));
  if (!match) return fallback;
  return match.slice(prefix.length);
}

function timestampSlug(date = new Date()) {
  return date.toISOString().replace(/[:.]/g, "-");
}

function slugify(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function ensureDir(dir) {
  await fs.mkdir(dir, { recursive: true });
}

function parseCompactNumber(value) {
  if (!value) return 0;
  const normalized = String(value).replace(/,/g, "").trim();
  const match = normalized.match(/(\d+(?:\.\d+)?)([kKmM]?)/);
  if (!match) return 0;
  const amount = Number(match[1]);
  const suffix = match[2]?.toLowerCase();
  if (suffix === "k") return Math.round(amount * 1000);
  if (suffix === "m") return Math.round(amount * 1000000);
  return Math.round(amount);
}

function extractMetric(rawText, keywords) {
  const source = String(rawText || "").replace(/\s+/g, " ");
  let best = 0;
  for (const keyword of keywords) {
    const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const patterns = [
      new RegExp(`(\\d+(?:[\\d,.]*\\d)?\\s*[kKmM]?)\\s+${escaped}s?`, "gi"),
      new RegExp(`${escaped}s?\\s+(\\d+(?:[\\d,.]*\\d)?\\s*[kKmM]?)`, "gi")
    ];
    for (const pattern of patterns) {
      let match;
      while ((match = pattern.exec(source)) !== null) {
        best = Math.max(best, parseCompactNumber(match[1]));
      }
    }
  }
  return best;
}

function parseMetrics(rawText) {
  return {
    reactions: extractMetric(rawText, ["reaction", "like"]),
    comments: extractMetric(rawText, ["comment"]),
    reposts: extractMetric(rawText, ["repost", "share", "reshare"])
  };
}

function buildPostId(post) {
  if (post.canonicalUrl) {
    const idMatch = post.canonicalUrl.match(/activity:(\d+)/);
    if (idMatch) return `activity-${idMatch[1]}`;
  }
  const hash = crypto
    .createHash("sha1")
    .update(`${post.authorName || ""}\n${post.text || ""}\n${post.metricsText || ""}`)
    .digest("hex");
  return `hash-${hash.slice(0, 16)}`;
}

async function waitForManualLogin(page) {
  const feedPosts = page.locator("main article, main .feed-shared-update-v2");
  try {
    await feedPosts.first().waitFor({ timeout: 8000 });
    return;
  } catch {
    const rl = readline.createInterface({ input, output });
    console.log("LinkedIn login required. Sign in in the browser window, open your feed, then press Enter here.");
    await rl.question("");
    rl.close();
    await feedPosts.first().waitFor({ timeout: 15000 });
  }
}

async function extractPost(handle, ordinal) {
  const raw = await handle.evaluate((node) => {
    const clean = (value) => (value || "").replace(/\s+/g, " ").trim();
    const cleanMultiline = (value) =>
      (value || "")
        .replace(/\r/g, "")
        .split("\n")
        .map((line) => line.replace(/\s+/g, " ").trim())
        .filter(Boolean)
        .join("\n");
    const pickText = (selectors) => {
      for (const selector of selectors) {
        const element = node.querySelector(selector);
        if (element) {
          const text = clean(element.innerText || element.textContent || "");
          if (text) return text;
        }
      }
      return "";
    };
    const pickAttr = (selector, attr) => {
      const element = node.querySelector(selector);
      return clean(element?.getAttribute(attr) || "");
    };
    const canonicalLink =
      node.querySelector('a[href*="/feed/update/"]') ||
      node.querySelector('a[href*="activity:"]') ||
      node.querySelector("a.app-aware-link");
    const imageNodes = Array.from(node.querySelectorAll("img"));
    const images = imageNodes
      .map((img) => ({
        alt: clean(img.getAttribute("alt") || ""),
        src: clean(img.getAttribute("src") || "")
      }))
      .filter((image) => image.alt || (image.src && !image.src.startsWith("data:")));
    const buttonTexts = Array.from(node.querySelectorAll("button, a"))
      .map((element) => clean(element.innerText || element.textContent || ""))
      .filter(Boolean)
      .slice(0, 40);
    const textElement =
      node.querySelector(".update-components-text") ||
      node.querySelector(".feed-shared-update-v2__description-wrapper") ||
      node.querySelector('[data-test-id="main-feed-activity-card__commentary"]') ||
      node.querySelector(".feed-shared-inline-show-more-text");
    const text = cleanMultiline(textElement?.innerText || textElement?.textContent || "");
    return {
      nodeId: clean(node.getAttribute("data-id") || node.getAttribute("data-urn") || ""),
      authorName: pickText([
        ".update-components-actor__title",
        ".feed-shared-actor__name",
        ".update-components-actor__meta span"
      ]),
      authorHeadline: pickText([
        ".update-components-actor__description",
        ".feed-shared-actor__description",
        ".update-components-actor__sub-description"
      ]),
      postedAt: pickText([
        "time",
        ".update-components-actor__sub-description span[aria-hidden='true']",
        ".feed-shared-actor__sub-description"
      ]),
      canonicalUrl: clean(canonicalLink?.href || ""),
      text,
      firstLine: clean((text || "").split("\n").find(Boolean) || ""),
      metricsText: clean(
        [
          pickText([
            ".social-details-social-counts",
            ".feed-shared-social-counts",
            ".social-details-social-counts__reactions-count"
          ]),
          buttonTexts.join(" | ")
        ]
          .filter(Boolean)
          .join(" | ")
      ),
      imageAltTexts: images.map((image) => image.alt).filter(Boolean),
      imageUrls: images.map((image) => image.src).filter(Boolean),
      imageCount: images.length,
      buttonTexts,
      ordinal
    };
  });

  if (!raw.text && !raw.metricsText) return null;
  const id = buildPostId(raw);
  return { ...raw, id, metrics: parseMetrics(raw.metricsText) };
}

async function captureScreenshot(handle, postId) {
  const filename = `${slugify(postId)}.png`;
  const outputPath = path.join(SCREENSHOT_DIR, filename);
  try {
    await handle.scrollIntoViewIfNeeded();
    await sleep(300);
    await handle.screenshot({ path: outputPath });
    return path.relative(ROOT, outputPath);
  } catch {
    return null;
  }
}

async function main() {
  const maxPosts = Number(getArg("max-posts", 25));
  const scrolls = Number(getArg("scrolls", 15));
  const pauseMs = Number(getArg("pause-ms", 1800));
  const runAt = new Date();

  await ensureDir(RAW_DIR);
  await ensureDir(SCREENSHOT_DIR);
  await ensureDir(PROFILE_DIR);
  await ensureDir(BROWSER_HOME_DIR);
  await ensureDir(path.join(BROWSER_HOME_DIR, "Library", "Application Support"));
  await ensureDir(path.join(BROWSER_HOME_DIR, "Library", "Caches"));
  await ensureDir(path.join(BROWSER_HOME_DIR, "Library", "Logs"));

  const context = await chromium.launchPersistentContext(PROFILE_DIR, {
    headless: false,
    viewport: { width: 1440, height: 1200 },
    env: {
      ...process.env,
      HOME: BROWSER_HOME_DIR
    }
  });
  const page = context.pages()[0] || (await context.newPage());

  try {
    await page.goto(FEED_URL, { waitUntil: "domcontentloaded" });
    await waitForManualLogin(page);
    await page.waitForLoadState("networkidle").catch(() => {});

    const seen = new Map();

    for (let cycle = 0; cycle < scrolls && seen.size < maxPosts; cycle += 1) {
      await page.waitForTimeout(pauseMs);
      const handles = await page.locator("main article, main .feed-shared-update-v2").elementHandles();

      for (const handle of handles) {
        if (seen.size >= maxPosts) break;
        const post = await extractPost(handle, seen.size + 1);
        if (!post || seen.has(post.id)) continue;
        const screenshot = await captureScreenshot(handle, post.id);
        seen.set(post.id, {
          ...post,
          screenshot,
          collectedAt: new Date().toISOString()
        });
      }

      await page.mouse.wheel(0, 2800);
    }

    const posts = Array.from(seen.values());
    const payload = {
      collectedAt: runAt.toISOString(),
      source: FEED_URL,
      maxPosts,
      scrolls,
      postCount: posts.length,
      posts
    };
    const filename = `feed-${timestampSlug(runAt)}.json`;
    const outputPath = path.join(RAW_DIR, filename);
    await fs.writeFile(outputPath, `${JSON.stringify(payload, null, 2)}\n`, "utf8");
    console.log(`Saved ${posts.length} posts to ${outputPath}`);
  } finally {
    await context.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
