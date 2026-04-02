const state = {
  reviews: [],
  filteredLeads: [],
  selectedLeadId: null,
  importSummary: null,
  backendReady: false,
};

const sampleCsv = `User Name,Disposition / Sentiment,Call Duration,Prospect Name,Link,Prospect Title,Dialer,Prospect Number,Phone Type,Rep Number,Recording,Transcript,Sequence Name,Sequence Step,Source,Company Name,Call Time,# Parallel Calls,Call Notes,Disposition Name,Sentiment Name,Purpose Name,Call Label,Call Label Predicted By,Call Label Confidence,Call Id,User Email,Hung Up By,Automatically Connected,Row Source,Rank Number,Hour Of Day C,Dow Text
Xavier Marco,Follow-up,215.0,Dawnetta Taylor,https://app.hubspot.com/contacts/example,Controller,nooks,+15551234567,mobile,+19094068850,https://recording.nooks.in/example.wav,https://app.nooks.in/transcript/example,All Conferences (XM) March 2026,One-Off Tasks,hubspot,"Black Oak Partners, LLC",2026-03-23T15:03:07.434-07:00[America/Los_Angeles],1,"[NOOKS] - -----------Nooks AI summary -----------
- Xavier introduced Truwind and explained that the company helps finance and accounting teams automate processes outside of their ERP systems.
- Dawnetta confirmed they are using Sage Intacct and mentioned they are completely paperless.
- Xavier proposed scheduling a follow-up call to demonstrate how Truwind could help, but Dawnetta declined due to being focused on tax season.
- Dawnetta suggested that Xavier call back in May or June when they would be more available to discuss potential interest.",Follow-up,,,human,,,call-1,xavier@trytruewind.com,prospect,false,0,1,22,Monday
Xavier Marco,Meeting booked,258.0,Dillon Simpson,https://app.hubspot.com/contacts/example-2,Owner,nooks,+15557654321,work,+19094068850,https://recording.nooks.in/example-2.wav,https://app.nooks.in/transcript/example-2,All Conferences (XM) March 2026,One-Off Tasks,hubspot,Little Morris,2026-03-22T13:40:00.000-07:00[America/Los_Angeles],1,"[NOOKS] - -----------Nooks AI summary -----------
- Xavier introduced Truwind as an AI solution that helps with manual cleanup outside of ERPs.
- Dillon expressed that they are open to AI solutions but are not early adopters.
- Xavier proposed a follow-up call to demonstrate Truwind's offerings, which Dillon agreed to tentatively schedule for May 12th at 3:00 PM Mountain Time.
- Dillon confirmed their email for sending calendar invites.",Meeting booked,,,human,,,call-2,xavier@trytruewind.com,prospect,false,0,1,15,Friday`;

const schemaCandidates = {
  notes: ["call notes", "notes", "summary", "call summary", "conversation"],
  transcriptLink: ["transcript"],
  recordingUrl: ["recording"],
  hubspotLink: ["link"],
  disposition: ["disposition / sentiment", "disposition name", "outcome", "status", "result"],
  sentiment: ["sentiment name", "sentiment"],
  purpose: ["purpose name", "purpose"],
  callLabel: ["call label"],
  leadName: ["prospect name", "lead name", "contact name", "prospect", "name"],
  leadTitle: ["prospect title", "title", "job title"],
  company: ["company name", "company", "account", "organization"],
  repName: ["user name", "rep name", "rep", "owner", "caller", "ae", "sdr"],
  repEmail: ["user email", "owner email", "rep email", "email"],
  callTime: ["call time", "call date", "date", "created at", "timestamp"],
  duration: ["call duration", "duration seconds", "duration"],
  sequenceName: ["sequence name"],
  sequenceStep: ["sequence step"],
  dialer: ["dialer"],
  prospectPhone: ["prospect number", "phone", "mobile", "contact phone"],
  repPhone: ["rep number"],
  callId: ["call id", "id"],
  hungUpBy: ["hung up by"],
  autoConnected: ["automatically connected"],
};

const positiveSignals = [
  "interested",
  "open to",
  "evaluate",
  "evaluation",
  "pricing",
  "proposal",
  "demo",
  "send over",
  "send me",
  "case study",
  "reconnect",
  "follow up",
  "call back",
  "more available",
  "breathing room",
  "agreed",
  "tentatively schedule",
  "schedule",
  "booked",
  "pilot",
];

const cautionSignals = [
  "busy",
  "tax season",
  "not right now",
  "later",
  "next quarter",
  "next year",
  "review internally",
  "need approval",
  "current systems",
  "adequately covered",
  "not early adopters",
  "old school",
];

const negativeSignals = [
  "not interested",
  "wrong contact",
  "wrong partner",
  "bad fit",
  "do not call",
  "do not contact",
  "unemployed",
  "no longer works",
  "no longer at company",
  "not a viable customer",
  "hang up",
];

const discoverySignals = [
  "spreadsheets",
  "paperless",
  "manual",
  "automation",
  "workflow",
  "process",
  "erp",
  "sage",
  "intacct",
  "quickbooks",
  "ultratax",
  "cch",
  "reconciliation",
  "bookkeeping",
  "team evaluating",
  "decision",
  "stakeholder",
  "partner",
];

const referralSignals = [
  "best contact",
  "suggested contacting",
  "suggested that xavier call",
  "call tammy",
  "contacting",
  "referred xavier",
  "referred to",
  "appropriate contact",
  "send an email",
  "provided their email",
  "confirmed their email",
  "voicemail",
  "transfer",
];

