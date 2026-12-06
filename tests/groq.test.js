import assert from "node:assert/strict";
import test from "node:test";
import sample from "../examples/riya.json" with { type: "json" };
import { seedSample } from "../src/server/storage.ts";
import { cardDetails, updateBoard } from "../src/server/board.js";
import { compose, draftPreview, model } from "../src/server/groq.js";
import { createMockRuntime, loadSeedCatalog } from "./mock-supabase.js";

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

async function fixture() {
  const db = createMockRuntime(),
    catalog = loadSeedCatalog();
  await seedSample(db, sample);
  const id = await updateBoard(db, catalog, {
    action: "save",
    companyId: "pradrix",
    roleId: "full-stack",
    projectId: "payments-reconciliation",
  });
  const card = () => cardDetails(db, catalog, id);
  const request = async () => {
    const current = await card();
    return {
      id,
      consent: true,
      evidence: current.evidence,
      revision: current.revision,
    };
  };
  return { db, catalog, id, card, request };
}

test("Groq compose requires consent, caches strategy, rejects banned/ungrounded claims, and preserves edits", async () => {
  const { db, catalog, id, card, request } = await fixture();
  let calls = 0;
  const provider = async () => {
    calls++;
    return { plan: valid, tokens: 120 };
  };

  await assert.rejects(
    compose(
      db,
      catalog,
      { ...(await request()), consent: false },
      sample.id,
      provider,
      "fixture-key",
    ),
    /confirm/,
  );
  assert.equal(calls, 0);

  await compose(db, catalog, await request(), sample.id, provider, "fixture-key");
  assert.equal(calls, 1);
  let current = await card();
  assert.equal(current.draft_method, "groq");
  assert.equal(current.strategy.subjectOptions.length, 3);
  assert.match(current.body, /^Hi Rinku,/);
  assert.match(current.body, /Riya/);

  await compose(db, catalog, await request(), sample.id, provider, "fixture-key");
  assert.equal(calls, 1);

  await updateBoard(db, catalog, {
    action: "project",
    id,
    revision: (await card()).revision,
    projectId: "campus-events",
  });
  await updateBoard(db, catalog, {
    action: "generate",
    id,
    revision: (await card()).revision,
  });
  await updateBoard(db, catalog, {
    action: "edit",
    id,
    revision: (await card()).revision,
    subject: "Keep me",
    body: "My edited draft",
  });
  for (const bad of [
    { ...valid, body: valid.body + " It improved conversion by 95%." },
    { ...valid, body: "I hope this email finds you well.\n\n" + valid.body },
    { ...valid, citations: ["project", "company", "ask"] },
  ]) {
    await assert.rejects(
      compose(
        db,
        catalog,
        await request(),
        sample.id,
        async () => ({ plan: bad }),
        "fixture-key",
      ),
      /verified draft/,
    );
    assert.equal((await card()).body, "My edited draft");
  }
});

test("Groq REST adapter calls openai/gpt-oss-120b and validates structured output", async (t) => {
  const { db, catalog, card, request } = await fixture();
  const fetchMock = t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(url, "https://api.groq.com/openai/v1/chat/completions");
    assert.equal(options.headers.Authorization, "Bearer fixture-key");
    const payload = JSON.parse(options.body);
    assert.equal(payload.model, model);
    const profile = db.tables.profile.find((p) => p.id === sample.id);
    const preview = draftPreview(await card(), profile);
    assert.deepEqual(JSON.parse(payload.messages[1].content), preview);
    return Response.json({
      choices: [
        { finish_reason: "stop", message: { content: JSON.stringify(valid) } },
      ],
      usage: { total_tokens: 210 },
    });
  });

  await compose(db, catalog, await request(), sample.id, undefined, "fixture-key");
  assert.equal(fetchMock.mock.callCount(), 1);
  assert.equal((await card()).draft_method, "groq");
});
