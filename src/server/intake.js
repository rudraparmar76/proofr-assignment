import { BoardError } from "./profile.js";
import { pdfBytes, pdfSizeMessage } from "../pdf-limit.js";

const sections = new Map();
for (const [field, labels] of Object.entries({
  education: [
    "education",
    "academic background",
    "academic qualifications",
    "educational qualifications",
  ],
  employers: [
    "experience",
    "employment",
    "employers",
    "work experience",
    "professional experience",
    "internships",
    "internship experience",
  ],
  skills: [
    "skills",
    "technical skills",
    "technical proficiency",
    "core competencies",
    "skills and technologies",
  ],
  interests: ["interests", "areas of interest", "research interests"],
  projects: [
    "projects",
    "selected projects",
    "personal projects",
    "academic projects",
    "technical projects",
    "key projects",
    "project experience",
  ],
  skip: [
    "achievements",
    "awards",
    "awards and achievements",
    "certifications",
    "certificates",
    "publications",
    "leadership",
    "co-curricular activities",
    "extracurricular activities",
    "positions of responsibility",
    "volunteering",
    "volunteer experience",
    "references",
    "summary",
    "objective",
  ],
}))
  for (const label of labels) sections.set(label, field);

const bullet = /^(?:[•●▪◦‣*]|[-–—](?=\s)|\d{1,2}[.)](?=\s))\s*/u;
const stack =
  /^(?:tools(?: used)?|tech(?:nology)? stack|technologies(?: used)?|frameworks)\s*:/i;
const action =
  /^(?:(?:I|we)\s+)?(?:built|developed|designed|wrote|implemented|created|led|tested|integrated|deployed|engineered|automated|optimized|maintained|analysed|analyzed|trained|contributed)\b/i;

const trailingMeta =
  /(?:\s*[|·•]\s*|\s+)(?:(?:link|github|demo|live|code|repo|website)\b|(?:(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+)?(?:19|20)\d{2}(?:\s*[-–—]\s*(?:present|current|(?:(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+)?(?:19|20)\d{2}))?)\s*$/i;

function heading(line) {
  const cleaned = line.replace(/^[•●▪◦‣\-–—|]+\s*/, "").trim();
  const colon = cleaned.search(/[:：]/);
  const label = (colon < 0 ? cleaned : cleaned.slice(0, colon))
    .trim()
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/\s+/g, " ");
  return sections.has(label)
    ? {
        field: sections.get(label),
        rest: colon < 0 ? "" : cleaned.slice(colon + 1).trim(),
      }
    : null;
}

function candidateName(line) {
  const first = line
    .replace(/^name\s*:\s*/i, "")
    .split(/\s*[|•]\s*|\s{2,}/)[0]
    .trim();
  if (!first || /@|https?:|linkedin\.com|github\.com|\d{4,}/i.test(first))
    return "";
  if (
    /^(résumé|resume|curriculum vitae|contact(?: information)?|portfolio|software engineer|full[ -]stack developer)$/i.test(
      first,
    )
  )
    return "";
  return first.length <= 100 && /^[\p{L}\p{M}][\p{L}\p{M} .’'-]*$/u.test(first)
    ? first
    : "";
}

function titleAndDescription(line) {
  // A colon may introduce either a subtitle or a contribution.
  let clean = line.replace(/^project\s*:\s*/i, "").trim();
  for (let prev = ""; clean !== prev;) {
    prev = clean;
    clean = clean.replace(trailingMeta, "").trim();
  }
  const parts = clean.match(/^(.+?)(?:\s+[-–—]\s+|:\s+)(.+)$/);
  if (parts && action.test(parts[2]))
    return { name: parts[1], description: parts[2] };
  return { name: clean, description: "" };
}

function wrapped(previous, line) {
  if (previous.endsWith("\u00ad")) return previous.slice(0, -1) + line;
  return previous + (/[-‐‑]$/.test(previous) ? "" : " ") + line;
}

function joinWrappedBullets(lines) {
  const out = [];
  for (const line of lines) {
    if (!line) continue;
    if (
      out.length &&
      bullet.test(out.at(-1)) &&
      !bullet.test(line) &&
      /^\p{Ll}/u.test(line)
    ) {
      out[out.length - 1] = wrapped(out.at(-1), line);
    } else {
      out.push(line);
    }
  }
  return out.join("\n");
}

function projectFacts(lines) {
  const result = [];
  let project, bullets, metadata;
  function finish() {
    if (!project) return;
    const parts = [
      ...bullets.map((line) => line.replace(bullet, "")),
      ...metadata,
    ];
    result.push({
      name: project,
      original: [...metadata, ...bullets].join("\n"),
      contribution: parts.join("\n"),
    });
  }
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line) continue;
    if (project && stack.test(line)) {
      metadata.push(line);
      continue;
    }
    if (project && (bullet.test(line) || action.test(line))) {
      bullets.push(line);
      continue;
    }
    const next = lines[i + 1] || "";
    const explicit = /^project\s*:/i.test(line);
    const inline = titleAndDescription(line);
    const shortTitle =
      line.length <= 120 && !/[.!?,;]$/.test(line) && !/^\p{Ll}/u.test(line);
    if (
      !project ||
      explicit ||
      inline.description ||
      stack.test(next) ||
      (shortTitle && (bullet.test(next) || action.test(next))) ||
      (i > 0 && !lines[i - 1] && shortTitle)
    ) {
      finish();
      project = inline.name;
      metadata = [];
      bullets = inline.description ? [inline.description] : [];
    } else if (bullets.length) {
      bullets[bullets.length - 1] = wrapped(bullets.at(-1), line);
    } else if (metadata.length) {
      metadata[metadata.length - 1] = wrapped(metadata.at(-1), line);
    } else {
      bullets.push(line);
    }
  }
  finish();
  return result;
}

