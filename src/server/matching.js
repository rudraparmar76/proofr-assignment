import { projectsFor } from "./profile.js";
import {
  anyFilters,
  filtersFor,
  inSearch,
  shortlistResults,
} from "../discovery.js";

// Each term group describes one concept. Matches on both sides must come from stored facts.
const domains = [
  ["battery systems", /\b(batter(?:y|ies)|pack telemetry|charge cycles?)\b/i],
  ["payments", /\b(payments?|disbursements?|remittances?)\b/i],
  ["invoicing", /\b(invoic(?:e|es|ing)|reconciliation)\b/i],
  [
    "observability",
    /\b(observability|distributed tracing|application telemetry)\b/i,
  ],
  [
    "healthcare",
    /\b(healthcare|health insurance|medical screening|breast screening)\b/i,
  ],
  ["insurance", /\b(insurance|employee benefits)\b/i],
  ["earth observation", /\b(satellites?|hyperspectral|earth observation)\b/i],
  ["CRM", /\b(crm|sales pipeline|customer conversations)\b/i],
  ["ERP", /\b(erp|enterprise resource planning)\b/i],
  ["ledgers", /\b(ledgers?|bookkeeping)\b/i],
  ["software testing", /\b(regression tests?|api testing|test automation)\b/i],
  ["supply chain", /\b(procurement|inventory|warehouses?|supply chain)\b/i],
  ["video editing", /\b(video edit(?:ing|or)|raw footage|video creation)\b/i],
  ["payroll", /\b(payroll|timekeeping|salary calculation)\b/i],
  [
    "investing",
    /\b(investing|stock trading|options trading|portfolio tracker)\b/i,
  ],
  [
    "learning platforms",
    /\b(exam prep(?:aration)?|education|personalised learning|learning platform|tutor)\b/i,
  ],
  ["voice systems", /\b(voice ai|voice assistants?|call orchestration)\b/i],
  [
    "search & retrieval",
    /\b(semantic search|vector search|full[- ]text search|fts5|bm25|faiss|rag|retrieval|document search|desktop search|ocr)\b/i,
  ],
  [
    "mobile apps",
    /\b(mobile app(?:lication)?s?|flutter|react native|ios|android|cross[- ]platform)\b/i,
  ],
  [
    "developer tools",
    /\b(developer tools?|devtools|cli|sdk|api gateway|versioning|diffing|code review|ci\/cd)\b/i,
  ],
  [
    "cloud & devops",
    /\b(docker|kubernetes|devops|deployment|cloud infrastructure|serverless)\b/i,
  ],
  [
    "security & privacy",
    /\b(privacy[- ]first|encryption|sha[- ]256|authentication|access control|role[- ]based|ipfs)\b/i,
  ],
  [
    "AI systems",
    /\b(ai|machine learning|artificial intelligence|llm|embeddings?)\b/i,
  ],
];
const skills = [
  ["TypeScript / JavaScript", /\b(typescript|javascript)\b/i],
  ["API development", /\bapis?\b/i],
  ["frontend", /\b(frontend|front-end|react)\b/i],
  ["backend", /\b(back-?end|fastapi|express)\b/i],
  ["Python", /\bpython\b/i],
  ["React / Next.js", /\b(react(?:\.js)?|next\.js|nextjs|vite|tailwind)\b/i],
  ["Node.js / FastAPI", /\b(node\.js|nodejs|express(?:\.js)?|fastapi)\b/i],
  [
    "Databases",
    /\b(postgresql|postgres|mongodb|mysql|sqlite|supabase|firestore|firebase)\b/i,
  ],
  ["Mobile / Flutter", /\b(flutter|dart|react native|android|ios)\b/i],
  ["Docker / DevOps", /\b(docker|kubernetes|devops|vercel)\b/i],
  ["user research", /\b(usability testing|user research)\b/i],
  ["SQL", /\bsql\b/i],
  ["content production", /\b(youtube|content production|video publishing)\b/i],
  ["open source", /\bopen[ -]source\b/i],
  ["data science", /\b(data science|predictive analytics|tensorflow)\b/i],
  ["marketing", /\b(marketing|campaigns?)\b/i],
  ["operations", /\boperations\b/i],
  ["partnerships", /\bpartnerships?\b/i],
  ["AI development", /\b(ai|machine learning|embeddings?|tensorflow)\b/i],
];
function shared(groups, a, b) {
  return groups.find(([, pattern]) => pattern.test(a) && pattern.test(b));
}
export function roleFits(role, p, projects) {
  if (!role || role.display_status !== "Open internship listed") return false;
  if (
    projects &&
    /typescript or javascript project required/i.test(role.conditions) &&
    !projects.some((project) =>
      /\b(typescript|javascript)\b/i.test(
        project.name + " " + project.contribution,
      ),
    )
  )
    return false;
  return inSearch({ role }, filtersFor(p));
}

