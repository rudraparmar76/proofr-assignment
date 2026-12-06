import { createHash, randomUUID } from "node:crypto";

import { BoardError, projectsFor, sampleId } from "./profile.js";
import {
  describe,
  discoveryPool,
  fit,
  loadCatalog,
  recommendations,
  roleFits,
} from "./matching.js";
import { anyFilters, filtersFor } from "../discovery.js";
export { BoardError, sampleId };
export const stages = [
  "shortlist",
  "preparing",
  "applied",
  "conversation",
  "closed",
];

function requireThat(condition, message) {
  if (!condition) throw new BoardError(message);
}

export function digest(...values) {
  return createHash("sha256").update(JSON.stringify(values)).digest("hex");
}

async function getProfile(db, id) {
  const { data: profile, error } = await db.sb
    .from("profile")
    .select("*")
    .eq("account_id", db.accountId)
    .eq("id", id)
    .maybeSingle();
  if (error) throw new BoardError(error.message);
  requireThat(profile, "Confirm your profile before opening matches.");
  return profile;
}

export async function cardDetails(db, catalog, id, profileId = sampleId) {
  const { data: row, error } = await db.sb
    .from("application")
    .select("*")
    .eq("id", id)
    .eq("account_id", db.accountId)
    .eq("profile_id", profileId)
    .maybeSingle();
  if (error) throw new BoardError(error.message);
  requireThat(row, "Application not found.");

  const p = await getProfile(db, profileId);
  const data = loadCatalog(catalog);
  const founder = data.founders.find(
    (f) => f.companyId === row.company_id && f.founderId === row.founder_id,
  );
  requireThat(founder, "This founder is missing from the catalog.");
  const role = data.roles.find(
    (r) => r.company_id === row.company_id && r.id === row.role_id,
  );
  const match = describe(data, founder, role, p);
  const projects = await projectsFor(db, profileId);
  const prefs =
    typeof row.search_preferences === "string"
      ? JSON.parse(row.search_preferences || "{}")
      : row.search_preferences || {};
  if (row.role_id)
    match.eligible = roleFits(role, { ...p, ...prefs }, projects);
  const project = projects.find((r) => r.id === row.project_id);
  Object.assign(match, fit(match, project, p));

  const { trust, ...draftMatch } = match;
  const evidence = digest(project, draftMatch, p.name, p.goal);

  let strategy = null;
  if (row.draft_method === "groq") {
    const { data: strategyRow } = await db.sb
      .from("composition")
      .select("plan")
      .eq("application_id", id)
      .limit(1)
      .maybeSingle();
    if (strategyRow?.plan) {
      strategy =
        typeof strategyRow.plan === "string"
          ? JSON.parse(strategyRow.plan)
          : strategyRow.plan;
    }
  }

  const [{ data: deliveries }, { data: moves }] = await Promise.all([
    db.sb
      .from("delivery")
      .select("*")
      .eq("application_id", id)
      .order("created_at", { ascending: false }),
    db.sb
      .from("movement")
      .select("stage,created_at")
      .eq("application_id", id)
      .order("id", { ascending: false }),
  ]);

  return {
    ...row,
    match,
    project,
    evidence,
    stale: !!row.body && row.draft_evidence !== evidence,
    strategy,
    deliveries: deliveries || [],
    moves: moves || [],
  };
}

export function ownWords(match) {
  return /own (answers|words)|discourages AI-written/i.test(
    [match.route?.purpose, match.role?.conditions].join(" "),
  );
}

function summarizeContribution(text) {
  const lines = String(text || "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(
      (l) =>
        l &&
        !/^(?:tools(?: used)?|tech(?:nology)? stack|technologies(?: used)?|frameworks)\s*:/i.test(
          l,
        ),
    );
  const joined = lines
    .join(" ")
    .replace(/^[•●▪◦‣\-–—*]\s*/, "")
    .trim();
  const firstSentence =
    joined.match(/^.{1,190}?[.!?](?=\s|$)/)?.[0] || joined.slice(0, 190);
  return firstSentence.trim();
}

function productClause(company, product) {
  const clean = String(product || "")
    .trim()
    .replace(/\.+$/, "");
  if (!clean) return `${company}'s engineering work`;
  if (
    /^(builds|creates|develops|offers|provides|makes|powers|helps|automates|designs|runs|operates|delivers)\b/i.test(
      clean,
    )
  ) {
    return `${company} ${clean[0].toLowerCase() + clean.slice(1)}`;
  }
  return clean;
}

