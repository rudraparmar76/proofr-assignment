'use client';
import {useRef,useState} from 'react';
export function RouteLink({route}) {
  if(!route)return <span className="meta">No application route established.</span>;
  const email=route.kind.endsWith('_email');
  return <a href={email?'mailto:'+route.destination:route.destination} target="_blank" rel="noreferrer">{route.purpose} ↗</a>;
}
export default function Matches({data,act,busy,edit,openCard}){
  const [mode,setMode]=useState('explore'),[choices,setChoices]=useState({});
  const p=data.profile;
  const touch=useRef(null);
  const current=data.reviews.filter(r=>mode==='listed'?r.role_id:!r.role_id);
  const last=current.find(r=>!r.application_id || data.cards.some(c=>c.id===r.application_id && c.revision===1 && !c.body && !c.deliveries.length));
  const visible=data.results[mode].filter(m=>!current.some(r=>r.company_id===m.companyId && r.founder_id===m.founderId && r.role_id===m.roleId));
  return <div className="detail"><h2>{p.name}’s matches</h2><p>{p.goal} · {p.track.replace('_',' ')} · {p.work_mode} · {p.location||'Any location'}</p>
    <div className="actions">{[['explore','Explore founders'],['listed','Listed internships']].map(([key,label])=><button key={key} aria-pressed={mode===key} onClick={()=>setMode(key)}>{label}</button>)}</div>
    {data.results[mode].length===0 && <p role="status">{mode==='listed'?'No current listing matches both your project evidence and search requirements.':'No sourced overlap was found for these confirmed projects or interests.'} <button onClick={edit}>Edit profile or preferences</button></p>}
    {last && <div className="review-feedback"><span role="status">{data.results[mode].find(m=>m.companyId===last.company_id)?.company||last.company_id} · {last.application_id?'Saved':'Skipped'}</span>
      {last.application_id && <button onClick={()=>openCard(last.application_id)}>Open card</button>}
      <button disabled={busy} onPointerUp={e=>{if(e.pointerType==='touch')act({action:'undo',reviewId:last.id});}}
        onClick={e=>{if(e.nativeEvent.pointerType!=='touch')act({action:'undo',reviewId:last.id});}}>Undo</button></div>}
    {!!data.results[mode].length && !visible.length && <p>All matches in this view have been reviewed.</p>}
    {!!visible.length && <p className="swipe-hint">Swipe right to save or left to skip. You can also use the buttons.</p>}
    <div className="match-grid">{visible.map(m=>{
      const key=[m.companyId,m.founderId,m.roleId].join('/');
      const existing=data.cards.find(c=>c.company_id===m.companyId && c.founder_id===m.founderId && c.role_id===m.roleId);
      const projectId=choices[key]||existing?.project_id||m.projectId;
      const option=m.options.find(o=>o.projectId===projectId);
      const decide=action=>act({action,companyId:m.companyId,founderId:m.founderId,roleId:m.roleId,projectId});
      return <section className="pick" key={key}
        onTouchStart={e=>{
          touch.current=null;
          if(existing||busy||e.touches.length!==1||e.target.closest('button,select,label,a,input'))return;
          touch.current={key,x:e.touches[0].clientX,y:e.touches[0].clientY};
        }} onTouchCancel={()=>{touch.current=null;}} onTouchEnd={e=>{
          const start=touch.current;touch.current=null;
          if(!start||start.key!==key||busy||e.touches.length)return;
          const dx=e.changedTouches[0].clientX-start.x,dy=e.changedTouches[0].clientY-start.y;
          if(Math.abs(dx)>=65 && Math.abs(dx)>Math.abs(dy)*1.7)decide(dx>0?'save':'skip');
        }}><span className="type">{m.role?'Listed internship':'Exploratory'}</span><h3>{m.company}</h3>
        <p><a href={m.founderSource} target="_blank" rel="noreferrer">{m.founder} · {m.founderRole}</a></p>
        <label>Résumé project<select value={projectId} onChange={e=>setChoices({...choices,[key]:e.target.value})}>{data.projects.map(r=><option key={r.id} value={r.id}>{r.name}</option>)}</select></label>
        <p><strong>{option.score}/4</strong> · {option.reason}</p><blockquote>{option.candidateFact}</blockquote>
        <p>{option.companyFact||m.product} <a href={option.evidenceUrl} target="_blank" rel="noreferrer">Evidence ↗</a></p>
        {option.founderPoint && <p>Founder overlap (+1) · {m.background}</p>}
        <p>{m.role ? [m.role.title,m.role.display_status,m.role.work_mode,m.role.location,m.role.conditions].join(' · ') : m.hiringNote}</p>
        <p className="meta">Evidence reviewed {m.evidenceDate}</p><RouteLink route={m.route}/>
        <div className="actions"><button className="primary" disabled={busy} onClick={()=>existing && existing.project_id===projectId?openCard(existing.id):decide(existing?'add':'save')}>
          {existing?(existing.project_id===projectId?'Open card':'Save project choice'):'Save'}</button>
          {!existing && <button disabled={busy} onClick={()=>decide('skip')}>Skip</button>}</div></section>;
    })}</div>
    {mode==='listed' && <details><summary>Inspect researched listings ({data.catalogRoles.length})</summary>
      {data.catalogRoles.map(r=><p key={r.url}><a href={r.url} target="_blank" rel="noreferrer">{r.company} · {r.title}</a><br/>
        {r.display_status} · {r.track.replace('_',' ')} · {r.work_mode} · {r.location}<br/>{r.conditions}</p>)}</details>}
    </div>;
}
