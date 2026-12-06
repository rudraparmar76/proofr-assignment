import { getSupabaseAdmin } from "./supabase.js";

export type RuntimeHandle = {
  sb: ReturnType<typeof getSupabaseAdmin>;
  accountId: string;
  close: () => void;
};

export type CatalogData = {
  founders: any[];
  roles: any[];
  routes: any[];
  sources: any[];
  india: any[];
  mx: any[];
  catalogRoles: any[];
  close: () => void;
};

export async function openCatalog(): Promise<CatalogData> {
  const sb = getSupabaseAdmin();
  const [
    { data: companies, error: cErr },
    { data: sources, error: sErr },
    { data: foundersRows, error: fErr },
    { data: roles, error: rErr },
    { data: routes, error: rtErr },
    { data: mx, error: mxErr },
  ] = await Promise.all([
    sb.from("company").select("*"),
    sb.from("source").select("*"),
    sb.from("founder").select("*"),
    sb.from("internship_review").select("*").order("company_id").order("id"),
    sb.from("contact_route").select("*"),
    sb.from("mail_domain_check").select("domain,checked_on"),
  ]);

  for (const err of [cErr, sErr, fErr, rErr, rtErr, mxErr]) {
    if (err) throw new Error(`Catalog load failed: ${err.message}`);
  }

  const companyMap = new Map((companies || []).map((c) => [c.id, c]));
  const sourceMap = new Map(
    (sources || []).map((s) => [`${s.company_id}:${s.key}`, s]),
  );

  const founders = (foundersRows || []).flatMap((f) => {
    const c = companyMap.get(f.company_id);
    if (!c) return [];
    const prodSrc = sourceMap.get(`${c.id}:${c.product_source}`);
    const fSrc = sourceMap.get(`${c.id}:${f.source}`);
    if (!prodSrc || !fSrc) return [];
    return [
      {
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
      },
    ];
  });

  const catalogRoles = (roles || [])
    .map((r) => {
      const c = companyMap.get(r.company_id);
      return {
        company: c?.name || r.company_id,
        title: r.title,
        track: r.track,
        work_mode: r.work_mode,
        location: r.location,
        conditions: r.conditions,
        display_status: r.display_status,
        url: r.url,
      };
    })
    .sort(
      (a, b) =>
        a.company.localeCompare(b.company) || a.title.localeCompare(b.title),
    );

  return {
    founders,
    roles: roles || [],
    routes: routes || [],
    sources: sources || [],
    india: (companies || []).map((c) => ({
      id: c.id,
      india_operations: c.india_operations,
      india_source: c.india_source,
    })),
    mx: mx || [],
    catalogRoles,
    close: () => {},
  };
}

export function openRuntime(accountId: string): RuntimeHandle {
  return {
    sb: getSupabaseAdmin(),
    accountId,
    close: () => {},
  };
}

export type SampleProfile = {
  id: string;
  name: string;
  track: string;
  location: string;
  work_mode?: string;
  workMode?: string;
  projects: { id: string; name: string; contribution: string }[];
};

export async function seedSample(db: RuntimeHandle, sample: SampleProfile) {
  const { error: pErr } = await db.sb.from("profile").upsert(
    {
      account_id: db.accountId,
      id: sample.id,
      name: sample.name,
      is_sample: true,
      track: sample.track,
      location: sample.location,
      work_mode: sample.work_mode || sample.workMode || "any",
    },
    { onConflict: "account_id,id", ignoreDuplicates: true },
  );
  if (pErr) throw new Error(pErr.message);

  const projects = sample.projects.map((p) => ({
    account_id: db.accountId,
    profile_id: sample.id,
    id: p.id,
    name: p.name,
    original: p.contribution,
    contribution: p.contribution,
  }));
  if (projects.length) {
    const { error: prErr } = await db.sb.from("project").upsert(projects, {
      onConflict: "account_id,profile_id,id",
      ignoreDuplicates: true,
    });
    if (prErr) throw new Error(prErr.message);
  }
}