function composeTemplateDraft(card, profile) {
  const firstName = card.match.founder.split(" ")[0];
  const company = card.match.company;
  const project = card.project.name;
  const shortProject = project.split(":")[0].trim() || project;
  const contribution = summarizeContribution(card.project.contribution);
  const role = card.match.role;
  const ask =
    profile.goal === "Discuss relevant work"
      ? role
        ? `Are you still reviewing candidates for ${role.title}, or is there a specific problem on the team you're prioritizing right now?`
        : `Are you currently looking for engineering interns or contributors on what ${company} is building?`
      : profile.goal;
  const subject = role
    ? `${role.title} — ${shortProject}`
    : `${shortProject} & ${company}`;
  const opener = role
    ? `I noticed ${company} is hiring for ${role.title}${role.conditions ? ` (${role.conditions.replace(/\.+$/, "")})` : ""} while ${productClause(company, card.match.product)}.`
    : `I’ve been looking at how ${productClause(company, card.match.product)}.`;
  const proof = `I recently worked on ${project} — ${contribution}${profile.portfolio_url ? ` (${profile.portfolio_url})` : ""}`;
  const body = [`Hi ${firstName},`, opener, proof, ask, profile.name]
    .filter(Boolean)
    .join("\n\n");
  return { subject: subject.replace(/[\r\n]+/g, " ").slice(0, 200), body };
}

export async function readBoard(db, catalog, profileId = sampleId) {
  const profile = await getProfile(db, profileId);
  const pool = await discoveryPool(db, catalog, profile);
  const results = await recommendations(
    db,
    catalog,
    profile,
    filtersFor(profile),
    pool,
  );
  const catalogRoles = catalog.catalogRoles || [];

  const [{ data: reviews }, { data: personalRow }, projects, { data: appIds }] =
    await Promise.all([
      db.sb
        .from("match_review")
        .select("*")
        .eq("account_id", db.accountId)
        .eq("profile_id", profileId),
      db.sb
        .from("profile")
        .select("id")
        .eq("account_id", db.accountId)
        .eq("id", "personal")
        .maybeSingle(),
      projectsFor(db, profileId),
      db.sb
        .from("application")
        .select("id")
        .eq("account_id", db.accountId)
        .eq("profile_id", profileId)
        .order("created_at", { ascending: false }),
    ]);

  const cards = await Promise.all(
    (appIds || []).map(({ id }) => cardDetails(db, catalog, id, profileId)),
  );

  return {
    profile,
    results,
    pool,
    catalogRoles,
    reviews: reviews || [],
    hasPersonal: !!personalRow,
    projects,
    cards,
  };
}

