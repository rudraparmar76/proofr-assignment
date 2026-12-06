import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { test, type TestContext } from "node:test";
import sample from "../examples/riya.json" with { type: "json" };
import { openCatalog, openRuntime, seedSample } from "../src/server/storage.ts";

function tempDirectory(t: TestContext) {
  const dir = mkdtempSync(join(tmpdir(), "proofr-storage-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

test("catalog connection rejects writes", () => {
  const db = openCatalog();
  try {
    assert.throws(
      () => db.exec("CREATE TABLE write_probe (id INTEGER)"),
      /readonly/i,
    );
  } finally {
    db.close();
  }
});

test("reopening and reseeding preserves user edits and existing projects", (t) => {
  const dir = tempDirectory(t);
  const initial = openRuntime(dir);
  try {
    seedSample(initial, sample);
    initial
      .prepare(
        "UPDATE project SET contribution = ? WHERE profile_id = ? AND id = ?",
      )
      .run("My corrected contribution", sample.id, sample.projects[0].id);
  } finally {
    initial.close();
  }
  const reopened = openRuntime(dir);
  try {
    seedSample(reopened, sample);
    assert.equal(
      reopened.prepare("SELECT count(*) AS n FROM project").get()?.n,
      3,
    );
    assert.equal(
      reopened
        .prepare(
          "SELECT contribution FROM project WHERE profile_id = ? AND id = ?",
        )
        .get(sample.id, sample.projects[0].id)?.contribution,
      "My corrected contribution",
    );
  } finally {
    reopened.close();
  }
});

test("a failed sample import rolls back the profile and projects together", (t) => {
  const db = openRuntime(tempDirectory(t));
  try {
    assert.throws(
      () =>
        seedSample(db, {
          ...sample,
          projects: [sample.projects[0], sample.projects[0]],
        }),
      /unique/i,
    );
    assert.equal(db.prepare("SELECT count(*) AS n FROM profile").get()?.n, 0);
    assert.equal(db.prepare("SELECT count(*) AS n FROM project").get()?.n, 0);
  } finally {
    db.close();
  }
});

test("runtime refuses an unrelated database without modifying it", (t) => {
  const dir = tempDirectory(t);
  const path = join(dir, "outreach.sqlite");
  const db = new DatabaseSync(path);
  db.exec("CREATE TABLE existing (n INTEGER)");
  db.close();
  assert.throws(() => openRuntime(dir), /Unrecognized/);
  const inspect = new DatabaseSync(path, { readOnly: true });
  try {
    assert.deepEqual(
      inspect
        .prepare("SELECT name FROM sqlite_schema")
        .all()
        .map((row) => row.name),
      ["existing"],
    );
  } finally {
    inspect.close();
  }
});
