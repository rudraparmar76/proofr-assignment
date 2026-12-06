import { createHash, randomUUID } from 'node:crypto';

import { BoardError, projectsFor, sampleId } from './profile.js';
import { describe, discoveryPool, fit, loadCatalog, recommendations, roleFits } from './matching.js';
import {anyFilters,filtersFor} from '../discovery.js';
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
  if(row.role_id) match.eligible=roleFits(role,{...p,...JSON.parse(row.search_preferences)},projects);
  const project=projects.find(r=>r.id===row.project_id);
  Object.assign(match,fit(match,project,p));
  // Presentation-only source metadata is independent of draft approval.
  const {trust,...draftMatch}=match;
  const evidence=digest(project,draftMatch,p.name,p.goal);
  return { ...row,match,project,evidence,stale:!!row.body && row.draft_evidence!==evidence,
    deliveries:db.prepare('SELECT * FROM delivery WHERE application_id=? ORDER BY rowid DESC').all(id),
    moves:db.prepare('SELECT stage,created_at FROM movement WHERE application_id=? ORDER BY id DESC').all(id) };
}
export function readBoard(db,catalog,profileId=sampleId) {
  const profile=getProfile(db,profileId);
  const pool=discoveryPool(db,catalog,profile);
  const results=recommendations(db,catalog,profile,filtersFor(profile),pool);
  const catalogRoles=catalog.prepare(`SELECT c.name AS company,r.title,r.track,r.work_mode,r.location,r.conditions,r.display_status,r.url
    FROM internship_review r JOIN company c ON c.id=r.company_id ORDER BY c.name,r.title`).all();
  const reviews=db.prepare('SELECT * FROM match_review WHERE profile_id=? ORDER BY rowid DESC').all(profileId);
  return {profile,results,pool,catalogRoles,reviews,hasPersonal:!!db.prepare("SELECT 1 FROM profile WHERE id='personal'").get(),
    projects:projectsFor(db,profileId),
    cards:db.prepare('SELECT id FROM application WHERE profile_id=? ORDER BY rowid DESC').all(profileId)
      .map(({id})=>cardDetails(db,catalog,id,profileId))};
}

