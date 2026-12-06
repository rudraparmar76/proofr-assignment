import { readFileSync } from "node:fs";
import { join } from "node:path";

const UNIQUE_KEYS = {
  profile: ["account_id", "id"],
  project: ["account_id", "profile_id", "id"],
  application: ["id"],
  delivery: ["id"],
  match_review: ["id"],
  composition: ["application_id", "cache_key"],
};

const DEFAULTS = {
  profile: () => ({
    education: "",
    employers: "",
    skills: "",
    interests: "",
    goal: "Discuss relevant work",
    paid_only: false,
    version: 1,
    portfolio_url: "",
  }),
  application: () => ({
    stage: "shortlist",
    revision: 1,
    subject: null,
    body: null,
    draft_evidence: null,
    draft_method: "template",
    search_preferences: {},
    follow_up: null,
    created_at: new Date().toISOString(),
  }),
  movement: () => ({
    created_at: new Date().toISOString(),
  }),
  delivery: () => ({
    reconciliation: null,
    eml_content: null,
    created_at: new Date().toISOString(),
  }),
};

export function createMockRuntime(accountId = "test-account-id") {
  const tables = {
    profile: [],
    project: [],
    application: [],
    movement: [],
    delivery: [],
    match_review: [],
    composition: [],
  };
  let seq = 1;

  const sb = {
    from(table) {
      let mode = "select";
      let payload = null;
      let options = {};
      const filters = [];
      let orderBy = null;
      let limitN = null;

      const matches = (row) =>
        filters.every(({ op, col, val }) => {
          if (op === "eq") return row[col] === val;
          if (op === "neq") return row[col] !== val;
          if (op === "gt") return row[col] > val;
          if (op === "lte") return row[col] <= val;
          if (op === "in") return val.includes(row[col]);
          return true;
        });

      const keyMatch = (a, b, cols) => cols.every((c) => a[c] === b[c]);

      const exec = async () => {
        const rows = tables[table] || [];
        if (mode === "select") {
          let out = rows.filter(matches).map((r) => ({ ...r }));
          if (orderBy) {
            const { col, asc } = orderBy;
            if (!asc) out.reverse();
            out.sort((a, b) => {
              const cmp =
                a[col] < b[col] ? -1 : a[col] > b[col] ? 1 : 0;
              return asc ? cmp : -cmp;
            });
          }
          if (limitN !== null) out = out.slice(0, limitN);
          return { data: out, error: null };
        }
        if (mode === "insert") {
          const items = Array.isArray(payload) ? payload : [payload];
          const keys = UNIQUE_KEYS[table] || [];
          for (const item of items) {
            const row = { ...(DEFAULTS[table]?.() || {}), ...item };
            if (table === "movement" && row.id === undefined) row.id = seq++;
            if (keys.length && rows.some((r) => keyMatch(r, row, keys))) {
              return {
                data: null,
                error: { code: "23505", message: "duplicate key value violates unique constraint" },
              };
            }
            if (
              table === "delivery" &&
              row.status !== "failed" &&
              rows.some(
                (r) =>
                  r.status !== "failed" &&
                  r.application_id === row.application_id &&
                  r.draft_hash === row.draft_hash &&
                  r.mode === row.mode,
              )
            ) {
              return {
                data: null,
                error: { code: "23505", message: "duplicate key value violates unique constraint one_dispatch" },
              };
            }
            rows.push(row);
          }
          return { data: items, error: null };
        }
        if (mode === "upsert") {
          const items = Array.isArray(payload) ? payload : [payload];
          const conflictCols = (options.onConflict || "")
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean);
          for (const item of items) {
            const idx = conflictCols.length
              ? rows.findIndex((r) => keyMatch(r, item, conflictCols))
              : -1;
            if (idx >= 0) {
              if (!options.ignoreDuplicates) {
                rows[idx] = { ...rows[idx], ...item };
              }
            } else {
              rows.push({ ...(DEFAULTS[table]?.() || {}), ...item });
            }
          }
          return { data: items, error: null };
        }
        if (mode === "update") {
          for (let i = 0; i < rows.length; i++) {
            if (matches(rows[i])) rows[i] = { ...rows[i], ...payload };
          }
          return { data: null, error: null };
        }
        if (mode === "delete") {
          tables[table] = rows.filter((r) => !matches(r));
          return { data: null, error: null };
        }
        return { data: null, error: null };
      };

      const builder = {
        select() {
          if (mode === "select") mode = "select";
          return builder;
        },
        insert(data) {
          mode = "insert";
          payload = data;
          return builder;
        },
        upsert(data, opts = {}) {
          mode = "upsert";
          payload = data;
          options = opts;
          return builder;
        },
        update(data) {
          mode = "update";
          payload = data;
          return builder;
        },
        delete() {
          mode = "delete";
          return builder;
        },
        eq(col, val) {
          filters.push({ op: "eq", col, val });
          return builder;
        },
        neq(col, val) {
          filters.push({ op: "neq", col, val });
          return builder;
        },
        gt(col, val) {
          filters.push({ op: "gt", col, val });
          return builder;
        },
        lte(col, val) {
          filters.push({ op: "lte", col, val });
          return builder;
        },
        in(col, val) {
          filters.push({ op: "in", col, val });
          return builder;
        },
        order(col, opts = {}) {
          orderBy = { col, asc: opts.ascending !== false };
          return builder;
        },
        limit(n) {
          limitN = n;
          return builder;
        },
        async maybeSingle() {
          const res = await exec();
          return { data: res.data?.[0] || null, error: res.error };
        },
        then(resolve, reject) {
          return exec().then(resolve, reject);
        },
      };
      return builder;
    },
  };

  return { sb, accountId, tables, close: () => {} };
}

