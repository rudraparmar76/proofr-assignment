import { projectsFor } from './profile.js';

// Each term group describes one concept. Matches on both sides must come from stored facts.
const domains = [
  ['battery systems',/\b(batter(?:y|ies)|pack telemetry|charge cycles?)\b/i],
  ['payments',/\b(payments?|disbursements?|remittances?)\b/i],
  ['invoicing',/\b(invoic(?:e|es|ing)|reconciliation)\b/i],
  ['observability',/\b(observability|distributed tracing|application telemetry)\b/i],
  ['healthcare',/\b(healthcare|health insurance|medical screening|breast screening)\b/i],
  ['insurance',/\b(insurance|employee benefits)\b/i],
  ['earth observation',/\b(satellites?|hyperspectral|earth observation)\b/i],
  ['CRM',/\b(crm|sales pipeline|customer conversations)\b/i],
  ['ERP',/\b(erp|enterprise resource planning)\b/i],
  ['ledgers',/\b(ledgers?|bookkeeping)\b/i],
  ['software testing',/\b(regression tests?|api testing|test automation)\b/i],
  ['AI systems',/\b(ai|machine learning|artificial intelligence)\b/i]
];
const skills = [
  ['TypeScript / JavaScript',/\b(typescript|javascript)\b/i],['API development',/\bapis?\b/i],
  ['frontend',/\b(frontend|front-end|react)\b/i],['backend',/\b(back-?end)\b/i],
  ['open source',/\bopen[ -]source\b/i],['data science',/\b(data science|predictive analytics)\b/i],
  ['marketing',/\b(marketing|campaigns?)\b/i],['operations',/\boperations\b/i],
  ['partnerships',/\bpartnerships?\b/i],['AI development',/\b(ai|machine learning)\b/i]
];
function shared(groups,a,b){return groups.find(([,pattern])=>pattern.test(a) && pattern.test(b));}
const indiaCities = ['mumbai','chennai','bengaluru','bangalore','jalandhar'];
export function roleFits(role,p,projects) {
  if(!role || role.display_status!=='Open internship listed' || role.track!==p.track) return false;
  if(projects && /typescript or javascript project required/i.test(role.conditions) &&
     !projects.some(project=>/\b(typescript|javascript)\b/i.test(project.name+' '+project.contribution))) return false;
  if(p.work_mode!=='any' && p.work_mode!==role.work_mode) return false;
  if(p.paid_only && !/\b(paid|stipend)\b/i.test(role.conditions)) return false;
  const area=p.location.trim().toLowerCase().replace('bangalore','bengaluru');
  const where=role.location.toLowerCase().replace('bangalore','bengaluru');
  if(!area) return true;
  if(role.work_mode==='remote' && /unspecified|unknown/.test(where)) return false;
  if(where===area || /worldwide|global remote/.test(where)) return true;
  if(area==='india' && role.work_mode!=='remote') return indiaCities.some(city=>where.includes(city));
  return indiaCities.includes(area) && role.work_mode==='remote' && where==='india';
}

export function loadCatalog(catalog) {
  const founders=catalog.prepare(`SELECT c.id AS companyId,c.name AS company,c.product,c.theme,
    s.url AS source,s.reviewed_on AS reviewed,f.id AS founderId,f.name AS founder,f.role AS founderRole,
    f.background,fs.url AS founderSource,fs.reviewed_on AS founderReviewed FROM company c
    JOIN founder f ON f.company_id=c.id JOIN source s ON s.company_id=c.id AND s.key=c.product_source
    JOIN source fs ON fs.company_id=c.id AND fs.key=f.source`).all();
  const roles=catalog.prepare('SELECT * FROM internship_review ORDER BY company_id,id').all();
  const routes=catalog.prepare('SELECT * FROM contact_route ORDER BY rowid').all();
  return {founders,roles,routes};
}

export function describe(data,f,role,p) {
  const routes=data.routes.filter(r=>r.company_id===f.companyId);
  const route=role ? routes.find(r=>r.opportunity_id===role.id) :
    routes.find(r=>r.founder_id===f.founderId) || routes.find(r=>!r.opportunity_id && ['hiring_email','application_page','careers_page'].includes(r.kind));
  const researched=data.roles.filter(r=>r.company_id===f.companyId);
  return {...f,role:role||null,roleId:role?.id||'',route:route||null,eligible:!role || roleFits(role,p),
    hiringNote:researched.length ? researched.map(r=>r.title+' · '+r.display_status).join(' / ') : 'No internship listing found in our sample.'};
}
export function fit(match,project,p) {
  const work=project.name+' '+project.contribution;
  const company=match.product;
  const role=match.role ? match.role.title+' '+match.role.conditions : '';
  const problem=shared(domains,work,company);
  const companySkill=shared(skills,work,company);
  const roleSkill=shared(skills,work,role);
  const interest=shared([...domains,...skills],p.interests,company);
  const signal=problem || companySkill || roleSkill || interest;
  if(!signal) return {score:0,reason:'No documented overlap for this project.',candidateFact:project.contribution,evidenceUrl:match.source,founderPoint:false};
  const score=problem?3:(companySkill || roleSkill)?2:1;
  const linked=score===1?p.interests:work;
  const remit=shared([...domains,...skills],linked,match.background);
  const roleEvidence=!problem && !companySkill && !!roleSkill;
  return {score:score+Number(!!remit),reason:(score===3?'Project overlap':score===2?'Demonstrated skill':'Confirmed interest')+' · '+signal[0],
    candidateFact:score===1?p.interests:project.contribution,evidenceUrl:roleEvidence?match.role.url:match.source,
    companyFact:roleEvidence?match.role.conditions:match.product,founderPoint:!!remit};
}
function order(a,b) {
  return b.score-a.score || b.evidenceDate.localeCompare(a.evidenceDate) ||
    a.companyId.localeCompare(b.companyId) || a.founderId.localeCompare(b.founderId) ||
    a.roleId.localeCompare(b.roleId) || a.projectId.localeCompare(b.projectId);
}
export function recommendations(db,catalog,p) {
  const data=loadCatalog(catalog), projects=projectsFor(db,p.id);
  const ranked={listed:[],explore:[]};
  for(const f of data.founders){
    const eligible=data.roles.filter(r=>r.company_id===f.companyId && roleFits(r,p,projects));
    for(const role of [null,...eligible]){
      const match=describe(data,f,role,p);
      const options=projects.map(project=>({...fit(match,project,p),projectId:project.id}));
      for(const option of options.filter(o=>o.score>0)){
        const evidenceDate=[match.reviewed,match.founderReviewed,role?.reviewed_on||match.reviewed].sort()[0];
        ranked[role?'listed':'explore'].push({...match,...option,evidenceDate,options});
      }
    }
  }
  for(const mode of Object.keys(ranked)){
    const seen=new Set();
    ranked[mode]=ranked[mode].sort(order).filter(r=>!seen.has(r.companyId) && seen.add(r.companyId)).slice(0,3);
  }
  return ranked;
}