export function updateBoard(db, catalog, input,profileId=sampleId) {
  db.exec('BEGIN IMMEDIATE');
  try {
    let id = input.id;
    if(input.action==='undo'){
      const review=db.prepare('SELECT * FROM match_review WHERE id=? AND profile_id=?').get(input.reviewId,profileId);
      requireThat(review,'This decision has already changed. Refresh the matches.');
      if(review.application_id){
        const card=cardDetails(db,catalog,review.application_id,profileId);
        requireThat(card.revision===1 && !card.body && !card.deliveries.length,'This card already has work on it. Open it on the board.');
        db.prepare('DELETE FROM movement WHERE application_id=?').run(card.id);
        db.prepare('DELETE FROM application WHERE id=?').run(card.id);
      }else db.prepare('DELETE FROM match_review WHERE id=?').run(review.id);
    }else if (['add','save','skip'].includes(input.action)) {
      const profile=getProfile(db,profileId);
      const defaults=filtersFor(profile);
      const filters={...defaults};
      if(input.filters){
        for(const key of Object.keys(anyFilters)){
          const value=input.filters[key];
          requireThat(typeof value==='string' && value.length<=200,'Choose valid search filters.');
          filters[key]=value;
        }
      }
      const results=recommendations(db,catalog,profile,filters);
      const pair=[...results.listed,...results.explore].find(m=>m.companyId===input.companyId &&
        (input.founderId===undefined || m.founderId===input.founderId) && (input.roleId===undefined || m.roleId===input.roleId));
      requireThat(pair,'Refresh your recommendations before saving.');
      const projectId=input.projectId ?? pair.projectId;
      requireThat(pair.options.some(o=>o.projectId===projectId),'Choose a confirmed project.');
      const existing = db.prepare('SELECT id FROM application WHERE profile_id=? AND company_id=? AND founder_id=? AND role_id=?')
        .get(profileId, pair.companyId, pair.founderId, pair.roleId);
      id = existing?.id ?? randomUUID();
      if(input.action==='save' || input.action==='skip'){
        requireThat(!existing,'This opportunity is already on your board.');
        const reviewed=db.prepare('SELECT 1 FROM match_review WHERE profile_id=? AND company_id=? AND founder_id=? AND role_id=?')
          .get(profileId,pair.companyId,pair.founderId,pair.roleId);
        requireThat(!reviewed,'This match already has a review decision.');
      }
      if (!existing && input.action!=='skip') {
        const overrides={};
        if(pair.roleId){
          for(const key of ['track','work_mode','location'])if(filters[key]!==defaults[key])overrides[key]=filters[key];
          if(filters.pay!==defaults.pay)overrides.paid_only=Number(filters.pay==='paid');
        }
        db.prepare('INSERT INTO application(id,profile_id,project_id,company_id,founder_id,role_id,search_preferences) VALUES (?,?,?,?,?,?,?)')
          .run(id, profileId, projectId, pair.companyId, pair.founderId, pair.roleId, JSON.stringify(overrides));
        db.prepare('INSERT INTO movement(application_id,stage) VALUES (?,?)').run(id, 'shortlist');
      } else if(existing && input.projectId) {
        db.prepare('UPDATE application SET project_id=?,revision=revision+1 WHERE id=? AND project_id<>?').run(projectId,id,projectId);
      }
      if(input.action==='save'||input.action==='skip'){
        db.prepare('INSERT INTO match_review(id,profile_id,company_id,founder_id,role_id,application_id) VALUES (?,?,?,?,?,?)')
          .run(randomUUID(),profileId,pair.companyId,pair.founderId,pair.roleId,input.action==='save'?id:null);
      }
    } else {
      const card = cardDetails(db, catalog, id,profileId);
      requireThat(input.revision === card.revision, 'This card changed. Reopen it to use the latest version.');
      if (input.action === 'move') {
        requireThat(stages.includes(input.stage), 'Unknown board stage.');
        if (card.stage !== input.stage) {
            db.prepare("UPDATE application SET stage=?,follow_up=CASE WHEN ?='closed' THEN NULL ELSE follow_up END,revision=revision+1 WHERE id=?").run(input.stage,input.stage,id);
          db.prepare('INSERT INTO movement(application_id,stage) VALUES (?,?)').run(id, input.stage);
        }
      } else if (input.action === 'remind') {
          const date=input.date;
          requireThat(card.stage!=='closed','Reopen this card before scheduling a follow-up.');
          requireThat(date===null || (typeof date==='string' && /^\d{4}-\d{2}-\d{2}$/.test(date) &&
            Number.isFinite(Date.parse(date)) && new Date(date).toISOString().slice(0,10)===date),'Choose a valid follow-up date.');
          db.prepare('UPDATE application SET follow_up=?,revision=revision+1 WHERE id=?').run(date,id);
      } else if (input.action === 'project') {
        requireThat(db.prepare('SELECT 1 FROM project WHERE profile_id=? AND id=?').get(profileId,input.projectId), 'Unknown project.');
        db.prepare('UPDATE application SET project_id=?,revision=revision+1 WHERE id=?').run(input.projectId, id);
      } else if (input.action === 'generate') {
        const profile=getProfile(db,profileId);
        const ask = profile.goal==='Discuss relevant work' ? 'Would you be open to a short conversation about related work on your team?' : profile.goal;
        const subject = card.project.name + ' | ' + card.match.company;
        const body = `Hi ${card.match.founder.split(' ')[0]},\n\nI was interested in your team's work: ${card.match.product}\n\nOne project on my résumé is ${card.project.name}. ${card.project.contribution}\n\n${ask}\n\n${profile.name}`;
        db.prepare("UPDATE application SET subject=?,body=?,draft_evidence=?,draft_method='template',revision=revision+1 WHERE id=?")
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
