import fs from "node:fs/promises";
import path from "node:path";
import OpenAI from "openai";

const ROOT = path.resolve(".");
const RAW_DIR = path.join(ROOT, "data", "raw");
const REPORT_DIR = path.join(ROOT, "reports");

function getArg(name) {
  const prefix = `--${name}=`;
  const match = process.argv.find((arg) => arg.startsWith(prefix));
  return match ? match.slice(prefix.length) : null;
}

function timestampSlug(date = new Date()) {
  return date.toISOString().replace(/[:.]/g, "-");
}

async function ensureDir(dir) {
  await fs.mkdir(dir, { recursive: true });
}

async function latestRawFile() {
  const files = (await fs.readdir(RAW_DIR))
    .filter((file) => file.endsWith(".json"))
    .sort();
  if (!files.length) {
    throw new Error("No feed snapshots found in data/raw. Run `npm run collect` first.");
  }
  return path.join(RAW_DIR, files.at(-1));
}

function firstLine(text) {
  return String(text || "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .find(Boolean) || "";
}

function parseLines(text) {
  return String(text || "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

function compactText(text, limit = 220) {
  const normalized = String(text || "").replace(/\s+/g, " ").trim();
  if (normalized.length <= limit) return normalized;
  return `${normalized.slice(0, limit - 1)}…`;
}

function scorePost(post) {
  const reactions = post.metrics?.reactions || 0;
  const comments = post.metrics?.comments || 0;
  const reposts = post.metrics?.reposts || 0;
  return reactions + comments * 4 + reposts * 6;
}

function analyzeTextFeatures(post) {
  const text = String(post.text || "");
  const lines = parseLines(text);
  const hook = firstLine(text);
  return {
    hook,
    lineCount: lines.length,
    shortParagraphs: lines.filter((line) => line.length <= 90).length,
    hasQuestion: /\?/.test(text),
    hasNumber: /\b\d+\b/.test(text),
    hasCTA: /\b(comment|dm|message me|follow|share|save this|let me know|what do you think)\b/i.test(text),
    hasStorySignal: /\b(i|my|we|our|client|customer|founder|learned)\b/i.test(text),
    hasListSignal: /^\d+\./m.test(text) || /^[\-*]/m.test(text),
    hasContrastSignal: /\bbut\b|\binstead\b|\bhowever\b|\bnot\b/i.test(text),
    emojiCount: (text.match(/\p{Extended_Pictographic}/gu) || []).length
  };
}

function summarizePatterns(posts) {
  const totals = {
    questions: 0,
    numbers: 0,
    ctas: 0,
    stories: 0,
    lists: 0,
    contrast: 0,
    images: 0
  };

  const hooks = [];
  const visualTerms = new Map();

  for (const post of posts) {
    const features = analyzeTextFeatures(post);
    if (features.hasQuestion) totals.questions += 1;
    if (features.hasNumber) totals.numbers += 1;
    if (features.hasCTA) totals.ctas += 1;
    if (features.hasStorySignal) totals.stories += 1;
    if (features.hasListSignal) totals.lists += 1;
    if (features.hasContrastSignal) totals.contrast += 1;
    if ((post.imageCount || 0) > 0) totals.images += 1;

    if (features.hook) hooks.push(features.hook);
    for (const alt of post.imageAltTexts || []) {
      for (const token of alt.toLowerCase().split(/[^a-z0-9]+/)) {
        if (!token || token.length < 4) continue;
        visualTerms.set(token, (visualTerms.get(token) || 0) + 1);
      }
    }
  }

  const topVisualTerms = Array.from(visualTerms.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([term, count]) => ({ term, count }));

  return {
    shareOfQuestions: totals.questions / Math.max(posts.length, 1),
    shareOfNumbers: totals.numbers / Math.max(posts.length, 1),
    shareOfCTAs: totals.ctas / Math.max(posts.length, 1),
    shareOfStories: totals.stories / Math.max(posts.length, 1),
    shareOfLists: totals.lists / Math.max(posts.length, 1),
    shareOfContrast: totals.contrast / Math.max(posts.length, 1),
    shareWithImages: totals.images / Math.max(posts.length, 1),
    sampleHooks: hooks.slice(0, 6),
    topVisualTerms
  };
}

function formatPct(value) {
  return `${Math.round(value * 100)}%`;
}

async function maybeGenerateVisionInsights(topPosts) {
  if (!process.env.OPENAI_API_KEY) return null;
  const model = process.env.OPENAI_MODEL || "gpt-4.1-mini";
  const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

  const content = [
    {
      type: "input_text",
      text: [
        "You are analyzing high-performing LinkedIn posts from one user's feed.",
        "Identify repeated messaging and visual patterns that likely contribute to engagement.",
        "Focus on hooks, credibility devices, formatting, CTA style, and what the images/screenshots are doing.",
        "Return concise markdown with sections: Messaging, Visuals, Risks To Avoid, Post Blueprint."
      ].join("\n")
    }
  ];

  for (const post of topPosts.slice(0, 4)) {
    content.push({
      type: "input_text",
      text: [
        `Author: ${post.authorName || "Unknown"}`,
        `Score: ${post.engagementScore}`,
        `Hook: ${firstLine(post.text) || "n/a"}`,
        `Text: ${compactText(post.text, 700)}`,
        `Metrics: ${JSON.stringify(post.metrics || {})}`
      ].join("\n")
    });

    if (post.screenshot) {
      const absPath = path.resolve(ROOT, post.screenshot);
      try {
        const bytes = await fs.readFile(absPath);
        content.push({
          type: "input_image",
          image_url: `data:image/png;base64,${bytes.toString("base64")}`
        });
      } catch {
        // Ignore missing screenshots and continue with text-only context.
      }
    }
  }

  const response = await client.responses.create({
    model,
    input: [{ role: "user", content }]
  });

  return response.output_text?.trim() || null;
}

function buildMarkdown(report, aiInsights) {
  const lines = [];
  lines.push("# LinkedIn Feed Playbook");
  lines.push("");
  lines.push(`Analyzed ${report.totalPosts} posts collected on ${report.collectedAt}.`);
  lines.push("");
  lines.push("## Top Signals");
  lines.push("");
  lines.push(`- Questions in top posts: ${formatPct(report.topPatterns.shareOfQuestions)}`);
  lines.push(`- Numbers in top posts: ${formatPct(report.topPatterns.shareOfNumbers)}`);
  lines.push(`- CTAs in top posts: ${formatPct(report.topPatterns.shareOfCTAs)}`);
  lines.push(`- Story framing in top posts: ${formatPct(report.topPatterns.shareOfStories)}`);
  lines.push(`- List formatting in top posts: ${formatPct(report.topPatterns.shareOfLists)}`);
  lines.push(`- Images/screenshots in top posts: ${formatPct(report.topPatterns.shareWithImages)}`);
  lines.push("");
  lines.push("## What Seems To Work");
  lines.push("");
  lines.push("- Lead with a sharp first line that creates tension, novelty, or a specific promise.");
  lines.push("- Use short stacked paragraphs so the post scans quickly on mobile.");
  lines.push("- Tie opinion to proof: screenshots, numbers, customer stories, or direct observations.");
  lines.push("- End with a lightweight CTA rather than a hard sell.");
  lines.push("");
  lines.push("## Sample Hooks");
  lines.push("");
  for (const hook of report.topPatterns.sampleHooks) {
    lines.push(`- ${hook}`);
  }
  lines.push("");
  lines.push("## Common Visual Terms");
  lines.push("");
  for (const item of report.topPatterns.topVisualTerms) {
    lines.push(`- ${item.term}: ${item.count}`);
  }
  lines.push("");
  lines.push("## Highest Scoring Posts");
  lines.push("");
  for (const post of report.topPosts) {
    lines.push(`- ${post.authorName || "Unknown"} | score ${post.engagementScore} | ${compactText(firstLine(post.text), 140)}`);
  }
  if (aiInsights) {
    lines.push("");
    lines.push("## Vision Notes");
    lines.push("");
    lines.push(aiInsights);
  }
  lines.push("");
  lines.push("## Drafting Template");
  lines.push("");
  lines.push("1. Start with a claim, surprise, or hard-earned observation.");
  lines.push("2. Follow with 2 to 4 short lines that explain why it matters.");
  lines.push("3. Add proof: a number, screenshot, mini case study, or before/after.");
  lines.push("4. Close with one question or invitation to respond.");
  lines.push("");
  lines.push("## Guardrails");
  lines.push("");
  lines.push("- Do not copy the top posts directly; borrow structure and proof patterns instead.");
  lines.push("- Optimize for your audience and offers, not generic vanity metrics.");
  return `${lines.join("\n")}\n`;
}

async function main() {
  await ensureDir(REPORT_DIR);
  const inputFile = getArg("input") || (await latestRawFile());
  const raw = JSON.parse(await fs.readFile(inputFile, "utf8"));
  const scoredPosts = (raw.posts || [])
    .map((post) => {
      const features = analyzeTextFeatures(post);
      return {
        ...post,
        textFeatures: features,
        engagementScore: scorePost(post)
      };
    })
    .sort((a, b) => b.engagementScore - a.engagementScore);

  const topPosts = scoredPosts.slice(0, Math.min(scoredPosts.length, 10));
  const report = {
    collectedAt: raw.collectedAt,
    sourceFile: path.relative(ROOT, inputFile),
    totalPosts: scoredPosts.length,
    topPosts: topPosts.map((post) => ({
      id: post.id,
      authorName: post.authorName,
      engagementScore: post.engagementScore,
      text: post.text,
      metrics: post.metrics,
      imageCount: post.imageCount,
      screenshot: post.screenshot
    })),
    topPatterns: summarizePatterns(topPosts)
  };

  const aiInsights = await maybeGenerateVisionInsights(topPosts).catch((error) => {
    return `Vision analysis failed: ${error.message}`;
  });

  const markdown = buildMarkdown(report, aiInsights);
  const slug = timestampSlug(new Date());
  const reportJson = path.join(REPORT_DIR, `report-${slug}.json`);
  const reportMd = path.join(REPORT_DIR, `report-${slug}.md`);
  await fs.writeFile(reportJson, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  await fs.writeFile(reportMd, markdown, "utf8");
  await fs.writeFile(path.join(REPORT_DIR, "latest.json"), `${JSON.stringify(report, null, 2)}\n`, "utf8");
  await fs.writeFile(path.join(REPORT_DIR, "latest.md"), markdown, "utf8");
  console.log(`Wrote ${reportMd}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
