import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { getSupabaseAdmin } from "../src/server/supabase.js";

async function main() {
  const raw = await readFile(join(process.cwd(), "data", "startups.json"), "utf8");
  const seed = JSON.parse(raw);
  const sb = getSupabaseAdmin();

  const companies = [];
  const sources = [];
  const founders = [];
  const opportunities = [];
  const routes = [];
  const mxChecks = [];

  for (const c of seed.companies || []) {
    companies.push({
      id: c.id,
      name: c.name,
      domain: c.domain,
      theme: c.theme,
      product: c.product,
      product_source: c.product_source,
      india_operations: c.india_operations,
      india_source: c.india_source,
      curation_reason: c.curation_reason,
      research_note: c.research_note,
    });
    for (const s of c.sources || []) {
      sources.push({
        company_id: c.id,
        key: s.key,
        url: s.url,
        locator: s.locator,
        reviewed_on: s.reviewed_on,
      });
    }
    for (const f of c.founders || []) {
      founders.push({
        company_id: c.id,
        id: f.id,
        name: f.name,
        role: f.role,
        background: f.background,
        source: f.source,
      });
    }
    for (const o of c.opportunities || []) {
      opportunities.push({
        company_id: c.id,
        id: o.id,
        title: o.title,
        status: o.status,
        work_mode: o.work_mode,
        location: o.location,
        conditions: o.conditions,
        source: o.source,
        track: o.track,
        closes_on: o.closes_on || null,
      });
    }
    for (const r of c.contact_routes || []) {
      routes.push({
        company_id: c.id,
        kind: r.kind,
        source: r.source,
        destination: r.destination,
        purpose: r.purpose,
        founder_id: r.founder_id || null,
        opportunity_id: r.opportunity_id || null,
      });
    }
  }

  for (const mx of seed.mail_domain_checks || []) {
    mxChecks.push({
      domain: mx.domain,
      checked_on: mx.checked_on,
      method: mx.method,
      exchanges_json: mx.exchanges || [],
    });
  }

  const upsert = async (table, rows, onConflict) => {
    if (!rows.length) return;
    const { error } = await sb.from(table).upsert(rows, { onConflict });
    if (error) throw new Error(`${table}: ${error.message}`);
  };

  await upsert("company", companies, "id");
  await upsert("source", sources, "company_id,key");
  await upsert("founder", founders, "company_id,id");
  await upsert("opportunity", opportunities, "company_id,id");
  if (routes.length) {
    const { error } = await sb.from("contact_route").insert(routes);
    if (error && !/duplicate key/i.test(error.message)) {
      throw new Error(`contact_route: ${error.message}`);
    }
  }
  await upsert("mail_domain_check", mxChecks, "domain");

  console.log(
    `Seeded ${companies.length} companies, ${founders.length} founders, ${opportunities.length} opportunities, ${routes.length} routes.`,
  );
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});