const nextStepPatterns = [
  { label: "today", regex: /\b(today|asap|immediately)\b/i, days: 0 },
  { label: "tomorrow", regex: /\b(tomorrow)\b/i, days: 1 },
  { label: "this week", regex: /\b(this week|later this week)\b/i, days: 3 },
  {
    label: "next week",
    regex: /\b(next week|next monday|next tuesday|next wednesday|next thursday|next friday)\b/i,
    days: 7,
  },
  { label: "two weeks", regex: /\b(two weeks|2 weeks|couple of weeks)\b/i, days: 14 },
  { label: "next month", regex: /\b(next month)\b/i, days: 30 },
  { label: "next quarter", regex: /\b(next quarter|quarter)\b/i, days: 60 },
  { label: "six months", regex: /\b(six months|6 months)\b/i, days: 180 },
  { label: "next year", regex: /\b(next year|year)\b/i, days: 365 },
];

const objectionRules = [
  { label: "Not interested", pattern: /\bnot interested\b/i },
  { label: "Wrong contact", pattern: /\bwrong contact|wrong partner|not the right person|mistakenly identified\b/i },
  { label: "No longer at company", pattern: /\bno longer at company|no longer works\b/i },
  { label: "Timing / busy season", pattern: /\bbusy|tax season|later|next quarter|next year|more available\b/i },
  { label: "Current systems are fine", pattern: /\badequately covered|current systems|paperless|already using|focus on tax compliance\b/i },
  { label: "Old-school process", pattern: /\bold school\b/i },
  { label: "Do not call", pattern: /\bdo not call|do not contact\b/i },
  { label: "No clear buyer", pattern: /\bunemployed|not a viable customer|not affiliated\b/i },
];

const monthNames = [
  "january",
  "february",
  "march",
  "april",
  "may",
  "june",
  "july",
  "august",
  "september",
  "october",
  "november",
  "december",
];

const csvInput = document.querySelector("#csvInput");
const analyzeBtn = document.querySelector("#analyzeBtn");
const clearBtn = document.querySelector("#clearBtn");
const loadSampleBtn = document.querySelector("#loadSampleBtn");
const resetMemoryBtn = document.querySelector("#resetMemoryBtn");
const fileInput = document.querySelector("#fileInput");
const summaryCards = document.querySelector("#summaryCards");
const detailView = document.querySelector("#detailView");
const searchInput = document.querySelector("#searchInput");
const resultsMeta = document.querySelector("#resultsMeta");
const leadList = document.querySelector("#leadList");

function normalizeKey(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[_/-]+/g, " ")
    .replace(/\s+/g, " ");
}

function findColumn(columns, candidates) {
  const normalized = columns.map((column) => ({
    original: column,
    normalized: normalizeKey(column),
  }));

  for (const candidate of candidates) {
    const exact = normalized.find((column) => column.normalized === candidate);
    if (exact) {
      return exact.original;
    }
  }

  for (const candidate of candidates) {
    const partial = normalized.find((column) => column.normalized.includes(candidate));
    if (partial) {
      return partial.original;
    }
  }

  return null;
}

function parseCsv(text) {
  const rows = [];
  let row = [];
  let value = "";
  let index = 0;
  let inQuotes = false;

  while (index < text.length) {
    const char = text[index];
    const next = text[index + 1];

    if (char === '"') {
      if (inQuotes && next === '"') {
        value += '"';
        index += 2;
        continue;
      }
      inQuotes = !inQuotes;
      index += 1;
      continue;
    }

    if (char === "," && !inQuotes) {
      row.push(value);
      value = "";
      index += 1;
      continue;
    }

    if ((char === "\n" || char === "\r") && !inQuotes) {
      if (char === "\r" && next === "\n") {
        index += 1;
      }
      row.push(value);
      rows.push(row);
      row = [];
      value = "";
      index += 1;
      continue;
    }

    value += char;
    index += 1;
  }

  if (value.length > 0 || row.length > 0) {
    row.push(value);
    rows.push(row);
  }

  if (rows.length < 2) {
    throw new Error("CSV needs at least a header row and one data row.");
  }

  const headers = rows[0].map((header) => header.trim());
  return rows
    .slice(1)
    .filter((dataRow) => dataRow.some((cell) => String(cell).trim() !== ""))
    .map((dataRow) => {
      const record = {};
      headers.forEach((header, headerIndex) => {
        record[header] = String(dataRow[headerIndex] || "").trim();
      });
      return record;
    });
}