export async function updateBoard(db, catalog, input, profileId = sampleId) {
  let id = input.id;
  if (input.action === "undo") {
    const { data: review } = await db.sb
      .from("match_review")
      .select("*")
      .eq("id", input.reviewId)
      .eq("account_id", db.accountId)
      .eq("profile_id", profileId)
      .maybeSingle();
    requireThat(
      review,
      "This decision has already changed. Refresh the matches.",
    );
    if (review.application_id) {
      const card = await cardDetails(
        db,
        catalog,
        review.application_id,
        profileId,
      );
      requireThat(
        card.revision === 1 && !card.body && !card.deliveries.length,
        "This card already has work on it. Open it on the board.",
      );
      await db.sb.from("movement").delete().eq("application_id", card.id);
      await db.sb.from("application").delete().eq("id", card.id);
    } else {
      await db.sb.from("match_review").delete().eq("id", review.id);
    }
  } else if (["add", "save", "skip"].includes(input.action)) {
    const profile = await getProfile(db, profileId);
    const defaults = filtersFor(profile);
    const filters = { ...defaults };
    if (input.filters) {
      for (const key of Object.keys(anyFilters)) {
        const value = input.filters[key];
        requireThat(
          typeof value === "string" && value.length <= 200,
          "Choose valid search filters.",
        );
        filters[key] = value;
      }
    }
    const pool = await discoveryPool(db, catalog, profile);
    const results = await recommendations(
      db,
      catalog,
      profile,
      filters,
      pool,
    );
    const pair =
      [...results.listed, ...results.explore].find(
        (m) =>
          m.companyId === input.companyId &&
          (input.founderId === undefined || m.founderId === input.founderId) &&
          (input.roleId === undefined || m.roleId === input.roleId),
      ) ||
      (input.action !== "skip" && input.roleId
        ? pool.catalog.find(
            (m) =>
              m.companyId === input.companyId &&
              (input.founderId === undefined ||
                m.founderId === input.founderId) &&
              m.roleId === input.roleId &&
              m.role?.display_status === "Open internship listed",
          )
        : null);
    requireThat(pair, "Refresh your recommendations before saving.");
    const projectId = input.projectId ?? pair.projectId;
    requireThat(
      pair.options.some((o) => o.projectId === projectId),
      "Choose a confirmed project.",
    );

    const { data: existing } = await db.sb
      .from("application")
      .select("id,project_id,revision")
      .eq("account_id", db.accountId)
      .eq("profile_id", profileId)
      .eq("company_id", pair.companyId)
      .eq("founder_id", pair.founderId)
      .eq("role_id", pair.roleId)
      .maybeSingle();

    id = existing?.id ?? randomUUID();
    if (input.action === "save" || input.action === "skip") {
      requireThat(!existing, "This opportunity is already on your board.");
      const { data: reviewed } = await db.sb
        .from("match_review")
        .select("id")
        .eq("account_id", db.accountId)
        .eq("profile_id", profileId)
        .eq("company_id", pair.companyId)
        .eq("founder_id", pair.founderId)
        .eq("role_id", pair.roleId)
        .maybeSingle();
      requireThat(!reviewed, "This match already has a review decision.");
    }

    if (!existing && input.action !== "skip") {
      const overrides = {};
      if (pair.roleId) {
        for (const key of ["track", "work_mode", "location"])
          if (filters[key] !== defaults[key]) overrides[key] = filters[key];
        if (filters.pay !== defaults.pay)
          overrides.paid_only = Number(filters.pay === "paid");
      }
      const { error: insErr } = await db.sb.from("application").insert({
        id,
        account_id: db.accountId,
        profile_id: profileId,
        project_id: projectId,
        company_id: pair.companyId,
        founder_id: pair.founderId,
        role_id: pair.roleId,
        search_preferences: overrides,
      });
      if (insErr) throw new BoardError(insErr.message);
      await db.sb
        .from("movement")
        .insert({ application_id: id, stage: "shortlist" });
    } else if (existing && input.projectId && existing.project_id !== projectId) {
      await db.sb
        .from("application")
        .update({ project_id: projectId, revision: existing.revision + 1 })
        .eq("id", id);
    }

    if (input.action === "save" || input.action === "skip") {
      await db.sb.from("match_review").insert({
        id: randomUUID(),
        account_id: db.accountId,
        profile_id: profileId,
        company_id: pair.companyId,
        founder_id: pair.founderId,
        role_id: pair.roleId,
        application_id: input.action === "save" ? id : null,
      });
    }
  } else {
    const card = await cardDetails(db, catalog, id, profileId);
    requireThat(
      input.revision === card.revision,
      "This card changed. Reopen it to use the latest version.",
    );
    if (input.action === "move") {
      requireThat(stages.includes(input.stage), "Unknown board stage.");
      if (card.stage !== input.stage) {
        await db.sb
          .from("application")
          .update({
            stage: input.stage,
            follow_up: input.stage === "closed" ? null : card.follow_up,
            revision: card.revision + 1,
          })
          .eq("id", id);
        await db.sb
          .from("movement")
          .insert({ application_id: id, stage: input.stage });
      }
    } else if (input.action === "remind") {
      const date = input.date;
      requireThat(
        card.stage !== "closed",
        "Reopen this card before scheduling a follow-up.",
      );
      requireThat(
        date === null ||
          (typeof date === "string" &&
            /^\d{4}-\d{2}-\d{2}$/.test(date) &&
            Number.isFinite(Date.parse(date)) &&
            new Date(date).toISOString().slice(0, 10) === date),
        "Choose a valid follow-up date.",
      );
      await db.sb
        .from("application")
        .update({ follow_up: date, revision: card.revision + 1 })
        .eq("id", id);
    } else if (input.action === "project") {
      const { data: proj } = await db.sb
        .from("project")
        .select("id")
        .eq("account_id", db.accountId)
        .eq("profile_id", profileId)
        .eq("id", input.projectId)
        .maybeSingle();
      requireThat(proj, "Unknown project.");
      await db.sb
        .from("application")
        .update({ project_id: input.projectId, revision: card.revision + 1 })
        .eq("id", id);
    } else if (input.action === "generate") {
      const profile = await getProfile(db, profileId);
      const { subject, body } = composeTemplateDraft(card, profile);
      await db.sb
        .from("application")
        .update({
          subject,
          body,
          draft_evidence: card.evidence,
          draft_method: "template",
          revision: card.revision + 1,
        })
        .eq("id", id);
    } else if (input.action === "edit") {
      requireThat(
        card.body && !card.stale,
        "Regenerate the draft using the current evidence first.",
      );
      requireThat(
        typeof input.subject === "string" &&
          input.subject.trim() &&
          input.subject.length <= 200 &&
          !/[\r\n]/.test(input.subject),
        "Enter a single-line subject of up to 200 characters.",
      );
      requireThat(
        typeof input.body === "string" &&
          input.body.trim() &&
          input.body.length <= 10000,
        "Enter a message of up to 10,000 characters.",
      );
      await db.sb
        .from("application")
        .update({
          subject: input.subject.trim(),
          body: input.body.trim(),
          revision: card.revision + 1,
        })
        .eq("id", id);
    } else throw new BoardError("Unknown board action.");
  }
  return id;
}
