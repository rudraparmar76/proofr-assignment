import { createHash, randomUUID } from 'node:crypto';

// Two editorially reviewed pairs for the Phase 2 walkthrough.
const pairs = [
  { companyId: 'coulomb', founderId: 'santanu-mondal', roleId: '', projectId: 'battery-dashboard' },
  { companyId: 'pradrix', founderId: 'rinku-diwakar', roleId: 'full-stack', projectId: 'payments-reconciliation' }
];
export const stages = ['shortlist', 'preparing', 'applied', 'conversation', 'closed'];
export const sampleId = 'sample-riya';
export class BoardError extends Error {}
function requireThat(condition, message) {
  if (!condition) throw new BoardError(message);
}
export function digest(...values) {
  return createHash('sha256').update(JSON.stringify(values)).digest('hex');
}

export function opportunity(catalog, companyId) {
  const pair = pairs.find(p => p.companyId === companyId);
  requireThat(pair, 'Choose an available opportunity.');
  const company = catalog.prepare(`SELECT c.name AS company, c.product, s.url AS source, f.name AS founder,
    f.role AS founderRole, f.background AS background, fs.url AS founderSource FROM company c JOIN founder f ON f.company_id=c.id
    JOIN source s ON s.company_id=c.id AND s.key=c.product_source
    JOIN source fs ON fs.company_id=f.company_id AND fs.key=f.source WHERE c.id=? AND f.id=?`).get(companyId, pair.founderId);
  requireThat(company, 'The catalog no longer contains this person.');
  const role = catalog.prepare(`SELECT title,conditions,location,track,work_mode,display_status,url
    FROM internship_review WHERE company_id=? AND id=?`).get(companyId, pair.roleId);
  const route = catalog.prepare(`SELECT destination,purpose FROM contact_route WHERE company_id=?
    AND (opportunity_id=? OR (?='' AND kind='careers_page')) ORDER BY rowid LIMIT 1`).get(companyId, pair.roleId, pair.roleId);
  return { ...pair, ...company, role: role ?? null, route: route ?? null,
    eligible: !pair.roleId || (role?.display_status === 'Open internship listed' && role.track === 'engineering' && role.work_mode === 'remote' && role.location === 'India') };
}

export function cardDetails(db, catalog, id) {
  const row = db.prepare('SELECT * FROM application WHERE id=? AND profile_id=?').get(id, sampleId);
  requireThat(row, 'Application not found.');
  const match = opportunity(catalog, row.company_id);
  const project = db.prepare('SELECT id,name,contribution FROM project WHERE profile_id=? AND id=?').get(sampleId, row.project_id);
  const evidence = digest(project, match);
  return { ...row, match, project, evidence, stale: !!row.body && row.draft_evidence !== evidence,
    deliveries: db.prepare('SELECT * FROM delivery WHERE application_id=? ORDER BY rowid DESC').all(id),
    moves: db.prepare('SELECT stage,created_at FROM movement WHERE application_id=? ORDER BY id DESC').all(id) };
}

export function readBoard(db, catalog) {
  return { opportunities: pairs.map(p => opportunity(catalog, p.companyId)).filter(p => p.eligible),
    projects: db.prepare('SELECT id,name,contribution FROM project WHERE profile_id=? ORDER BY rowid').all(sampleId),
    cards: db.prepare('SELECT id FROM application WHERE profile_id=? ORDER BY rowid DESC').all(sampleId)
      .map(({ id }) => cardDetails(db, catalog, id)) };
}

export function updateBoard(db, catalog, input) {
  db.exec('BEGIN IMMEDIATE');
  try {
    let id = input.id;
    if (input.action === 'add') {
      const pair = opportunity(catalog, input.companyId);
      requireThat(pair.eligible, 'This listing needs another review.');
      const existing = db.prepare('SELECT id FROM application WHERE profile_id=? AND company_id=? AND founder_id=? AND role_id=?')
        .get(sampleId, pair.companyId, pair.founderId, pair.roleId);
      id = existing?.id ?? randomUUID();
      if (!existing) {
        db.prepare('INSERT INTO application(id,profile_id,project_id,company_id,founder_id,role_id) VALUES (?,?,?,?,?,?)')
          .run(id, sampleId, pair.projectId, pair.companyId, pair.founderId, pair.roleId);
        db.prepare('INSERT INTO movement(application_id,stage) VALUES (?,?)').run(id, 'shortlist');
      }
    } else {
      const card = cardDetails(db, catalog, id);
      requireThat(input.revision === card.revision, 'This card changed. Reopen it to use the latest version.');
      if (input.action === 'move') {
        requireThat(stages.includes(input.stage), 'Unknown board stage.');
        if (card.stage !== input.stage) {
          db.prepare('UPDATE application SET stage=?,revision=revision+1 WHERE id=?').run(input.stage, id);
          db.prepare('INSERT INTO movement(application_id,stage) VALUES (?,?)').run(id, input.stage);
        }
      } else if (input.action === 'project') {
        requireThat(db.prepare('SELECT 1 FROM project WHERE profile_id=? AND id=?').get(sampleId,input.projectId), 'Unknown project.');
        db.prepare('UPDATE application SET project_id=?,revision=revision+1 WHERE id=?').run(input.projectId, id);
      } else if (input.action === 'generate') {
        const ask = card.role_id ? 'Could I share a short walkthrough of this project alongside my application?' :
          'Would you be open to a short conversation about related engineering work on your team?';
        const subject = card.project.name + ' | ' + card.match.company;
        const body = `Hi ${card.match.founder.split(' ')[0]},\n\nI was interested in your team's work: ${card.match.product}\n\nOne project on my résumé is ${card.project.name}. ${card.project.contribution}\n\n${ask}\n\nRiya`;
        db.prepare('UPDATE application SET subject=?,body=?,draft_evidence=?,revision=revision+1 WHERE id=?')
          .run(subject, body, card.evidence, id);
      } else if (input.action === 'edit') {
        requireThat(card.body && !card.stale, 'Regenerate the draft using the current evidence first.');
        requireThat(typeof input.subject === 'string' && input.subject.trim() && input.subject.length <= 200 &&
          !/[\r\n]/.test(input.subject), 'Enter a single-line subject of up to 200 characters.');
        requireThat(typeof input.body === 'string' && input.body.trim() && input.body.length <= 10000, 'Enter a message of up to 10,000 characters.');
        db.prepare('UPDATE application SET subject=?,body=?,revision=revision+1 WHERE id=?').run(input.subject.trim(),input.body.trim(),id);
      } else throw new BoardError('Unknown board action.');
    }
    db.exec('COMMIT');
    return id;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}
