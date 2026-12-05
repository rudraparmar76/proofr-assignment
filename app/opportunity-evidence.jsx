import {payStatus} from '../src/discovery.js';

export function readable(value=''){
  const text=value.replaceAll('_',' ');
  return text.charAt(0).toUpperCase()+text.slice(1);
}
export function RoleFacts({role}){
  const paid=payStatus(role);
  return <div className="role-facts"><span>{readable(role.track)}</span><span>{role.work_mode==='unknown'?'Work mode unconfirmed':readable(role.work_mode)}</span>
    <span>{role.location}</span><span>{paid==='unspecified'?'Pay unconfirmed':readable(paid)}</span></div>;
}
export function Evidence({match:m,option,project,children}){
  const [basis,term]=option.reason.split(' · ');
  let reason='We found no documented overlap for this project.';
  if(basis==='Project overlap')reason='Your project and the company’s product both address '+term+'.';
  if(basis==='Demonstrated skill')reason='Your project demonstrates '+term+', which appears in the employer’s evidence.';
  if(basis==='Confirmed interest')reason='Your stated interest in '+term+' overlaps with the company’s work.';
  return <div className="evidence-stack">
    <div><h4>Why this founder</h4><p><strong>{m.founder}</strong> · {m.founderRole}</p>
      <p>{m.background}</p><p className="evidence-note">{option.founderPoint?'Their documented work also overlaps with your evidence.':'The fit score comes from company or role evidence alone.'}</p>
      <a href={m.founderSource} target="_blank" rel="noreferrer">Founder source ↗</a></div>
    <div><h4>Why this matches</h4><p>{reason}</p>
      {basis==='Confirmed interest' && <blockquote>{option.candidateFact}</blockquote>}
      <p className="evidence-note">{option.companyFact||m.product}</p><a href={option.evidenceUrl||m.source} target="_blank" rel="noreferrer">{option.evidenceUrl===m.role?.url?'Read role evidence':'Read company evidence'} ↗</a></div>
    <div><h4>Why this project</h4>{children||<strong>{project.name}</strong>}
      <p className="evidence-note">{basis==='Confirmed interest'||!option.score?'This project has no documented technical overlap with the opportunity.':
        basis==='Demonstrated skill'?'Use this project to show your experience with '+term+'.':'Use this project to discuss your work on '+term+'.'}</p>
      <blockquote>{project.contribution}</blockquote></div>
  </div>;
}
export function ListingStatus({role}){
  const open=role?.display_status==='Open internship listed';
  return <span className={'listing-status '+(!role?'exploratory':open?'open':'inactive')}>{!role?'Exploratory':open?'Listed open':role.display_status==='Listing closed'?'Closed':'Needs recheck'}</span>;
}
