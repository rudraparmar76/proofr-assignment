import assert from "node:assert/strict";
import { test } from "node:test";
import sample from "../examples/riya.json" with { type: "json" };
import { seedSample } from "../src/server/storage.ts";
import { createMockRuntime } from "./mock-supabase.js";

test("reopening and reseeding preserves user edits and existing projects", async () => {
  const db = createMockRuntime();
  await seedSample(db, sample);
  await db.sb
    .from("project")
    .update({ contribution: "My corrected contribution" })
    .eq("account_id", db.accountId)
    .eq("profile_id", sample.id)
    .eq("id", sample.projects[0].id);

  await seedSample(db, sample);
  assert.equal(db.tables.project.length, 3);
  const { data: updated } = await db.sb
    .from("project")
    .select("contribution")
    .eq("account_id", db.accountId)
    .eq("profile_id", sample.id)
    .eq("id", sample.projects[0].id)
    .maybeSingle();
  assert.equal(updated?.contribution, "My corrected contribution");
});

test("seedSample is idempotent on duplicate project ids when ignoreDuplicates is set", async () => {
  const db = createMockRuntime();
  await seedSample(db, sample);
  await seedSample(db, sample);
  assert.equal(db.tables.profile.length, 1);
  assert.equal(db.tables.project.length, 3);
});
