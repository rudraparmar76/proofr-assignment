import assert from "node:assert/strict";
import test from "node:test";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import sample from "../examples/riya.json" with { type: "json" };
import { openCatalog, openRuntime, seedSample } from "../src/server/storage.ts";
import { cardDetails, updateBoard } from "../src/server/board.js";
import { compose, draftPreview, model } from "../src/server/groq.js";

const valid = {
  subjectOptions: [
    "Payments tool & Pradrix",
    "Invoice matching CLI",
    "Full Stack Engineer Intern — Payments",
  ],
  subject: "Payments tool & Pradrix",
  body: "Pradrix builds web and backend systems, and your Full Stack Engineer Intern listing mentions needing a TypeScript or JavaScript project.\n\nI built a Payments reconciliation tool using a TypeScript API that matches invoice rows with payment exports and flags unmatched entries for review.\n\nAre you still reviewing candidates for this role, or is there a specific backend workflow the team is prioritizing?",
  followUp1:
    "Following up briefly on the TypeScript invoice matching tool I shared earlier—happy to send a short walkthrough if helpful.",
  followUp2:
    "Checking in one last time in case you are still reviewing engineering interns for Pradrix.",
  rationale:
    "Connects the TypeScript reconciliation project directly to the Pradrix internship requirement.",
  citations: ["project", "company", "requirements", "ask"],
};

function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), "proofr-groq-"));
  const db = openRuntime(dir),
    catalog = openCatalog();
  t.after(() => {
    db.close();
    catalog.close();
    rmSync(dir, { recursive: true, force: true });
  });
  seedSample(db, sample);
  const id = updateBoard(db, catalog, {
    action: "save",
    companyId: "pradrix",
    roleId: "full-stack",
    projectId: "payments-reconciliation",
  });
  const card = () => cardDetails(db, catalog, id);
  const request = () => ({
    id,
    consent: true,
    evidence: card().evidence,
    revision: card().revision,
  });
  return { db, catalog, id, card, request };
}

test("Groq compose requires consent, caches strategy, rejects banned/ungrounded claims, and preserves edits", async (t) => {
  const { db, catalog, id, card, request } = fixture(t);
  let calls = 0;
  const provider = async () => {
    calls++;
    return { plan: valid, tokens: 120 };
  };

  await assert.rejects(
    compose(
      db,
      catalog,
      { ...request(), consent: false },
      sample.id,
      provider,
      "fixture-key",
    ),
    /confirm/,
  );
  assert.equal(calls, 0);

  await compose(db, catalog, request(), sample.id, provider, "fixture-key");
  assert.equal(calls, 1);
  assert.equal(card().draft_method, "groq");
  assert.equal(card().strategy.subjectOptions.length, 3);
  assert.match(card().body, /^Hi Rinku,/);
  assert.match(card().body, /Riya/);

  // Cache hit on same evidence
  await compose(db, catalog, request(), sample.id, provider, "fixture-key");
  assert.equal(calls, 1);

  // Rejects ungrounded metrics and banned generic openings while preserving edits
  updateBoard(db, catalog, {
    action: "project",
    id,
    revision: card().revision,
    projectId: "campus-events",
  });
  updateBoard(db, catalog, {
    action: "generate",
    id,
    revision: card().revision,
  });
  updateBoard(db, catalog, {
    action: "edit",
    id,
    revision: card().revision,
    subject: "Keep me",
    body: "My edited draft",
  });
  for (const bad of [
    { ...valid, body: valid.body + " It improved conversion by 95%." },
    { ...valid, body: "I hope this email finds you well.\n\n" + valid.body },
    { ...valid, citations: ["project", "company", "ask"] }, // missing 'requirements'
  ]) {
    await assert.rejects(
      compose(
        db,
        catalog,
        request(),
        sample.id,
        async () => ({ plan: bad }),
        "fixture-key",
      ),
      /verified draft/,
    );
    assert.equal(card().body, "My edited draft");
  }
});

test("Groq REST adapter calls openai/gpt-oss-120b and validates structured output", async (t) => {
  const { db, catalog, card, request } = fixture(t);
  const fetchMock = t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(url, "https://api.groq.com/openai/v1/chat/completions");
    assert.equal(options.headers.Authorization, "Bearer fixture-key");
    const payload = JSON.parse(options.body);
    assert.equal(payload.model, model);
    const preview = draftPreview(
      card(),
      db.prepare("SELECT * FROM profile WHERE id=?").get(sample.id),
    );
    assert.deepEqual(JSON.parse(payload.messages[1].content), preview);
    return Response.json({
      choices: [
        { finish_reason: "stop", message: { content: JSON.stringify(valid) } },
      ],
      usage: { total_tokens: 210 },
    });
  });

  await compose(db, catalog, request(), sample.id, undefined, "fixture-key");
  assert.equal(fetchMock.mock.callCount(), 1);
  assert.equal(card().draft_method, "groq");
});