const EMAIL_DOMAINS = new Set([
  "gmail.com",
  "googlemail.com",
  "outlook.com",
  "hotmail.com",
  "live.com",
  "yahoo.com",
  "icloud.com",
  "me.com",
  "proton.me",
  "protonmail.com",
]);

function extractPortfolioUrl(line) {
  const withoutEmails = line.replace(
    /\b[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}\b/gi,
    " ",
  );
  const github = withoutEmails.match(
    /(?:https?:\/\/)?(?:www\.)?github\.com\/[a-z0-9_-]+(?:\/[a-z0-9_.-]+)?/i,
  );
  if (github)
    return github[0].startsWith("http") ? github[0] : "https://" + github[0];
  const urls =
    withoutEmails.match(
      /(?:https?:\/\/)?(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)+(?:\/[^\s|•,)]*)?/gi,
    ) || [];
  for (const raw of urls) {
    const clean = raw.replace(/[.,;)]+$/, "");
    if (!clean) continue;
    const host = clean
      .replace(/^https?:\/\//i, "")
      .replace(/^www\./i, "")
      .split("/")[0]
      .toLowerCase();
    if (
      host.includes("linkedin.com") ||
      EMAIL_DOMAINS.has(host) ||
      /^(node\.js|next\.js|react\.js|vue\.js|express\.js|three\.js)$/i.test(clean)
    )
      continue;
    return clean.startsWith("http") ? clean : "https://" + clean;
  }
  return "";
}