export function loadCatalog(catalog) {
  const founders = catalog
    .prepare(
      `SELECT c.id AS companyId,c.name AS company,c.product,c.theme,
    s.url AS source,s.reviewed_on AS reviewed,f.id AS founderId,f.name AS founder,f.role AS founderRole,
    f.background,fs.url AS founderSource,fs.reviewed_on AS founderReviewed FROM company c
    JOIN founder f ON f.company_id=c.id JOIN source s ON s.company_id=c.id AND s.key=c.product_source
    JOIN source fs ON fs.company_id=c.id AND fs.key=f.source`,
    )
    .all();
  const roles = catalog
    .prepare("SELECT * FROM internship_review ORDER BY company_id,id")
    .all();
  const routes = catalog
    .prepare("SELECT * FROM contact_route ORDER BY rowid")
    .all();
  const sources = catalog.prepare("SELECT * FROM source").all();
  const india = catalog
    .prepare("SELECT id,india_operations,india_source FROM company")
    .all();
  const mx = catalog
    .prepare("SELECT domain,checked_on FROM mail_domain_check")
    .all();
  return { founders, roles, routes, sources, india, mx };
}

export function describe(data, f, role, p) {
  const routes = data.routes.filter((r) => r.company_id === f.companyId);
  const general = routes.filter((r) => !r.opportunity_id);
  const route = role
    ? routes.find((r) => r.opportunity_id === role.id)
    : general.find((r) => r.founder_id === f.founderId) ||
      general.find((r) => r.kind === "hiring_email") ||
      general.find((r) => r.kind === "application_page") ||
      general.find((r) => r.kind === "careers_page");
  const company = data.india.find((row) => row.id === f.companyId);
  const source = (key) =>
    data.sources.find((s) => s.company_id === f.companyId && s.key === key);
  const domain = route?.destination.split("@")[1];
  const trust = {
    india: company.india_operations,
    indiaSource: source(company.india_source),
    routeSource: source(route?.source),
    mxDate: data.mx.find((row) => row.domain === domain)?.checked_on,
  };
  const researched = data.roles.filter((r) => r.company_id === f.companyId);
  return {
    ...f,
    trust,
    role: role || null,
    roleId: role?.id || "",
    route: route || null,
    eligible: !role || roleFits(role, p),
    hiringNote: researched.length
      ? researched.map((r) => r.title + " · " + r.display_status).join(" / ")
      : "No internship listing found in our sample.",
  };
}
export function fit(match, project, p) {
  const work = project.name + " " + project.contribution;
  const company = match.product;
  const role = match.role ? match.role.title + " " + match.role.conditions : "";
  const problem = shared(domains, work, company);
  const companySkill = shared(skills, work, company);
  const roleSkill = shared(skills, work, role);
  const interest = shared([...domains, ...skills], p.interests, company);
  const signal = problem || companySkill || roleSkill || interest;
  if (!signal)
    return {
      score: 0,
      reason: "No documented overlap for this project.",
      candidateFact: project.contribution,
      evidenceUrl: match.source,
      founderPoint: false,
    };
  const score = problem ? 3 : companySkill || roleSkill ? 2 : 1;
  const linked = score === 1 ? p.interests : work;
  const remit = shared([...domains, ...skills], linked, match.background);
  const roleEvidence = !problem && !companySkill && !!roleSkill;
  return {
    score: score + Number(!!remit),
    reason:
      (score === 3
        ? "Project overlap"
        : score === 2
          ? "Demonstrated skill"
          : "Confirmed interest") +
      " · " +
      signal[0],
    candidateFact: score === 1 ? p.interests : project.contribution,
    evidenceUrl: roleEvidence ? match.role.url : match.source,
    companyFact: roleEvidence ? match.role.conditions : match.product,
    founderPoint: !!remit,
  };
}
function order(a, b) {
  return (
    b.score - a.score ||
    b.evidenceDate.localeCompare(a.evidenceDate) ||
    a.companyId.localeCompare(b.companyId) ||
    a.founderId.localeCompare(b.founderId) ||
    a.roleId.localeCompare(b.roleId) ||
    a.projectId.localeCompare(b.projectId)
  );
}
export function discoveryPool(db, catalog, p) {
  const data = loadCatalog(catalog),
    projects = projectsFor(db, p.id);
  const ranked = { listed: [], explore: [], catalog: [] };
  for (const f of data.founders) {
    for (const role of [
      null,
      ...data.roles.filter((r) => r.company_id === f.companyId),
    ]) {
      const match = describe(data, f, role, p);
      const options = projects.map((project) => ({
        ...fit(match, project, p),
        projectId: project.id,
      }));
      const best = options.sort(
        (a, b) => b.score - a.score || a.projectId.localeCompare(b.projectId),
      )[0];
      if (!best) continue;
      const evidenceDate = [
        match.reviewed,
        match.founderReviewed,
        role?.reviewed_on || match.reviewed,
      ].sort()[0];
      const entry = { ...match, ...best, evidenceDate, options };
      if (role) ranked.catalog.push(entry);
      if (
        best.score &&
        (!role ||
          roleFits(role, { ...p, ...anyFilters, paid_only: false }, projects))
      )
        ranked[role ? "listed" : "explore"].push(entry);
    }
  }
  for (const mode of Object.keys(ranked)) {
    ranked[mode].sort(order);
  }
  return ranked;
}
export function recommendations(
  db,
  catalog,
  p,
  filters = filtersFor(p),
  pool = discoveryPool(db, catalog, p),
) {
  return {
    listed: shortlistResults(pool.listed, filters),
    explore: shortlistResults(pool.explore, filters),
  };
}
