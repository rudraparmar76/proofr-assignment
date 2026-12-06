import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import sample from "../examples/riya.json" with { type: "json" };
import { seedSample } from "../src/server/storage.ts";
import { cardDetails, updateBoard } from "../src/server/board.js";
import { dispatch, mailConfig, sendTest } from "../src/server/mail.js";
import { createMockRuntime, loadSeedCatalog } from "./mock-supabase.js";

async function fixture() {
  const db = createMockRuntime(),
    catalog = loadSeedCatalog();
  await seedSample(db, sample);
  const id = await updateBoard(db, catalog, {
    action: "add",
    companyId: "coulomb",
  });
  const card = () => cardDetails(db, catalog, id);
  const act = async (action, fields) => {
    const current = await card();
    return updateBoard(db, catalog, {
      id,
      revision: current.revision,
      action,
      ...fields,
    });
  };
  await act("generate");
  const input = async () => {
    const current = await card();
    return {
      action: "send",
      id,
      revision: current.revision,
      evidence: current.evidence,
      attemptKey: randomUUID(),
    };
  };
  return { db, catalog, card, act, input };
}

test("another account cannot open, move or capture a known private card", async () => {
  const { db, catalog, card, input } = await fixture();
  const original = await card();
  const other = { ...db, accountId: randomUUID() };
  await seedSample(other, sample);
  await assert.rejects(cardDetails(other, catalog, original.id), /Application not found/);
  await assert.rejects(updateBoard(other, catalog, {
    action: "move", id: original.id, revision: original.revision, stage: "closed",
  }), /Application not found/);
  await assert.rejects(sendTest(other, catalog, await input(), mailConfig(), dispatch), /Application not found/);
  assert.equal((await card()).stage, original.stage);
  assert.equal(db.tables.delivery.length, 0);
});

test("manual moves persist, repeated saves deduplicate, stale revisions reject", async () => {
  const { db, catalog, card, act } = await fixture();
  const initial = await card();
  assert.equal(await act("add", { companyId: "coulomb" }), initial.id);
  const before = await card();
  await act("move", { stage: "preparing" });
  await assert.rejects(
    act("move", { revision: before.revision, stage: "closed" }),
    /changed/,
  );
  const current = await cardDetails(db, catalog, before.id);
  assert.equal(current.stage, "preparing");
  assert.deepEqual(
    current.moves.map((m) => m.stage),
    ["preparing", "shortlist"],
  );
  assert.equal(db.tables.application.length, 1);
});

test("project changes retain edits and block sending until explicit regeneration", async () => {
  const { db, catalog, card, act, input } = await fixture();
  await act("edit", { subject: "Edited subject", body: "My own words" });
  const old = await input();
  await act("project", { projectId: "campus-events" });
  assert.equal((await card()).body, "My own words");
  await assert.rejects(sendTest(db, catalog, old, mailConfig()), /latest/);
  await act("generate");
  const refreshed = await card();
  assert.match(refreshed.body, /waitlist/);
  assert.equal(refreshed.stale, false);
});

test("capture has one fixed recipient, survives duplicate sends and never moves card", async () => {
  const { db, catalog, card, input } = await fixture();
  const config = mailConfig();
  let calls = 0;
  const deliver = async (c, msg) => {
    calls++;
    assert.deepEqual(msg.envelope.to, [config.recipient]);
    return dispatch(c, msg);
  };
  const first = await input();
  await assert.rejects(
    sendTest(
      db,
      catalog,
      { ...first, bcc: "elsewhere@example.invalid" },
      config,
      deliver,
    ),
    /only/,
  );
  await Promise.all(
    [first, first, await input()].map((i) =>
      sendTest(db, catalog, i, config, deliver),
    ),
  );
  assert.equal(calls, 1);
  assert.equal(db.tables.delivery.length, 1);
  const eml = db.tables.delivery[0].eml_content;
  assert.match(eml, /^To: self-test@example.invalid\r?$/m);
  assert.doesNotMatch(eml, /^(Bcc|Cc):/im);
  const current = await card();
  assert.equal(current.deliveries[0].status, "captured");
  assert.equal(current.stage, "shortlist");
});

test("a failed capture attempt can retry and an ambiguous attempt blocks redispatch", async () => {
  const { db, catalog, card, input, act } = await fixture();
  const config = mailConfig();
  const first = await input();
  await sendTest(db, catalog, first, config, async () => {
    throw Object.assign(new Error(), { responseCode: 550 });
  });
  assert.equal((await card()).deliveries[0].status, "failed");
  let calls = 0;
  const ambiguous = async () => {
    calls++;
    throw new Error("timeout");
  };
  await sendTest(db, catalog, first, config, ambiguous);
  await sendTest(db, catalog, await input(), config, ambiguous);
  await sendTest(db, catalog, await input(), config, ambiguous);
  assert.equal(calls, 1);
  assert.deepEqual(
    (await card()).deliveries.map((d) => d.status),
    ["unknown", "failed"],
  );
  await act("edit", { subject: "Correction", body: "Revised text." });
  await assert.rejects(
    sendTest(db, catalog, await input(), config, ambiguous),
    /Reconcile/,
  );
});