export function extractFacts(text) {
  if (typeof text !== "string" || !text.trim() || text.length > 60000)
    throw new BoardError("Paste up to 60,000 characters of résumé text.");
  const facts = {
    name: "",
    portfolio_url: "",
    education: "",
    employers: "",
    skills: "",
    interests: "",
    projects: [],
  };
  const collected = { education: [], employers: [], skills: [], interests: [] };
  let section = "";
  let projectLines = [];
  for (const raw of text.replace(/\r\n?/g, "\n").split("\n")) {
    let line = raw.replace(/\u00a0/g, " ").trim();
    const header = heading(line);
    if (header) {
      if (section === "projects") {
        facts.projects.push(...projectFacts(projectLines));
        projectLines = [];
      }
      section = header.field;
      line = header.rest;
      if (!line) continue;
    }
    if (section === "projects") {
      projectLines.push(line);
      continue;
    }
    if (!line || section === "skip") continue;
    if (section) collected[section].push(line);
    else {
      if (!facts.name) facts.name = candidateName(line);
      if (!facts.portfolio_url) facts.portfolio_url = extractPortfolioUrl(line);
    }
  }
  if (section === "projects")
    facts.projects.push(...projectFacts(projectLines));
  for (const key of Object.keys(collected))
    facts[key] = joinWrappedBullets(collected[key]);
  return facts;
}

function pageLines(items) {
  const rows = [];
  for (const item of items) {
    if (typeof item?.str !== "string" || !item.str) continue;
    const x = item.transform?.[4] ?? 0;
    const y = item.transform?.[5] ?? 0;
    const h = Math.abs(item.height || item.transform?.[3] || 10);
    const w = Math.max(0, item.width ?? 0);
    let row = rows.find((r) => Math.abs(r.y - y) <= 2.5);
    if (!row) {
      row = { y, h, runs: [] };
      rows.push(row);
    } else if (h > row.h) row.h = h;
    row.runs.push({ x, w, h, str: item.str });
  }
  rows.sort((a, b) => b.y - a.y);
  const lines = [];
  let prevY = null;
  for (const row of rows) {
    row.runs.sort((a, b) => a.x - b.x);
    let line = "",
      prevEnd = null;
    for (const run of row.runs) {
      const gap = prevEnd === null ? 0 : run.x - prevEnd;
      if (
        line &&
        gap > Math.max(1.5, run.h * 0.15) &&
        !/\s$/.test(line) &&
        !/^\s/.test(run.str)
      )
        line += " ";
      line += run.str;
      prevEnd = run.x + run.w;
    }
    const trimmed = line.trim();
    if (!trimmed) continue;
    if (prevY !== null && prevY - row.y > row.h * 1.7) lines.push("");
    lines.push(trimmed);
    prevY = row.y;
  }
  return lines;
}

export async function readPdf(encoded) {
  if (typeof encoded !== "string" || encoded.length > 4 * Math.ceil(pdfBytes / 3))
    throw new BoardError(pdfSizeMessage);
  let pdf;
  try {
    const { getDocumentProxy } = await import("unpdf");
    const buffer = Buffer.from(encoded, "base64");
    if (
      buffer.length > pdfBytes ||
      !buffer.subarray(0, 1024).includes("%PDF-")
    )
      throw Error();
    pdf = await getDocumentProxy(new Uint8Array(buffer), {
      isEvalSupported: false,
    });
    if (pdf.numPages > 30) throw Error();
    const pages = [];
    const annotationUrls = [];
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const { items } = await page.getTextContent();
      pages.push(...pageLines(items));
      if (typeof page.getAnnotations === "function") {
        try {
          const annots = await page.getAnnotations();
          for (const a of annots || []) {
            if (typeof a?.url === "string" && /^https?:\/\//i.test(a.url)) {
              annotationUrls.push(a.url);
            }
          }
        } catch {}
      }
    }
    const text = pages.join("\n").trim();
    if (!text)
      throw new BoardError(
        "No readable text was found in this PDF (it may be scanned or image-only). Paste your résumé text instead.",
      );
    const facts = extractFacts(text);
    if (!facts.portfolio_url && annotationUrls.length) {
      for (const url of annotationUrls) {
        const picked = extractPortfolioUrl(url);
        if (picked) {
          facts.portfolio_url = picked;
          break;
        }
      }
    }
    return facts;
  } catch (err) {
    if (err instanceof BoardError) throw err;
    throw new BoardError(
      "Could not read this PDF. Paste its text or enter your projects below.",
    );
  } finally {
    await pdf?.loadingTask.destroy();
  }
}
