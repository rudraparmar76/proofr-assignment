import { openCatalog } from "../src/server/storage.ts";
import { getSupabaseAdmin } from "../src/server/supabase.js";
import seed from "../data/startups.json" with { type: "json" };

// Read-only preflight. Validate private column access without retrieving rows.
async function check() {
  const sb = getSupabaseAdmin();
  const schema = {
    account: "id,email,salt,verifier,legacy",
    session: "digest,account_id,expires",
    auth_window: "bucket,until_ms,attempts",
    profile: "account_id,id,portfolio_url,version",
    project: "account_id,profile_id,id,original",
    application: "account_id,id,revision,search_preferences,draft_method,follow_up",
    movement: "application_id,stage",
    delivery: "application_id,eml_content,message_id",
    match_review: "account_id,profile_id,id",
    composition: "application_id,cache_key,plan",
  };
  for (const [table, columns] of Object.entries(schema)) {
    const { error } = await sb.from(table).select(columns, { head: true }).limit(0);
    if (error) throw Error("Cannot access " + table + " (" + (error.code || "connection error") + "). Check Supabase credentials and schema.");
  }
  const catalog = await openCatalog();
  const counts = {
    companies: catalog.india.length,
    founders: catalog.founders.length,
    opportunities: catalog.roles.length,
    contact_routes: catalog.routes.length,
    sources: catalog.sources.length,
    mail_domain_checks: catalog.mx.length,
  };
  console.log("Supabase catalog", counts);
  for (const [key, actual] of Object.entries(counts)) {
    const expected = seed[key]?.length ??
      seed.companies.reduce((n, company) => n + (company[key]?.length || 0), 0);
    if (expected !== actual)
      throw Error(key + " count differs from the seed (" + expected + "). Review the catalog before deployment.");
  }
  console.log("Schema accessible and catalog counts match. No records changed.");
}

check().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
