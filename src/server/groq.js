import { performance } from "node:perf_hooks";
import { BoardError, cardDetails, digest, ownWords } from "./board.js";

export const model = "openai/gpt-oss-120b";
const promptVersion = "groq-outreach-v1";
const inFlight = new Map();
const validCitations = ["project", "company", "requirements", "ask"];

const systemInstruction = `Act as an expert cold outreach strategist helping software engineering students secure internships and engineering roles.
Generate a highly personalized, human-sounding cold email using ONLY the supplied JSON facts.

Rules:
- Keep the main email body between 70 and 120 words (do not include a greeting like "Hi Name," or a sign-off signature—those are added automatically).
- Start with a specific, researched observation about the company, its product, or the recipient's role/background. Never use generic openings ("I hope this email finds you well", "Your impressive work caught my attention", "caught my attention").
- Mention only the single supplied project, what it solves, and why it is relevant to the company/requirements. Do not dump resume bullet lists or list every technology.
- Focus on how the candidate can contribute rather than begging for an opportunity or asking for a meeting immediately.
- End with a single, low-friction question that is easy to answer.
- Never fabricate company facts, metrics, percentages, URLs, or candidate achievements not present in the input.

Return a JSON object with exact keys:
- "subjectOptions": array of 3 short, natural subject line options (no clickbait)
- "subject": the single recommended subject line (string, <= 120 chars)
- "body": the 70-120 word email body (2-3 short paragraphs separated by blank lines, no greeting or signature)
- "followUp1": 3-5 business days later follow-up email (under 50 words)
- "followUp2": final follow-up email (under 40 words)
- "rationale": 1-2 sentences explaining why this opening and project fit the company and recipient
- "citations": array of source keys used from ["project", "company", "requirements", "ask"] (include "requirements" whenever requirements are provided)`;

export function draftPreview(card, profile) {
  return {
    recipient: card.match.founder,
    recipientRole: card.match.founderRole || "",
    company: card.match.company,
    companyFact: card.match.companyFact || card.match.product,
    founderBackground: card.match.background || "",
    role: card.match.role?.title || "",
    requirements: card.match.role?.conditions || "",
    project: card.project.name,
    contribution: card.project.contribution,
    portfolioUrl: profile.portfolio_url || "",
    ask:
      profile.goal === "Discuss relevant work"
        ? "Open to contributing on related engineering work or exploring an internship."
        : profile.goal,
  };
}

function wordCount(text) {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

function validate(plan, fields) {
  const subject = typeof plan?.subject === "string" ? plan.subject.trim() : "";
  const body = typeof plan?.body === "string" ? plan.body.trim() : "";
  const followUp1 =
    typeof plan?.followUp1 === "string" ? plan.followUp1.trim() : "";
  const followUp2 =
    typeof plan?.followUp2 === "string" ? plan.followUp2.trim() : "";
  const rationale =
    typeof plan?.rationale === "string" ? plan.rationale.trim() : "";
  const subjectOptions = Array.isArray(plan?.subjectOptions)
    ? plan.subjectOptions
        .filter((s) => typeof s === "string" && s.trim())
        .map((s) => s.trim())
    : [];
  const requiredCitations = ["project", "company", "ask"];
  if (fields?.requirements) requiredCitations.push("requirements");

  const sourceText = Object.values(fields || {}).join(" ");
  const combinedText = [subject, body, followUp1, followUp2].join(" ");
  const ungroundedMetric = combinedText
    .match(/\b\d+(?:\.\d+)?%|\$\d+(?:\.\d+)?[kmb]?\b/gi)
    ?.some((token) => !sourceText.includes(token));
  const bannedPhrase =
    /i hope this email finds you well|caught my attention/i.test(body);
  const words = wordCount(body);

  if (
    !plan ||
    !subject ||
    subject.length > 200 ||
    !subjectOptions.length ||
    subjectOptions.length > 5 ||
    !body ||
    words < 35 ||
    words > 180 ||
    !followUp1 ||
    !followUp2 ||
    !rationale ||
    ungroundedMetric ||
    bannedPhrase ||
    !Array.isArray(plan.citations) ||
    plan.citations.some((id) => !validCitations.includes(id)) ||
    !requiredCitations.every((id) => plan.citations.includes(id))
  ) {
    throw Error("Unsupported composition.");
  }

  return {
    subjectOptions,
    subject,
    body,
    followUp1,
    followUp2,
    rationale,
    citations: plan.citations,
  };
}

async function requestPlan(fields, key) {
  const response = await fetch(
    "https://api.groq.com/openai/v1/chat/completions",
    {
      method: "POST",
      signal: AbortSignal.timeout(25000),
      headers: {
        Authorization: "Bearer " + key,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        temperature: 0.4,
        max_tokens: 2500,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: systemInstruction },
          { role: "user", content: JSON.stringify(fields) },
        ],
      }),
    },
  );
  if (!response.ok) throw Error(`Groq unavailable (${response.status}).`);
  const result = await response.json();
  const choice = result.choices?.[0];
  if (choice?.finish_reason !== "stop" || !choice.message?.content)
    throw Error("Incomplete response.");
  return {
    plan: JSON.parse(choice.message.content),
    tokens: result.usage?.total_tokens ?? 0,
  };
}

