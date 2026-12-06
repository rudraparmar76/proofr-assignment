import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import test from "node:test";
import sample from "../examples/riya.json" with { type: "json" };
import { openCatalog, openRuntime, seedSample } from "../src/server/storage.ts";
import { cardDetails, updateBoard } from "../src/server/board.js";
import { dispatch, mailConfig, sendTest } from "../src/server/mail.js";

function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), "proofr-board-"));
  const db = openRuntime(dir),
    catalog = openCatalog();
  t.after(() => {
    db.close();
    catalog.close();
    rmSync(dir, { recursive: true, force: true });
  });
  seedSample(db, sample);
  const id = updateBoard(db, catalog, { action: "add", companyId: "coulomb" });
  const card = () => cardDetails(db, catalog, id);
  const act = (action, fields) =>
    updateBoard(db, catalog, {
      id,
      revision: card().revision,
      action,
      ...fields,
    });
  act("generate");
  const input = () => ({
    action: "send",
    id,
    revision: card().revision,
    evidence: card().evidence,
    attemptKey: randomUUID(),
  });
  return { db, catalog, card, act, input, dir };
}

test("manual moves persist, repeated saves deduplicate, stale revisions reject", (t) => {
  const { db, catalog, card, act, dir } = fixture(t);
  assert.equal(act("add", { companyId: "coulomb" }), card().id);
  const before = card();
  act("move", { stage: "preparing" });
  assert.throws(
    () => act("move", { revision: before.revision, stage: "closed" }),
    /changed/,
  );
  const second = openRuntime(dir);
  try {
    const current = cardDetails(second, catalog, before.id);
    assert.equal(current.stage, "preparing");
    assert.deepEqual(
      current.moves.map((m) => m.stage),
      ["preparing", "shortlist"],
    );
    assert.equal(
      db.prepare("SELECT count(*) AS n FROM application").get().n,
      1,
    );
  } finally {
    second.close();
  }
});

test("project changes retain edits and block sending until explicit regeneration", async (t) => {
  const { db, catalog, card, act, input } = fixture(t);
  act("edit", { subject: "Edited subject", body: "My own words" });
  const old = input();
  act("project", { projectId: "campus-events" });
  assert.equal(card().body, "My own words");
  await assert.rejects(sendTest(db, catalog, old, mailConfig({})), /latest/);
  act("generate");
  assert.match(card().body, /waitlist/);
  assert.equal(card().stale, false);
});

test("capture has one fixed recipient, survives duplicate sends and never moves card", async (t) => {
  const { db, catalog, card, input, dir } = fixture(t);
  const config = mailConfig({});
  let calls = 0;
  const deliver = async (c, msg) => {
    calls++;
    assert.deepEqual(msg.envelope.to, [config.recipient]);
    await dispatch(c, msg, dir);
  };
  const first = input();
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
    [first, first, input()].map((i) =>
      sendTest(db, catalog, i, config, deliver),
    ),
  );
  assert.equal(calls, 1);
  const files = readdirSync(dir).filter((f) => f.endsWith(".eml"));
  assert.equal(files.length, 1);
  const mail = readFileSync(join(dir, files[0]), "utf8");
  assert.match(mail, /^To: self-test@example.invalid\r?$/m);
  assert.doesNotMatch(mail, /^(Bcc|Cc):/im);
  assert.equal(card().deliveries[0].status, "captured");
  assert.equal(card().stage, "shortlist");
});

test("a failed capture attempt can retry and an ambiguous attempt blocks redispatch", async (t) => {
  const { db, catalog, card, input, act } = fixture(t);
  const config = mailConfig();
  const first = input();
  await sendTest(db, catalog, first, config, async () => {
    throw Object.assign(new Error(), { responseCode: 550 });
  });
  assert.equal(card().deliveries[0].status, "failed");
  let calls = 0;
  const ambiguous = async () => {
    calls++;
    throw new Error("timeout");
  };
  await sendTest(db, catalog, first, config, ambiguous);
  await sendTest(db, catalog, input(), config, ambiguous);
  await sendTest(db, catalog, input(), config, ambiguous);
  assert.equal(calls, 1);
  assert.deepEqual(
    card().deliveries.map((d) => d.status),
    ["unknown", "failed"],
  );
  act("edit", { subject: "Correction", body: "Revised text." });
  await assert.rejects(
    sendTest(db, catalog, input(), config, ambiguous),
    /Reconcile/,
  );
});
