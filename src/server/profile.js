import { randomUUID } from "node:crypto";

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

export async function projectsFor(db, id) {
  const { data, error } = await db.sb
    .from("project")
    .select("id,name,contribution,original")
    .eq("account_id", db.accountId)
    .eq("profile_id", id);
  if (error) throw new BoardError(error.message);
  return data || [];
}

function field(value, max = 2000) {
  if (typeof value !== "string" || value.length > max)
    throw new BoardError("Review missing or overlong profile fields.");
  return value.trim();
}

export async function confirmProfile(db, id, input) {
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
  const [education, employers, skills, interests] = [
    "education",
    "employers",
    "skills",
    "interests",
  ].map((k) => field(p[k]));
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

  const { data: current, error: curErr } = await db.sb
    .from("profile")
    .select("version")
    .eq("account_id", db.accountId)
    .eq("id", id)
    .maybeSingle();
  if (curErr) throw new BoardError(curErr.message);
  if ((current?.version ?? 0) !== p.version)
    throw new BoardError("This profile changed. Reopen it before editing.");

  const { error: upErr } = await db.sb.from("profile").upsert(
    {
      account_id: db.accountId,
      id,
      name,
      is_sample: id === sampleId,
      track: p.track,
      location: field(p.location, 120),
      work_mode: p.work_mode,
      education,
      employers,
      skills,
      interests,
      goal,
      paid_only: !!p.paid_only,
      portfolio_url: portfolioUrl,
      version: current ? current.version + 1 : 1,
    },
    { onConflict: "account_id,id" },
  );
  if (upErr) throw new BoardError(upErr.message);

  const existingProjects = await projectsFor(db, id);
  for (const old of existingProjects) {
    if (projects.some((proj) => proj.id === old.id)) continue;
    const { data: used } = await db.sb
      .from("application")
      .select("id")
      .eq("account_id", db.accountId)
      .eq("profile_id", id)
      .eq("project_id", old.id)
      .limit(1);
    if (used?.length)
      throw new BoardError(
        "Select another project on saved cards before removing this one.",
      );
    await db.sb
      .from("project")
      .delete()
      .eq("account_id", db.accountId)
      .eq("profile_id", id)
      .eq("id", old.id);
  }

  const { error: projErr } = await db.sb.from("project").upsert(
    projects.map((r) => ({
      account_id: db.accountId,
      profile_id: id,
      id: r.id,
      name: r.name,
      original: r.original,
      contribution: r.contribution,
    })),
    { onConflict: "account_id,profile_id,id" },
  );
  if (projErr) throw new BoardError(projErr.message);
}

export async function deletePersonal(db) {
  const { data: apps } = await db.sb
    .from("application")
    .select("id")
    .eq("account_id", db.accountId)
    .eq("profile_id", personalId);
  const appIds = (apps || []).map((a) => a.id);

  if (appIds.length) {
    const { data: unknownDeliveries } = await db.sb
      .from("delivery")
      .select("id")
      .in("application_id", appIds)
      .eq("status", "unknown")
      .limit(1);
    if (unknownDeliveries?.length)
      throw new BoardError(
        "Reconcile pending delivery attempts before deleting this profile.",
      );

    await db.sb.from("movement").delete().in("application_id", appIds);
    await db.sb.from("delivery").delete().in("application_id", appIds);
    await db.sb.from("application").delete().in("id", appIds);
  }

  await db.sb
    .from("profile")
    .delete()
    .eq("account_id", db.accountId)
    .eq("id", personalId);
}
