import { randomUUID } from "node:crypto";
import { rmSync } from "node:fs";
import { join } from "node:path";
export class BoardError extends Error {}
export const sampleId = "sample-riya";
export const personalId = "personal";
export const tracks = [
  "engineering",
  "marketing",
  "operations",
  "science_partnerships",
  "developer_relations",
  "design",
  "analytics",
];
export function projectsFor(db, id) {
  return db
    .prepare(
      "SELECT id,name,contribution,original FROM project WHERE profile_id=? ORDER BY rowid",
    )
    .all(id);
}
function field(value, max = 2000) {
  if (typeof value !== "string" || value.length > max)
    throw new BoardError("Review missing or overlong profile fields.");
  return value.trim();
}
export function confirmProfile(db, id, input) {
  if (![sampleId, personalId].includes(id) || input.confirmed !== true)
    throw new BoardError("Confirm the facts before matching.");
  const p = input.profile;
  if (
    !p ||
    !Array.isArray(p.projects) ||
    !p.projects.length ||
    p.projects.length > 30
  )
    throw new BoardError(
      "Confirm at least one project and its contribution (up to 30).",
    );
  const name = field(p.name, 120),
    goal = field(p.goal, 500),
    portfolioUrl = field(p.portfolio_url || "", 300);
  if (
    !name ||
    !goal ||
    !tracks.includes(p.track) ||
    !["any", "remote", "onsite", "hybrid"].includes(p.work_mode)
  )
    throw new BoardError(
      "Check the name, outreach goal, target track and work mode.",
    );
  if (portfolioUrl && !/^https?:\/\/\S+$/i.test(portfolioUrl))
    throw new BoardError(
      "Enter a valid GitHub or portfolio URL starting with https:// or http://.",
    );
  const facts = ["education", "employers", "skills", "interests"].map((k) =>
    field(p[k]),
  );
  const projects = p.projects.map((row) => ({
    id: row.id || randomUUID(),
    name: field(row.name, 180),
    original: field(row.original, 4000),
    contribution: field(row.contribution, 4000),
  }));
  if (
    projects.some(
      (r) =>
        !r.name ||
        !r.contribution ||
        typeof r.id !== "string" ||
        r.id.length > 100,
    ) ||
    new Set(projects.map((r) => r.id)).size !== projects.length
  )
    throw new BoardError(
      "Give each project a name and your own confirmed contribution.",
    );
  db.exec("BEGIN IMMEDIATE");
  try {
    const current = db
      .prepare("SELECT version FROM profile WHERE id=?")
      .get(id);
    if ((current?.version ?? 0) !== p.version)
      throw new BoardError("This profile changed. Reopen it before editing.");
    db.prepare(
      `INSERT INTO profile(id,name,is_sample,track,location,work_mode,education,employers,skills,interests,goal,paid_only,portfolio_url)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,track=excluded.track,
      location=excluded.location,work_mode=excluded.work_mode,education=excluded.education,employers=excluded.employers,
      skills=excluded.skills,interests=excluded.interests,goal=excluded.goal,paid_only=excluded.paid_only,portfolio_url=excluded.portfolio_url,version=profile.version+1`,
    ).run(
      id,
      name,
      Number(id === sampleId),
      p.track,
      field(p.location, 120),
      p.work_mode,
      ...facts,
      goal,
      Number(!!p.paid_only),
      portfolioUrl,
    );
    for (const old of projectsFor(db, id)) {
      if (projects.some((p) => p.id === old.id)) continue;
      if (
        db
          .prepare(
            "SELECT 1 FROM application WHERE profile_id=? AND project_id=?",
          )
          .get(id, old.id)
      )
        throw new BoardError(
          "Select another project on saved cards before removing this one.",
        );
      db.prepare("DELETE FROM project WHERE profile_id=? AND id=?").run(
        id,
        old.id,
      );
    }
    const upsert =
      db.prepare(`INSERT INTO project(profile_id,id,name,original,contribution) VALUES (?,?,?,?,?)
      ON CONFLICT(profile_id,id) DO UPDATE SET name=excluded.name,original=excluded.original,contribution=excluded.contribution`);
    for (const r of projects)
      upsert.run(id, r.id, r.name, r.original, r.contribution);
    db.exec("COMMIT");
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}
export function deletePersonal(
  db,
  directory = process.env.PROOFR_RUNTIME_DIR || ".runtime",
) {
  db.exec("BEGIN IMMEDIATE");
  try {
    const owned = "SELECT id FROM application WHERE profile_id=?";
    const receipts = db
      .prepare(
        "SELECT message_id,status,mode FROM delivery WHERE application_id IN (" +
          owned +
          ")",
      )
      .all(personalId);
    if (receipts.some((r) => r.status === "unknown"))
      throw new BoardError(
        "Reconcile pending delivery attempts before deleting this profile.",
      );
    for (const r of receipts.filter((r) => r.mode === "capture")) {
      if (!/^<[a-f0-9-]{36}@proofr\.local>$/.test(r.message_id))
        throw new BoardError("Unrecognized capture filename.");
      rmSync(join(directory, "mail", r.message_id.slice(1, -1) + ".eml"), {
        force: true,
      });
    }
    for (const table of ["movement", "delivery"])
      db.prepare(
        "DELETE FROM " + table + " WHERE application_id IN (" + owned + ")",
      ).run(personalId);
    db.prepare("DELETE FROM application WHERE profile_id=?").run(personalId);
    db.prepare("DELETE FROM profile WHERE id=?").run(personalId);
    db.exec("COMMIT");
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}
