import { createHash, randomUUID } from 'node:crypto';

import { BoardError, projectsFor, sampleId } from './profile.js';
import { describe, fit, loadCatalog, recommendations, roleFits } from './matching.js';
export { BoardError, sampleId };
export const stages = ['shortlist', 'preparing', 'applied', 'conversation', 'closed'];
function requireThat(condition, message) {
  if (!condition) throw new BoardError(message);
}
export function digest(...values) {
  return createHash('sha256').update(JSON.stringify(values)).digest('hex');
}

function getProfile(db,id) {
  const profile=db.prepare('SELECT * FROM profile WHERE id=?').get(id);
  requireThat(profile,'Confirm your profile before opening matches.');
  return profile;
}
export function cardDetails(db,catalog,id,profileId=sampleId) {
  const row=db.prepare('SELECT * FROM application WHERE id=? AND profile_id=?').get(id,profileId);
  requireThat(row,'Application not found.');
  const p=getProfile(db,profileId);
  const data=loadCatalog(catalog);
  const founder=data.founders.find(f=>f.companyId===row.company_id && f.founderId===row.founder_id);
  requireThat(founder,'This founder is missing from the catalog.');
  const role=data.roles.find(r=>r.company_id===row.company_id && r.id===row.role_id);
  const match=describe(data,founder,role,p);
  const projects=projectsFor(db,profileId);
  if(row.role_id) match.eligible=roleFits(role,p,projects);
  const project=projects.find(r=>r.id===row.project_id);
  Object.assign(match,fit(match,project,p));
  const evidence=digest(project,match,p.name,p.goal);
  return { ...row,match,project,evidence,stale:!!row.body && row.draft_evidence!==evidence,
    deliveries:db.prepare('SELECT * FROM delivery WHERE application_id=? ORDER BY rowid DESC').all(id),
    moves:db.prepare('SELECT stage,created_at FROM movement WHERE application_id=? ORDER BY id DESC').all(id) };
}
export function readBoard(db,catalog,profileId=sampleId) {
  const profile=getProfile(db,profileId);
  const results=recommendations(db,catalog,profile);
  const catalogRoles=catalog.prepare(`SELECT c.name AS company,r.title,r.track,r.work_mode,r.location,r.conditions,r.display_status,r.url
    FROM internship_review r JOIN company c ON c.id=r.company_id ORDER BY c.name,r.title`).all();
  return {profile,results,catalogRoles,hasPersonal:!!db.prepare("SELECT 1 FROM profile WHERE id='personal'").get(),
    projects:projectsFor(db,profileId),
    cards:db.prepare('SELECT id FROM application WHERE profile_id=? ORDER BY rowid DESC').all(profileId)
      .map(({id})=>cardDetails(db,catalog,id,profileId))};
}

export function updateBoard(db, catalog, input,profileId=sampleId) {
  db.exec('BEGIN IMMEDIATE');
  try {
    let id = input.id;
    if (input.action === 'add') {
      const results=recommendations(db,catalog,getProfile(db,profileId));
      const pair=[...results.listed,...results.explore].find(m=>m.companyId===input.companyId &&
        (input.founderId===undefined || m.founderId===input.founderId) && (input.roleId===undefined || m.roleId===input.roleId));
      requireThat(pair,'Refresh your recommendations before saving.');
      const projectId=input.projectId ?? pair.projectId;
      requireThat(pair.options.some(o=>o.projectId===projectId),'Choose a confirmed project.');
      const existing = db.prepare('SELECT id FROM application WHERE profile_id=? AND company_id=? AND founder_id=? AND role_id=?')
        .get(profileId, pair.companyId, pair.founderId, pair.roleId);
      id = existing?.id ?? randomUUID();
      if (!existing) {
        db.prepare('INSERT INTO application(id,profile_id,project_id,company_id,founder_id,role_id) VALUES (?,?,?,?,?,?)')
          .run(id, profileId, projectId, pair.companyId, pair.founderId, pair.roleId);
        db.prepare('INSERT INTO movement(application_id,stage) VALUES (?,?)').run(id, 'shortlist');
      } else if(input.projectId) {
        db.prepare('UPDATE application SET project_id=?,revision=revision+1 WHERE id=? AND project_id<>?').run(projectId,id,projectId);
      }
    } else {
      const card = cardDetails(db, catalog, id,profileId);
      requireThat(input.revision === card.revision, 'This card changed. Reopen it to use the latest version.');
      if (input.action === 'move') {
        requireThat(stages.includes(input.stage), 'Unknown board stage.');
        if (card.stage !== input.stage) {
          db.prepare('UPDATE application SET stage=?,revision=revision+1 WHERE id=?').run(input.stage, id);
          db.prepare('INSERT INTO movement(application_id,stage) VALUES (?,?)').run(id, input.stage);
        }
      } else if (input.action === 'project') {
        requireThat(db.prepare('SELECT 1 FROM project WHERE profile_id=? AND id=?').get(profileId,input.projectId), 'Unknown project.');
        db.prepare('UPDATE application SET project_id=?,revision=revision+1 WHERE id=?').run(input.projectId, id);
      } else if (input.action === 'generate') {
        const profile=getProfile(db,profileId);
        const ask = profile.goal==='Discuss relevant work' ? 'Would you be open to a short conversation about related work on your team?' : profile.goal;
        const subject = card.project.name + ' | ' + card.match.company;
        const body = `Hi ${card.match.founder.split(' ')[0]},\n\nI was interested in your team's work: ${card.match.product}\n\nOne project on my résumé is ${card.project.name}. ${card.project.contribution}\n\n${ask}\n\n${profile.name}`;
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
