import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sample from "../examples/riya.json" with { type: "json" };
import { openCatalog, openRuntime, seedSample } from "../src/server/storage.ts";
import {
  confirmProfile,
  deletePersonal,
  personalId,
} from "../src/server/profile.js";
import { readBoard, updateBoard, cardDetails } from "../src/server/board.js";
import { extractFacts } from "../src/server/intake.js";
import { roleFits } from "../src/server/matching.js";
import { anyFilters, shortlistResults } from "../src/discovery.js";

function workspace(t) {
  const dir = mkdtempSync(join(tmpdir(), "proofr-matches-"));
  const db = openRuntime(dir),
    catalog = openCatalog();
  seedSample(db, sample);
  t.after(() => {
    db.close();
    catalog.close();
    rmSync(dir, { recursive: true, force: true });
  });
  return { db, catalog };
}
test("search ranks across the full pool and filtered saves preserve profile defaults", (t) => {
  const { db, catalog } = workspace(t);
  const board = readBoard(db, catalog),
    filters = { ...anyFilters, query: "razorpay" };
  const matches = shortlistResults(board.pool.explore, filters);
  assert.equal(matches[0].companyId, "razorpay");
  const chosen = matches[0];
  const id = updateBoard(db, catalog, {
    action: "save",
    companyId: chosen.companyId,
    founderId: chosen.founderId,
    roleId: "",
    filters,
  });
  assert.equal(cardDetails(db, catalog, id).match.companyId, "razorpay");
  assert.deepEqual(readBoard(db, catalog).profile, board.profile);
  db.prepare("UPDATE profile SET location='Canada' WHERE id=?").run(sample.id);
  const changed = readBoard(db, catalog);
  assert.equal(changed.results.listed.length, 0);
  if (changed.pool.listed.some((m) => m.companyId === "pradrix")) {
    const listingFilters = {
      ...anyFilters,
      query: "pradrix",
      track: "engineering",
      work_mode: "remote",
      location: "India",
    };
    const listed = shortlistResults(changed.pool.listed, listingFilters)[0];
    const saved = updateBoard(db, catalog, {
      action: "save",
      companyId: listed.companyId,
      founderId: listed.founderId,
      roleId: listed.roleId,
      filters: listingFilters,
    });
    assert.ok(cardDetails(db, catalog, saved).match.eligible);
    assert.equal(readBoard(db, catalog).profile.location, "Canada");
  }
});
test("confirmed sample ranks the battery CTO independently of remote country eligibility", (t) => {
  const { db, catalog } = workspace(t);
  const { profile, results } = readBoard(db, catalog);
  assert.deepEqual(
    [results.explore[0].founder, results.explore[0].score],
    ["Santanu Mondal", 4],
  );
  const role = catalog
    .prepare(
      "SELECT * FROM internship_review WHERE company_id='pradrix' AND id='full-stack'",
    )
    .get();
  // Assert the fresh-window behavior independently of the day this suite is run.
  assert.equal(
    roleFits({ ...role, display_status: "Open internship listed" }, profile),
    true,
  );
  assert.equal(
    roleFits({ ...role, display_status: "Open internship listed" }, profile, [
      sample.projects[0],
    ]),
    false,
  );
  assert.equal(
    results.listed.some((m) => m.companyId === "pradrix"),
    role.display_status === "Open internship listed",
  );
  for (const change of [
    { work_mode: "onsite" },
    { paid_only: 1 },
    { location: "Canada" },
  ]) {
    assert.equal(
      roleFits(
        { ...role, display_status: "Open internship listed" },
        { ...profile, ...change },
      ),
      false,
    );
  }
  assert.ok(
    !results.listed.some((m) => ["coulomb", "mytribe"].includes(m.companyId)),
  );
  assert.ok(
    results.explore.length <= 3 &&
      new Set(results.explore.map((m) => m.companyId)).size ===
        results.explore.length,
  );
});
test("catalog distinguishes employer routes, directory-only evidence and mail domain checks", (t) => {
  const { db, catalog } = workspace(t);
  const { pool } = readBoard(db, catalog);
  const city = pool.catalog.find(
    (m) => m.companyId === "cityfurnish" && m.roleId === "analytics",
  );
  assert.match(city.route.purpose, /Fabric/);
  assert.equal(city.trust.routeSource.url, city.role.url);
  const hiring = pool.catalog.find((m) => m.companyId === "envisstack");
  assert.equal(hiring.route.kind, "hiring_email");
  assert.ok(hiring.trust.mxDate);
  const battery = pool.catalog.find(
    (m) => m.companyId === "coulomb" && m.roleId === "battery-modelling",
  );
  assert.equal(
    roleFits(
      { ...battery.role, display_status: "Open internship listed" },
      {
        ...readBoard(db, catalog).profile,
        work_mode: "remote",
        location: "India",
      },
    ),
    false,
  );
  const profile = {
    ...extractFacts(
      "Demo Candidate\nProjects\nInventory tracker\n- Built an inventory tracker for hardware procurement",
    ),
    track: "engineering",
    work_mode: "any",
    location: "",
    goal: "Discuss my inventory tracker",
    version: 0,
  };
  confirmProfile(db, personalId, { confirmed: true, profile });
  const waybill = readBoard(db, catalog, personalId).pool.explore.find(
    (m) => m.companyId === "waybill",
  );
  assert.match(waybill.reason, /supply chain/);
  assert.equal(waybill.route.kind, "careers_page");
  assert.equal(waybill.role, null);
});
test("private pasted facts, chosen project, correction, goal and deletion stay scoped", (t) => {
  const { db, catalog } = workspace(t);
  const facts = extractFacts(
    "Test Student\nEducation: Example College\nSkills: Python\nProjects\nBattery logger\n- Built a battery logger\nSecond dashboard\n- Drew charts",
  );
  const profile = {
    ...facts,
    track: "engineering",
    work_mode: "remote",
    location: "India",
    goal: "Could I show you my prototype?",
    version: 0,
  };
  const confirm = (p) =>
    confirmProfile(db, personalId, { confirmed: true, profile: p });
  confirm(profile);
  let board = readBoard(db, catalog, personalId);
  const m = board.results.explore[0];
  const id = updateBoard(
    db,
    catalog,
    {
      action: "add",
      companyId: m.companyId,
      roleId: "",
      founderId: m.founderId,
      projectId: board.projects[1].id,
    },
    personalId,
  );
  updateBoard(db, catalog, { id, action: "generate", revision: 1 }, personalId);
  let card = cardDetails(db, catalog, id, personalId);
  assert.match(card.body, /Drew charts/);
  assert.match(card.body, /show you my prototype/);
  assert.match(card.body, /Test Student$/);
  assert.equal(readBoard(db, catalog).cards.length, 0);
  confirm({
    ...board.profile,
    projects: board.projects,
    goal: "Could you review my demo?",
  });
  card = cardDetails(db, catalog, id, personalId);
  assert.equal(card.stale, true);
  assert.throws(
    () => confirm({ ...board.profile, projects: board.projects }),
    /changed/,
  );
  deletePersonal(db);
  assert.equal(readBoard(db, catalog).hasPersonal, false);
});