export function loadSeedCatalog() {
  const seed = JSON.parse(
    readFileSync(join(process.cwd(), "data", "startups.json"), "utf8"),
  );
  const founders = [];
  const roles = [];
  const routes = [];
  const sources = [];
  const india = [];
  const catalogRoles = [];
  const mx = (seed.mail_domain_checks || []).map((m) => ({
    domain: m.domain,
    checked_on: m.checked_on,
  }));

  for (const c of seed.companies || []) {
    india.push({
      id: c.id,
      india_operations: c.india_operations,
      india_source: c.india_source,
    });
    const srcMap = new Map();
    for (const s of c.sources || []) {
      const row = { company_id: c.id, ...s };
      sources.push(row);
      srcMap.set(s.key, row);
    }
    const prodSrc = srcMap.get(c.product_source);
    for (const f of c.founders || []) {
      const fSrc = srcMap.get(f.source);
      founders.push({
        companyId: c.id,
        company: c.name,
        product: c.product,
        theme: c.theme,
        source: prodSrc.url,
        reviewed: prodSrc.reviewed_on,
        founderId: f.id,
        founder: f.name,
        founderRole: f.role,
        background: f.background,
        founderSource: fSrc.url,
        founderReviewed: fSrc.reviewed_on,
      });
    }
    for (const o of c.opportunities || []) {
      const oSrc = srcMap.get(o.source);
      const display_status =
        o.status === "closed"
          ? "Listing closed"
          : "Open internship listed";
      const row = {
        company_id: c.id,
        ...o,
        url: oSrc.url,
        reviewed_on: oSrc.reviewed_on,
        display_status,
      };
      roles.push(row);
      catalogRoles.push({
        company: c.name,
        title: o.title,
        track: o.track,
        work_mode: o.work_mode,
        location: o.location,
        conditions: o.conditions,
        display_status,
        url: oSrc.url,
      });
    }
    for (const r of c.contact_routes || []) {
      routes.push({ company_id: c.id, ...r });
    }
  }
  return {
    founders,
    roles,
    routes,
    sources,
    india,
    mx,
    catalogRoles,
    close: () => {},
  };
}