function render(plan, card, name, portfolioUrl = "") {
  const cleanBody = plan.body
    .trim()
    .replace(/^hi\s+[^\n,]+,\s*\n+/i, "")
    .replace(
      new RegExp(
        `\\n+${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*$`,
        "i",
      ),
      "",
    )
    .trim();
  const link = String(portfolioUrl || "").trim();
  const hasLink = link && cleanBody.toLowerCase().includes(link.toLowerCase());
  const parts = [
    "Hi " + card.match.founder.split(" ")[0] + ",",
    cleanBody,
    link && !hasLink ? `Portfolio: ${link}` : "",
    name,
  ].filter(Boolean);
  return {
    subject: plan.subject.replace(/[\r\n]+/g, " ").slice(0, 200),
    body: parts.join("\n\n"),
  };
}

export async function compose(
  db,
  catalog,
  input,
  profileId,
  provider = requestPlan,
  key = process.env.GROQ_API_KEY,
) {
  async function reviewed() {
    const card = await cardDetails(db, catalog, input.id, profileId);
    if (
      input.consent !== true ||
      card.revision !== input.revision ||
      card.evidence !== input.evidence
    )
      throw new BoardError(
        "Review the current evidence and confirm the Groq preview.",
      );
    if (ownWords(card.match))
      throw new BoardError(
        "The employer requests candidate-written answers. Follow its application instructions.",
      );
    return card;
  }
  const card = await reviewed();
  const { data: profile } = await db.sb
    .from("profile")
    .select("name,goal,portfolio_url")
    .eq("account_id", db.accountId)
    .eq("id", profileId)
    .maybeSingle();
  const fields = draftPreview(card, profile);
  if (JSON.stringify(fields).length > 4500)
    throw new BoardError(
      "The excerpts exceed the AI input limit. Use the local template or shorten your confirmed facts.",
    );
  const cacheKey = digest(card.id, profileId, model, promptVersion, fields);
  const { data: saved } = await db.sb
    .from("composition")
    .select("plan")
    .eq("application_id", card.id)
    .eq("cache_key", cacheKey)
    .maybeSingle();
  let plan,
    tokens = 0,
    elapsed = 0;
  if (saved) {
    const rawPlan =
      typeof saved.plan === "string" ? JSON.parse(saved.plan) : saved.plan;
    plan = validate(rawPlan, fields);
  } else {
    if (!key?.trim())
      throw new BoardError(
        "Groq is not configured. Set GROQ_API_KEY in .env.local.",
      );
    const start = performance.now();
    try {
      if (!inFlight.has(cacheKey))
        inFlight.set(
          cacheKey,
          Promise.resolve()
            .then(() => provider(fields, key))
            .finally(() => inFlight.delete(cacheKey)),
        );
      const result = await inFlight.get(cacheKey);
      plan = validate(result.plan, fields);
      tokens = Number.isSafeInteger(result.tokens) ? result.tokens : 0;
      elapsed = Math.round(performance.now() - start);
    } catch (err) {
      console.error("Groq compose failed:", err?.message || err);
      throw new BoardError(
        "Groq could not return a verified draft. Your edits are preserved. Try again later.",
      );
    }
  }
  const latest = await reviewed();
  const draft = render(plan, latest, profile.name, profile.portfolio_url);
  await db.sb.from("composition").upsert(
    {
      application_id: latest.id,
      cache_key: cacheKey,
      plan,
      tokens,
      latency_ms: elapsed,
    },
    { onConflict: "application_id,cache_key", ignoreDuplicates: true },
  );
  await db.sb
    .from("application")
    .update({
      subject: draft.subject,
      body: draft.body,
      draft_evidence: latest.evidence,
      draft_method: "groq",
      revision: latest.revision + 1,
    })
    .eq("id", latest.id);
}