function countMatches(text, terms) {
  return terms.reduce((total, term) => total + (text.includes(term) ? 1 : 0), 0);
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function safeValue(record, key) {
  return key ? String(record[key] || "").trim() : "";
}

function looksLikeUrl(value) {
  return /^https?:\/\//i.test(String(value || "").trim());
}

function cleanCallNotes(value) {
  return String(value || "")
    .replace(/\[NOOKS\]\s*-\s*/gi, "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !/nooks ai summary/i.test(line) && !/^-+$/.test(line))
    .join("\n")
    .trim();
}

function parseCallTime(value) {
  const raw = String(value || "").trim();
  if (!raw) {
    return null;
  }
  const normalized = raw.replace(/\[[^\]]+\]$/, "");
  const parsed = new Date(normalized);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function formatCallTime(value) {
  const parsed = parseCallTime(value);
  if (!parsed) {
    return value || "Unknown date";
  }
  return parsed.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function monthWindowFromText(text) {
  const matches = [...text.matchAll(/\b(january|february|march|april|may|june|july|august|september|october|november|december)\b/gi)];
  if (!matches.length) {
    return null;
  }

  const now = new Date();
  let best = null;
  matches.forEach((match) => {
    const monthName = match[1].toLowerCase();
    const monthIndex = monthNames.indexOf(monthName);
    if (monthIndex === -1) {
      return;
    }
    let year = now.getFullYear();
    let target = new Date(year, monthIndex, 15);
    if (target.getTime() < now.getTime()) {
      year += 1;
      target = new Date(year, monthIndex, 15);
    }
    const days = Math.max(0, Math.round((target.getTime() - now.getTime()) / 86400000));
    if (!best || days < best.days) {
      best = {
        label: monthName[0].toUpperCase() + monthName.slice(1),
        days,
      };
    }
  });
  return best;
}

function detectFollowUp(text, disposition) {
  const normalizedDisposition = normalizeKey(disposition);

  if (normalizedDisposition.includes("meeting booked")) {
    return { label: "meeting booked", days: 0, kind: "booked" };
  }
  if (normalizedDisposition.includes("do not call")) {
    return { label: "stop outreach", days: 999, kind: "stop" };
  }
  if (normalizedDisposition.includes("wrong contact") || normalizedDisposition.includes("no longer at company")) {
    if (/best contact|referred|suggested contacting|send an email|appropriate contact|transfer|voicemail|call tammy/i.test(text)) {
      return { label: "replace contact now", days: 2, kind: "redirect" };
    }
    return { label: "research new contact", days: 5, kind: "redirect" };
  }
  if (normalizedDisposition.includes("busy")) {
    return { label: "retry next week", days: 7, kind: "defer" };
  }
  if (normalizedDisposition.includes("not interested")) {
    const monthWindow = monthWindowFromText(text);
    if (monthWindow) {
      return { label: `${monthWindow.label} follow-up`, days: monthWindow.days, kind: "defer" };
    }
    if (/tax season/i.test(text)) {
      return { label: "after tax season", days: 45, kind: "defer" };
    }
    return { label: "long-term nurture", days: 120, kind: "defer" };
  }

  const monthWindow = monthWindowFromText(text);
  if (monthWindow) {
    return { label: `${monthWindow.label} follow-up`, days: monthWindow.days, kind: "time" };
  }

  for (const pattern of nextStepPatterns) {
    if (pattern.regex.test(text)) {
      return { label: pattern.label, days: pattern.days, kind: "time" };
    }
  }

  if (/send (an )?email|send information|send details|calendar invite/i.test(text)) {
    return { label: "send follow-up email", days: 1, kind: "action" };
  }

  if (normalizedDisposition.includes("follow")) {
    return { label: "follow up soon", days: 14, kind: "time" };
  }

  if (normalizedDisposition.includes("connected")) {
    return { label: "review next step", days: 7, kind: "time" };
  }

  return { label: "review manually", days: 10, kind: "manual" };
}

function leadStrengthLabel(score, hardStop) {
  if (hardStop) {
    return "Disqualified";
  }
  if (score >= 78) {
    return "Hot";
  }
  if (score >= 52) {
    return "Warm";
  }
  return "Cold";
}

function qualityLabel(score) {
  if (score >= 72) {
    return "Strong";
  }
  if (score >= 48) {
    return "Mixed";
  }
  return "Weak";
}

function followUpLabel(followUp) {
  if (followUp.kind === "stop") {
    return "No follow up";
  }
  if (followUp.kind === "booked") {
    return "Booked";
  }
  if (followUp.days <= 2) {
    return "Follow up now";
  }
  if (followUp.days <= 14) {
    return "Follow up soon";
  }
  return "Follow up later";
}

function hashString(value) {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash << 5) - hash + value.charCodeAt(index);
    hash |= 0;
  }
  return Math.abs(hash).toString(36);
}

function stableFingerprint(record) {
  const entries = Object.keys(record)
    .sort()
    .map((key) => `${key}:${record[key]}`);
  return hashString(entries.join("|"));
}

function deriveSchema(columns) {
  const schema = {};
  Object.entries(schemaCandidates).forEach(([name, candidates]) => {
    schema[name] = findColumn(columns, candidates);
  });
  return schema;
}

function detectObjections(normalizedText, normalizedDisposition) {
  const objections = [];
  objectionRules.forEach((rule) => {
    if (rule.pattern.test(normalizedText) || rule.pattern.test(normalizedDisposition)) {
      objections.push(rule.label);
    }
  });
  return objections;
}

function isGoodConversation(review) {
  return review.callQuality === "Strong" || review.disposition === "Meeting booked" || review.disposition === "Follow-up";
}

function isBadConversation(review) {
  return review.callQuality === "Weak" || review.followUp.kind === "stop" || /wrong contact|no longer at company|not interested/i.test(review.disposition);
}

function analyzeRecord(record, rowIndex, schema) {
  const callNotes = cleanCallNotes(safeValue(record, schema.notes));
  const transcriptField = safeValue(record, schema.transcriptLink);
  const transcriptText = looksLikeUrl(transcriptField) ? "" : transcriptField;
  const analysisText = [callNotes, transcriptText].filter(Boolean).join("\n\n").trim();
  const disposition = safeValue(record, schema.disposition) || safeValue(record, schema.callLabel);
  const sentiment = safeValue(record, schema.sentiment);
  const purpose = safeValue(record, schema.purpose);
  const callLabel = safeValue(record, schema.callLabel);
  const normalizedText = `${disposition} ${sentiment} ${purpose} ${callLabel} ${analysisText}`.toLowerCase();
  const normalizedDisposition = normalizeKey(disposition);
  const durationSeconds = Math.round(Number.parseFloat(safeValue(record, schema.duration)) || 0);
  const positiveCount = countMatches(normalizedText, positiveSignals);
  const cautionCount = countMatches(normalizedText, cautionSignals);
  const negativeCount = countMatches(normalizedText, negativeSignals);
  const discoveryCount = countMatches(normalizedText, discoverySignals);
  const referralCount = countMatches(normalizedText, referralSignals);

  let leadScore = 38;
  let callScore = 34;

  if (normalizedDisposition.includes("meeting booked")) {
    leadScore += 52;
    callScore += 50;
  } else if (normalizedDisposition.includes("follow")) {
    leadScore += 28;
    callScore += 20;
  } else if (normalizedDisposition.includes("connected")) {
    leadScore += 12;
    callScore += 24;
  } else if (normalizedDisposition.includes("not interested")) {
    leadScore -= 42;
    callScore -= 10;
  } else if (normalizedDisposition.includes("wrong contact")) {
    leadScore -= 26;
    callScore += 6;
  } else if (normalizedDisposition.includes("no longer at company")) {
    leadScore -= 20;
    callScore += 10;
  } else if (normalizedDisposition.includes("do not call")) {
    leadScore -= 70;
    callScore -= 25;
  } else if (normalizedDisposition.includes("busy")) {
    leadScore -= 18;
    callScore -= 14;
  }

  leadScore += positiveCount * 10 + discoveryCount * 6 + referralCount * 4;
  leadScore -= cautionCount * 7 + negativeCount * 16;

  callScore += discoveryCount * 10 + referralCount * 12 + positiveCount * 6;
  callScore -= cautionCount * 6 + negativeCount * 8;

  if (durationSeconds >= 300) {
    leadScore += 5;
    callScore += 10;
  } else if (durationSeconds >= 120) {
    callScore += 6;
  } else if (durationSeconds <= 20) {
    callScore -= 14;
  }

  if (!analysisText) {
    callScore -= 22;
  }

  const hardStop = /do not call|do not contact/i.test(normalizedText);
  leadScore = clamp(Math.round(leadScore), 0, 100);
  callScore = clamp(Math.round(callScore), 0, 100);

  const followUp = detectFollowUp(normalizedText, disposition);
  const leadStrength = leadStrengthLabel(leadScore, hardStop);
  const callQuality = qualityLabel(callScore);
  const objectionTags = detectObjections(normalizedText, normalizedDisposition);

  const strengths = [];
  const risks = [];

  if (normalizedDisposition.includes("meeting booked")) {
    strengths.push("A concrete meeting was scheduled, which is the strongest signal in this export.");
  }
  if (normalizedDisposition.includes("follow")) {
    strengths.push("The call produced a live follow-up path instead of ending in a rejection.");
  }
  if (discoveryCount >= 2) {
    strengths.push("The summary captured useful workflow or system context.");
  }
  if (referralCount > 0) {
    strengths.push("The conversation produced a referral, alternate contact, or next routing step.");
  }
  if (/sage|intacct|quickbooks|ultratax|cch/i.test(normalizedText)) {
    strengths.push("Specific systems were mentioned, which makes this lead more actionable.");
  }
  if (/provided their email|confirmed their email|calendar invite/i.test(normalizedText)) {
    strengths.push("Contact details or a concrete next-step asset was captured.");
  }

  if (normalizedDisposition.includes("wrong contact")) {
    risks.push("The person reached is likely not the right buyer or workflow owner.");
  }
  if (normalizedDisposition.includes("no longer at company")) {
    risks.push("The contact record is stale and needs a replacement owner at the account.");
  }
  if (normalizedDisposition.includes("not interested")) {
    risks.push("The prospect pushed back, so this should not be treated like an active opportunity.");
  }
  if (normalizedDisposition.includes("do not call")) {
    risks.push("This record should be suppressed from further outreach.");
  }
  if (cautionCount > 0) {
    risks.push("Timing, seasonality, or internal dependency language showed up in the notes.");
  }
  if (!analysisText) {
    risks.push("No usable call summary was available, so confidence is low.");
  }
  if (durationSeconds <= 20) {
    risks.push("The call was extremely short, which usually means low diagnostic value.");
  }

  if (!strengths.length) {
    strengths.push("No unusually strong buying signal was captured in this row.");
  }
  if (!risks.length) {
    risks.push("No major risk signal was detected in the current summary.");
  }

  const callTimeRaw = safeValue(record, schema.callTime);
  const parsedCallTime = parseCallTime(callTimeRaw);
  const callId = safeValue(record, schema.callId);
  const fallbackKey = hashString(
    [
      safeValue(record, schema.repName),
      safeValue(record, schema.leadName),
      safeValue(record, schema.company),
      callTimeRaw,
      durationSeconds,
      disposition,
      analysisText,
    ].join("|")
  );
  const memoryKey = callId || `fallback-${fallbackKey}`;

  return {
    id: memoryKey,
    memoryKey,
    rawFingerprint: stableFingerprint(record),
    rowIndex: rowIndex + 1,
    callId: callId || fallbackKey,
    leadKey: hashString(
      [
        normalizeKey(safeValue(record, schema.leadName)),
        normalizeKey(safeValue(record, schema.company)),
      ].join("|")
    ),
    leadName: safeValue(record, schema.leadName) || `Unknown lead ${rowIndex + 1}`,
    company: safeValue(record, schema.company) || "Unknown company",
    leadTitle: safeValue(record, schema.leadTitle),
    repName: safeValue(record, schema.repName) || "Unknown rep",
    repEmail: safeValue(record, schema.repEmail),
    callTimeRaw,
    callDate: formatCallTime(callTimeRaw),
    callTimestamp: parsedCallTime ? parsedCallTime.getTime() : 0,
    disposition: disposition || "Unknown",
    sentiment,
    purpose,
    dialer: safeValue(record, schema.dialer),
    durationSeconds,
    prospectPhone: safeValue(record, schema.prospectPhone),
    repPhone: safeValue(record, schema.repPhone),
    sequenceName: safeValue(record, schema.sequenceName),
    sequenceStep: safeValue(record, schema.sequenceStep),
    hungUpBy: safeValue(record, schema.hungUpBy),
    autoConnected: safeValue(record, schema.autoConnected),
    transcript: analysisText || "No call summary captured.",
    transcriptUrl: looksLikeUrl(transcriptField) ? transcriptField : "",
    recordingUrl: safeValue(record, schema.recordingUrl),
    hubspotLink: safeValue(record, schema.hubspotLink),
    leadStrength,
    callQuality,
    leadScore,
    callScore,
    followUp,
    followUpLabel: followUpLabel(followUp),
    summaryScore: Math.round((leadScore + callScore) / 2),
    strengths,
    risks,
    objectionTags,
    confidence: analysisText ? "Medium" : "Low",
    goodConversation: false,
    badConversation: false,
    raw: record,
  };
}

function sortReviews(reviews) {
  return reviews.sort((left, right) => {
    if (right.callTimestamp !== left.callTimestamp) {
      return right.callTimestamp - left.callTimestamp;
    }
    if (right.summaryScore !== left.summaryScore) {
      return right.summaryScore - left.summaryScore;
    }
    return left.leadName.localeCompare(right.leadName);
  });
}

function enrichReview(review) {
  const normalizedText = `${review.disposition || ""} ${review.transcript || ""}`.toLowerCase();
  const objectionTags = Array.isArray(review.objectionTags)
    ? review.objectionTags
    : detectObjections(normalizedText, normalizeKey(review.disposition || ""));
  const followUp = review.followUp || detectFollowUp(normalizedText, review.disposition || "");
  const enriched = {
    ...review,
    followUp,
    followUpLabel: review.followUpLabel || followUpLabel(followUp),
    objectionTags,
    callTimestamp: Number.isFinite(review.callTimestamp) ? review.callTimestamp : (parseCallTime(review.callTimeRaw || review.callDate || "")?.getTime() || 0),
  };
  enriched.goodConversation = isGoodConversation(enriched);
  enriched.badConversation = isBadConversation(enriched);
  return enriched;
}

function analyzeCsv(text) {
  const records = parseCsv(text);
  const schema = deriveSchema(Object.keys(records[0] || {}));
  const reviews = records.map((record, index) => analyzeRecord(record, index, schema)).map(enrichReview);
  return sortReviews(reviews);
}

async function apiRequest(path, options = {}) {
  const response = await fetch(path, {
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
    ...options,
  });

  if (!response.ok) {
    const message = await response.text();
    throw new Error(message || `Request failed with status ${response.status}`);
  }

  return response.status === 204 ? null : response.json();
}

async function loadStoredReviews() {
  const payload = await apiRequest("/api/reviews");
  const reviews = Array.isArray(payload?.reviews) ? payload.reviews : [];
  return sortReviews(reviews.map(enrichReview));
}

async function saveStoredReviews(reviews) {
  await apiRequest("/api/reviews", {
    method: "PUT",
    body: JSON.stringify({ reviews }),
  });
}

async function mergeReviews(importedReviews) {
  const existing = new Map(state.reviews.map((review) => [review.memoryKey, review]));
  const importSummary = {
    imported: importedReviews.length,
    added: 0,
    updated: 0,
    unchanged: 0,
    totalSaved: 0,
  };

  importedReviews.forEach((review) => {
    const current = existing.get(review.memoryKey);
    const now = new Date().toISOString();

    if (!current) {
      existing.set(review.memoryKey, {
        ...review,
        firstSeenAt: now,
        lastImportedAt: now,
        importCount: 1,
      });
      importSummary.added += 1;
      return;
    }

    const changed = current.rawFingerprint !== review.rawFingerprint;
    existing.set(review.memoryKey, enrichReview({
      ...current,
      ...review,
      firstSeenAt: current.firstSeenAt || now,
      lastImportedAt: now,
      importCount: (current.importCount || 1) + 1,
    }));
    if (changed) {
      importSummary.updated += 1;
    } else {
      importSummary.unchanged += 1;
    }
  });

  state.reviews = sortReviews([...existing.values()].map(enrichReview));
  state.importSummary = {
    ...importSummary,
    totalSaved: state.reviews.length,
  };
  await saveStoredReviews(state.reviews);
}

function countBy(items) {
  const counts = new Map();
  items.forEach((item) => {
    if (!item) {
      return;
    }
    counts.set(item, (counts.get(item) || 0) + 1);
  });
  return [...counts.entries()].sort((left, right) => right[1] - left[1]);
}

function topLabel(counts, fallback) {
  return counts.length ? `${counts[0][0]} (${counts[0][1]})` : fallback;
}

function choosePrimaryCall(reviews) {
  const actionable = reviews.filter((review) => review.followUp.kind !== "stop");
  const source = actionable.length ? actionable : reviews;
  return [...source].sort((left, right) => right.summaryScore - left.summaryScore)[0];
}

function chooseNextAction(reviews) {
  const latest = reviews[0];
  if (!latest) {
    return { label: "No calls yet", days: 0, kind: "manual" };
  }
  if (latest.followUp.kind === "stop" || latest.followUp.kind === "booked") {
    return latest.followUp;
  }
  const openCalls = reviews.filter((review) => !["stop", "booked"].includes(review.followUp.kind));
  if (!openCalls.length) {
    return latest.followUp;
  }
  return [...openCalls].sort((left, right) => left.followUp.days - right.followUp.days)[0].followUp;
}

function aggregateLead(reviews) {
  const sorted = [...reviews].sort((left, right) => right.callTimestamp - left.callTimestamp);
  const latestCall = sorted[0];
  const primaryCall = choosePrimaryCall(sorted);
  const followUp = chooseNextAction(sorted);
  const objectionCounts = countBy(sorted.flatMap((review) => review.objectionTags || []));
  const dispositionCounts = countBy(sorted.map((review) => review.disposition));
  const averageLeadScore = Math.round(sorted.reduce((total, review) => total + review.leadScore, 0) / sorted.length);
  const averageCallScore = Math.round(sorted.reduce((total, review) => total + review.callScore, 0) / sorted.length);
  const overallScore = Math.round(sorted.reduce((total, review) => total + review.summaryScore, 0) / sorted.length);
  const goodCount = sorted.filter((review) => review.goodConversation).length;
  const badCount = sorted.filter((review) => review.badConversation).length;

  return {
    id: latestCall.leadKey,
    leadName: latestCall.leadName,
    company: latestCall.company,
    leadTitle: latestCall.leadTitle || primaryCall.leadTitle,
    repName: latestCall.repName || primaryCall.repName,
    repEmail: latestCall.repEmail || primaryCall.repEmail,
    prospectPhone: latestCall.prospectPhone || primaryCall.prospectPhone,
    callCount: sorted.length,
    averageLeadScore,
    averageCallScore,
    overallScore,
    leadStrength: primaryCall.leadStrength,
    callQuality: primaryCall.callQuality,
    latestDisposition: latestCall.disposition,
    latestCall,
    primaryCall,
    nextFollowUp: followUp,
    nextFollowUpLabel: followUpLabel(followUp),
    goodCount,
    badCount,
    objectionCounts,
    objectionTags: objectionCounts.slice(0, 3).map(([label]) => label),
    dispositionCounts,
    calls: sorted,
  };
}

function buildLeadRolodex(reviews, query) {
  const byLead = new Map();
  reviews.forEach((review) => {
    const key = review.leadKey || hashString([normalizeKey(review.leadName), normalizeKey(review.company)].join("|"));
    if (!byLead.has(key)) {
      byLead.set(key, []);
    }
    byLead.get(key).push(review);
  });

  let leads = [...byLead.values()].map(aggregateLead);
  if (query) {
    const lowered = query.toLowerCase();
    leads = leads.filter((lead) =>
      [
        lead.leadName,
        lead.company,
        lead.repName,
        lead.leadTitle,
        lead.latestDisposition,
        lead.objectionTags.join(" "),
        lead.calls.map((call) => call.transcript).join(" "),
      ]
        .join(" ")
        .toLowerCase()
        .includes(lowered)
    );
  }

  return leads.sort((left, right) => {
    if (right.overallScore !== left.overallScore) {
      return right.overallScore - left.overallScore;
    }
    if (right.latestCall.callTimestamp !== left.latestCall.callTimestamp) {
      return right.latestCall.callTimestamp - left.latestCall.callTimestamp;
    }
    return left.leadName.localeCompare(right.leadName);
  });
}

function summaryMarkup(reviews) {
  if (!reviews.length) {
    return "Run an analysis to see lead counts, good vs bad conversations, objection trends, and duplicate updates.";
  }

  const leads = buildLeadRolodex(reviews, "");
  const imported = state.importSummary;
  const goodConversations = reviews.filter((review) => review.goodConversation).length;
  const badConversations = reviews.filter((review) => review.badConversation).length;
  const meetings = reviews.filter((review) => review.followUp.kind === "booked").length;
  const redirects = reviews.filter((review) => review.followUp.kind === "redirect").length;
  const objectionCounts = countBy(reviews.flatMap((review) => review.objectionTags || []));
  const dispositionCounts = countBy(reviews.map((review) => review.disposition));

  return `
    <div class="summary-grid">
      <article class="summary-card">
        <span class="section-kicker">Saved Leads</span>
        <strong>${leads.length}</strong>
        <p>Unique leads in local browser memory.</p>
      </article>
      <article class="summary-card">
        <span class="section-kicker">Saved Calls</span>
        <strong>${reviews.length}</strong>
        <p>${imported ? `Last import: +${imported.added} new, ${imported.updated} updated, ${imported.unchanged} unchanged.` : "All calls currently stored locally."}</p>
      </article>
      <article class="summary-card">
        <span class="section-kicker">Good Conversations</span>
        <strong>${goodConversations}</strong>
        <p>Strong calls, live follow-ups, or meetings booked.</p>
      </article>
      <article class="summary-card">
        <span class="section-kicker">Bad Conversations</span>
        <strong>${badConversations}</strong>
        <p>Weak calls, hard rejections, or bad-contact outcomes.</p>
      </article>
      <article class="summary-card">
        <span class="section-kicker">Meetings Booked</span>
        <strong>${meetings}</strong>
        <p>Calls that turned into a concrete next meeting.</p>
      </article>
      <article class="summary-card">
        <span class="section-kicker">Redirects Needed</span>
        <strong>${redirects}</strong>
        <p>Wrong contact or stale contact calls that still need coverage.</p>
      </article>
    </div>
    <div class="insight-grid">
      <section class="insight-card">
        <h3>Main objections</h3>
        <ul class="insight-list">
          ${objectionCounts.slice(0, 6).map(([label, count]) => `<li><span>${escapeHtml(label)}</span><strong>${count}</strong></li>`).join("") || "<li><span>No objection data yet</span><strong>0</strong></li>"}
        </ul>
      </section>
      <section class="insight-card">
        <h3>Disposition mix</h3>
        <ul class="insight-list">
          ${dispositionCounts.slice(0, 6).map(([label, count]) => `<li><span>${escapeHtml(label)}</span><strong>${count}</strong></li>`).join("") || "<li><span>No dispositions yet</span><strong>0</strong></li>"}
        </ul>
      </section>
    </div>
  `;
}

function pillClass(value) {
  const normalized = normalizeKey(value);
  if (normalized.includes("hot")) {
    return "hot";
  }
  if (normalized.includes("warm")) {
    return "warm";
  }
  if (normalized.includes("cold")) {
    return "cold";
  }
  if (normalized.includes("disqualified")) {
    return "disqualified";
  }
  if (normalized.includes("strong")) {
    return "strong";
  }
  if (normalized.includes("mixed")) {
    return "mixed";
  }
  if (normalized.includes("weak")) {
    return "weak";
  }
  if (normalized.includes("booked")) {
    return "strong";
  }
  if (normalized.includes("no follow") || normalized.includes("stop")) {
    return "disqualified";
  }
  if (normalized.includes("now") || normalized.includes("today") || normalized.includes("tomorrow")) {
    return "now";
  }
  if (normalized.includes("soon") || normalized.includes("week")) {
    return "soon";
  }
  return "later";
}

function renderLeadList(leads) {
  if (!leads.length) {
    leadList.innerHTML = `<div class="empty-table">No leads matched the current filter.</div>`;
    return;
  }

  leadList.innerHTML = leads
    .map((lead) => `
      <button class="lead-row ${lead.id === state.selectedLeadId ? "selected" : ""}" data-lead-id="${lead.id}" type="button">
        <div class="lead-row-main">
          <div>
            <strong>${escapeHtml(lead.leadName)}</strong>
            <p>${escapeHtml(lead.company)}${lead.leadTitle ? ` · ${escapeHtml(lead.leadTitle)}` : ""}</p>
          </div>
          <div class="lead-row-score">${lead.overallScore}</div>
        </div>
        <div class="lead-row-kpis">
          <span class="pill ${pillClass(lead.leadStrength)}">${escapeHtml(lead.leadStrength)}</span>
          <span class="pill ${pillClass(lead.callQuality)}">${escapeHtml(lead.callQuality)}</span>
          <span class="pill ${pillClass(lead.nextFollowUpLabel)}">${escapeHtml(lead.nextFollowUp.label)}</span>
        </div>
        <div class="lead-row-meta">
          <span>${lead.callCount} call${lead.callCount === 1 ? "" : "s"}</span>
          <span>Latest: ${escapeHtml(lead.latestDisposition)}</span>
          <span>Rep: ${escapeHtml(lead.repName || "Unknown")}</span>
          <span>Good/Bad: ${lead.goodCount}/${lead.badCount}</span>
        </div>
        <div class="lead-row-tags">
          ${lead.objectionTags.map((tag) => `<span>${escapeHtml(tag)}</span>`).join("") || "<span>No major objection</span>"}
        </div>
      </button>
    `)
    .join("");
}

function renderCallCard(call) {
  const links = [
    call.recordingUrl ? `<a href="${escapeAttribute(call.recordingUrl)}" target="_blank" rel="noreferrer">Recording</a>` : "",
    call.transcriptUrl ? `<a href="${escapeAttribute(call.transcriptUrl)}" target="_blank" rel="noreferrer">Transcript</a>` : "",
    call.hubspotLink ? `<a href="${escapeAttribute(call.hubspotLink)}" target="_blank" rel="noreferrer">HubSpot</a>` : "",
  ]
    .filter(Boolean)
    .join("");

  return `
    <article class="timeline-card">
      <div class="timeline-head">
        <div>
          <strong>${escapeHtml(call.disposition)}</strong>
          <p>${escapeHtml(call.callDate)} · ${call.durationSeconds}s · ${escapeHtml(call.repName)}</p>
        </div>
        <div class="timeline-score">${call.summaryScore}</div>
      </div>
      <div class="timeline-kpis">
        <span class="pill ${pillClass(call.leadStrength)}">${escapeHtml(call.leadStrength)}</span>
        <span class="pill ${pillClass(call.callQuality)}">${escapeHtml(call.callQuality)}</span>
        <span class="pill ${pillClass(call.followUpLabel)}">${escapeHtml(call.followUp.label)}</span>
      </div>
      <p class="timeline-copy">${escapeHtml(truncateText(call.transcript, 260))}</p>
      <div class="lead-row-tags">
        ${call.objectionTags.map((tag) => `<span>${escapeHtml(tag)}</span>`).join("") || "<span>No major objection</span>"}
      </div>
      ${links ? `<div class="detail-links">${links}</div>` : ""}
    </article>
  `;
}

function renderDetail(lead) {
  if (!lead) {
    detailView.className = "detail-empty";
    detailView.textContent = "Load a CSV and select a lead from the rolodex below.";
    return;
  }

  detailView.className = "";
  detailView.innerHTML = `
    <div class="lead-detail-grid">
      <section class="detail-card detail-hero-card">
        <p class="section-kicker">Lead Profile</p>
        <h3>${escapeHtml(lead.leadName)}</h3>
        <p class="identity-line">${escapeHtml(lead.company)}${lead.leadTitle ? ` · ${escapeHtml(lead.leadTitle)}` : ""}</p>
        <div class="kpi-row">
          <span class="pill ${pillClass(lead.leadStrength)}">${escapeHtml(lead.leadStrength)}</span>
          <span class="pill ${pillClass(lead.callQuality)}">${escapeHtml(lead.callQuality)}</span>
          <span class="pill ${pillClass(lead.nextFollowUpLabel)}">${escapeHtml(lead.nextFollowUp.label)}</span>
        </div>
        <div class="metric-strip">
          <div><span>Overall score</span><strong>${lead.overallScore}</strong></div>
          <div><span>Calls</span><strong>${lead.callCount}</strong></div>
          <div><span>Good calls</span><strong>${lead.goodCount}</strong></div>
          <div><span>Bad calls</span><strong>${lead.badCount}</strong></div>
        </div>
        <div class="detail-meta">
          <span>${escapeHtml(lead.repName || "Unknown rep")}</span>
          <span>${escapeHtml(lead.repEmail || "No rep email")}</span>
          <span>${escapeHtml(lead.prospectPhone || "No prospect phone")}</span>
          <span>Latest: ${escapeHtml(lead.latestDisposition)}</span>
        </div>
      </section>

      <section class="detail-card">
        <p class="section-kicker">Lead Readout</p>
        <h3>What this lead looks like</h3>
        <ul class="detail-list">
          <li>Best current signal: ${escapeHtml(lead.primaryCall.strengths[0] || "No strong signal captured.")}</li>
          <li>Main risk: ${escapeHtml(lead.primaryCall.risks[0] || "No major risk signal captured.")}</li>
          <li>Next move: ${escapeHtml(lead.nextFollowUp.label)}${lead.nextFollowUp.days === 999 ? "" : ` in ${lead.nextFollowUp.days} days`}</li>
          <li>Top disposition pattern: ${escapeHtml(topLabel(lead.dispositionCounts, "No disposition yet"))}</li>
          <li>Top objection pattern: ${escapeHtml(topLabel(lead.objectionCounts, "No strong objection detected"))}</li>
        </ul>
      </section>

      <section class="detail-card detail-wide">
        <p class="section-kicker">Latest Call</p>
        <h3>${escapeHtml(lead.latestCall.disposition)}</h3>
        <p class="identity-line">${escapeHtml(lead.latestCall.callDate)} · ${lead.latestCall.durationSeconds}s · ${escapeHtml(lead.latestCall.repName)}</p>
        <div class="transcript">${escapeHtml(lead.latestCall.transcript)}</div>
      </section>

      <section class="detail-card detail-wide">
        <p class="section-kicker">Call History</p>
        <h3>Recent conversations</h3>
        <div class="timeline-grid">
          ${lead.calls.map((call) => renderCallCard(call)).join("")}
        </div>
      </section>
    </div>
  `;
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function escapeAttribute(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;");
}

function truncateText(value, length) {
  const text = String(value || "").trim();
  if (text.length <= length) {
    return text;
  }
  return `${text.slice(0, length).trim()}...`;
}

function getSelectedLead() {
  return state.filteredLeads.find((lead) => lead.id === state.selectedLeadId) || state.filteredLeads[0] || null;
}

function updateSelection() {
  const selected = getSelectedLead();
  state.selectedLeadId = selected ? selected.id : null;
  renderLeadList(state.filteredLeads);
  renderDetail(selected);
}

function applyFilter() {
  const query = searchInput.value.trim();
  state.filteredLeads = buildLeadRolodex(state.reviews, query);
  const imported = state.importSummary;
  resultsMeta.textContent = imported
    ? `${state.filteredLeads.length} of ${buildLeadRolodex(state.reviews, "").length} leads shown. Last import: ${imported.imported} rows, ${imported.added} new, ${imported.updated} updated duplicates, ${imported.unchanged} unchanged.`
    : `${state.filteredLeads.length} leads shown.`;
  updateSelection();
}

function renderSummary() {
  if (!state.reviews.length) {
    summaryCards.classList.add("empty-state");
    summaryCards.textContent =
      "Run an analysis to see lead counts, good vs bad conversations, objection trends, and duplicate updates.";
    return;
  }
  summaryCards.classList.remove("empty-state");
  summaryCards.innerHTML = summaryMarkup(state.reviews);
}

async function runAnalysis() {
  const text = csvInput.value.trim();
  if (!text) {
    window.alert("Paste a CSV or upload one first.");
    return;
  }

  try {
    const importedReviews = analyzeCsv(text);
    await mergeReviews(importedReviews);
    state.selectedLeadId = null;
    renderSummary();
    applyFilter();
  } catch (error) {
    summaryCards.classList.add("empty-state");
    summaryCards.textContent = error.message;
    resultsMeta.textContent = "Analysis failed.";
    leadList.innerHTML = `<div class="empty-table">No leads available.</div>`;
    renderDetail(null);
  }
}

function clearAll() {
  csvInput.value = "";
  fileInput.value = "";
  searchInput.value = "";
  state.importSummary = null;
  renderSummary();
  applyFilter();
}

async function resetMemory() {
  const confirmed = window.confirm("Delete all locally saved call memory for this app?");
  if (!confirmed) {
    return;
  }
  await apiRequest("/api/reviews", {
    method: "DELETE",
  });
  state.reviews = [];
  state.filteredLeads = [];
  state.selectedLeadId = null;
  state.importSummary = null;
  csvInput.value = "";
  fileInput.value = "";
  searchInput.value = "";
  renderSummary();
  resultsMeta.textContent = "No analysis yet.";
  leadList.innerHTML = `<div class="empty-table">Paste a CSV and click <span class="mono">Analyze calls</span>.</div>`;
  renderDetail(null);
}

analyzeBtn.addEventListener("click", runAnalysis);
clearBtn.addEventListener("click", clearAll);
loadSampleBtn.addEventListener("click", () => {
  csvInput.value = sampleCsv;
  runAnalysis();
});
resetMemoryBtn.addEventListener("click", () => {
  resetMemory().catch((error) => {
    window.alert(`Failed to reset saved data: ${error.message}`);
  });
});

fileInput.addEventListener("change", async (event) => {
  const file = event.target.files?.[0];
  if (!file) {
    return;
  }
  csvInput.value = await file.text();
});

searchInput.addEventListener("input", applyFilter);

leadList.addEventListener("click", (event) => {
  const button = event.target.closest("[data-lead-id]");
  if (!button) {
    return;
  }
  state.selectedLeadId = button.dataset.leadId;
  updateSelection();
});

async function initializeApp() {
  summaryCards.classList.add("empty-state");
  summaryCards.textContent = "Loading saved data from disk...";
  try {
    state.reviews = await loadStoredReviews();
    state.backendReady = true;
    renderSummary();
    if (state.reviews.length) {
      applyFilter();
    } else {
      resultsMeta.textContent = "No analysis yet.";
      leadList.innerHTML = `<div class="empty-table">Paste a CSV and click <span class="mono">Analyze calls</span>.</div>`;
      renderDetail(null);
    }
  } catch (error) {
    summaryCards.classList.add("empty-state");
    summaryCards.textContent = "Could not load saved data. Start the local backend with `python3 server.py`.";
    resultsMeta.textContent = "Backend unavailable.";
    leadList.innerHTML = `<div class="empty-table">Start the backend with <span class="mono">python3 server.py</span>, then refresh.</div>`;
    renderDetail(null);
    console.error(error);
  }
}

initializeApp();
