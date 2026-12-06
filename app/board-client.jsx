'use client';
import { useCallback, useEffect, useRef, useState } from 'react';

import ProfileEditor from './profile-editor.jsx';
import Matches,{RouteLink} from './matches.jsx';
import {Evidence,RoleFacts} from './opportunity-evidence.jsx';
import Wordmark from './wordmark.jsx';

const lanes = { shortlist:'Shortlisted', preparing:'Preparing', applied:'Applied / contacted', conversation:'In conversation', closed:'Closed' };
const statuses = { captured:'Captured locally', sent:'Accepted by SMTP', failed:'Delivery failed', unknown:'Outcome unknown' };
const kind = match => match.roleId ? 'Listed internship' : 'Exploratory';
const date = value => new Date(value.replace(' ','T')+'Z').toLocaleString(undefined,{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});

function CompanyMark({match}) {
  return <span aria-hidden="true" className={'company-mark '+match.companyId}>{match.company.slice(0,1)}</span>;
}

function Drawer({title,close,children,compare=false}) {
  const dialog = useRef(null);
  useEffect(()=>{ const el = dialog.current; el.showModal(); return ()=>el.close(); },[]);
  return <dialog ref={dialog} className={compare?'compare':''} aria-label={title} onCancel={e=>{e.preventDefault();close();}} onClick={e=>{if(e.target===dialog.current)close();}}>
    <div className="sheet"><header className="sheet-head">{compare?<h2>{title}</h2>:<strong>{title}</strong>}<button className="close" aria-label="Close panel" onClick={close}>×</button></header>{children}</div>
  </dialog>;
}

function Details({card,projects,mail,ai,act,busy}) {
  const [subject,setSubject] = useState(card.subject || '');
  const [body,setBody] = useState(card.body || '');
  const [showHistory,setShowHistory] = useState(false);
  const [confirmReplace,setConfirmReplace] = useState(false);
  const [preview,setPreview] = useState(null);
  useEffect(()=>{setSubject(card.subject || '');setBody(card.body || '');setConfirmReplace(false);},[card.id,card.subject,card.body]);
  const dirty = subject !== (card.subject || '') || body !== (card.body || '');
  const run = (action,extra={})=>act({action,id:card.id,revision:card.revision,...extra});
  const m = card.match;
  return <div className="detail">
    <div className="identity"><CompanyMark match={m}/><div><span className="type">{kind(m)}</span><h2>{m.company}</h2></div></div>
    <label>Application stage<select disabled={busy} value={card.stage} onChange={e=>run('move',{stage:e.target.value})}>{Object.entries(lanes).map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label>
    <Evidence match={m} option={m} project={card.project}>
    <label>Résumé project<select disabled={busy || dirty} value={card.project_id} onChange={e=>run('project',{projectId:e.target.value})}>{projects.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
    </Evidence>
    <section><h3>{m.role?'Role and application route':'Hiring evidence'}</h3>
      {m.role ? <><p><strong>{m.role.title}</strong> · {m.role.display_status}</p><RoleFacts role={m.role}/>{m.companyFact!==m.role.conditions && <p>{m.role.conditions}</p>}</> : <p>{m.hiringNote}</p>}
      <RouteLink route={m.route}/></section>
    <section><h3>Email draft</h3>
      {card.candidateWritten ? <p className="notice">The employer asks for candidate-written application answers. <RouteLink route={m.route}/></p> :
        <div className="ai-tools"><button disabled={busy || dirty} onClick={()=>setPreview(card.evidence)}>Draft with AI</button>
          {preview===card.evidence && <section className="ai-preview"><h3>Review what Gemini receives</h3>
            <p>Google’s {ai.model} can use these excerpts to compose your draft. Free-tier inputs may be used to improve Google products. <a href="https://ai.google.dev/gemini-api/terms" target="_blank" rel="noreferrer">Data terms ↗</a></p>
            <dl>{Object.entries(card.aiPreview).map(([key,value])=><div key={key}><dt>{{project:'Project',contribution:'Confirmed contribution',company:'Company',companyFact:'Company evidence',ask:'Your ask'}[key]}</dt><dd>{value}</dd></div>)}</dl>
            {card.body && <p>The result replaces the current saved draft, including your edits.</p>}
            {!ai.configured && <p>Set GEMINI_API_KEY in .env.local and restart for live drafting. The local template is available below.</p>}
            <div className="actions"><button className="primary" disabled={busy || dirty || !ai.configured} onClick={async()=>{
              if(await run('compose',{evidence:preview,consent:true}))setPreview(null);
            }}>{card.body?'Confirm and replace draft':'Confirm and compose'}</button><button onClick={()=>setPreview(null)}>Cancel</button></div>
          </section>}</div>}
      {card.body && <p className="meta">{card.draft_method==='gemini'?'Gemini-assisted draft':'Local draft'} · <a href={m.evidenceUrl||m.source} target="_blank" rel="noreferrer">Company evidence ↗</a></p>}
      {!card.body ? <button className="primary" disabled={busy} onClick={()=>run('generate')}>Create draft</button> :
        <><label>Subject<input value={subject} maxLength={200} onChange={e=>setSubject(e.target.value)}/></label>
          <label>Message<textarea aria-label="Message" rows="9" value={body} maxLength={10000} onChange={e=>setBody(e.target.value)}/></label>
          {card.stale && <p role="status" className="notice">The supporting evidence changed. Regenerate to use the current project.</p>}
          <div className="actions"><button disabled={busy || !dirty || card.stale} onClick={()=>run('edit',{subject,body})}>Save edits</button>
            <button disabled={busy} onClick={()=>setConfirmReplace(true)}>Regenerate</button></div>
          {confirmReplace && <div className="notice">Replace the current draft and edits?<div className="actions"><button disabled={busy} onClick={async()=>{
            const result = await run('generate');
            const fresh = result?.cards.find(c=>c.id===card.id);
            if (fresh) {setConfirmReplace(false);setSubject(fresh.subject);setBody(fresh.body);}
          }}>Replace draft</button><button onClick={()=>setConfirmReplace(false)}>Keep draft</button></div></div>}
          <p className="meta">{mail.mode==='capture' ? 'Local capture' : 'Self-test inbox'} · {mail.recipient}</p>
          <button className="primary" disabled={busy || dirty || card.stale || !m.eligible} onClick={()=>run('send',{evidence:card.evidence,attemptKey:crypto.randomUUID()})}>
            {mail.mode==='capture'?'Review complete · capture test':'Review complete · send to myself'}</button>
          {dirty && <p className="meta">Save your edits before the self-test.</p>}
        </>}
    </section>
    <section><h3>Test history</h3>{card.deliveries.length===0 ? <p className="meta">No test sends yet.</p> : card.deliveries.map(d=><details key={d.id}><summary>{statuses[d.status]} · {date(d.created_at)}</summary>
      <p>Intended for {d.intended_founder}<br/>Test recipient: {d.recipient}<br/>Message-ID: {d.message_id}<br/>Attempt: {d.id}</p>
      {d.status==='unknown' && <p>Check the receipt or provider log before retrying. See the README for reconciliation.</p>}
      {d.reconciliation && <p>{d.reconciliation}</p>}</details>)}</section>
    <button className="link" aria-expanded={showHistory} onClick={()=>setShowHistory(!showHistory)}>Stage history ({card.moves.length})</button>
    {showHistory && <ol>{card.moves.map((m,i)=><li key={i}>{lanes[m.stage]} · {date(m.created_at)}</li>)}</ol>}
  </div>;
}

export default function Board({accountId}) {
  const [data,setData] = useState(null), [error,setError] = useState(''), [busy,setBusy] = useState(false);
  const [panel,setPanel] = useState(''), [filter,setFilter] = useState('All'), [over,setOver] = useState('');
  const lock = useRef(false);
  const [searchViews,setSearchViews]=useState({});
  const viewKey=data?.profile.id+'/'+data?.profile.version;
  const profileKey='introfolio-profile-'+accountId;
  const load = useCallback(async(id=localStorage.getItem(profileKey)||'sample-riya')=>{
    let res = await fetch('/api/board?profile='+encodeURIComponent(id),{cache:'no-store'});
    if(res.status===401){window.location.replace('/login');return;}
    if(!res.ok && id==='personal') res=await fetch('/api/board',{cache:'no-store'});
    const result = await res.json();
    if (!res.ok) throw Error(result.error);
    setData(result);
    localStorage.setItem(profileKey,result.profile.id);
  },[profileKey]);
  useEffect(()=>{
    load().catch(e=>setError(e.message));
    function checkAccount(event) {
      if(event.key==='introfolio-session') window.location.reload();
    }
    function onRestore(event) {
      if(event.persisted) window.location.reload();
    }
    window.addEventListener('storage',checkAccount);
    window.addEventListener('pageshow',onRestore);
    return ()=>{
      window.removeEventListener('storage',checkAccount);
      window.removeEventListener('pageshow',onRestore);
    };
  },[load]);
  async function act(input,profileId=data.profile.id) {
    if (lock.current) return;
    lock.current=true;setBusy(true);setError('');
    try {
      const res = await fetch('/api/board?profile='+encodeURIComponent(profileId),{method:'POST',headers:{'Content-Type':'application/json','X-Workspace':accountId},body:JSON.stringify(input)});
      if(res.status===401){window.location.replace('/login');return;}
      const result = await res.json();
      if (!res.ok) {await load();throw Error(result.error);}
      setData(result);
      localStorage.setItem(profileKey,result.profile.id);
      if(input.action==='confirm')setPanel('new');
      if(input.action==='delete'){setPanel('');setFilter('All');setSearchViews({});}
      if (input.action==='add') {setFilter('All');setPanel(result.selected);}
      return result;
    } catch(e) {setError(e.message);}
    finally {lock.current=false;setBusy(false);}
  }
  const cards = (data?.cards || []).filter(c=>filter==='All' || kind(c.match)===filter);
  const active = data?.cards.find(c=>c.id===panel);
  const alert = error && <p role="alert" className="notice">{error} <button onClick={()=>{setError('');load().catch(e=>setError(e.message));}}>Refresh</button></p>;
  async function signOut() {
    setBusy(true);
    try {
      const response=await fetch('/api/auth/logout',{method:'POST',headers:{'Content-Type':'application/json'}});
      if(!response.ok) throw Error();
      localStorage.setItem('introfolio-session',crypto.randomUUID());
      window.location.replace('/');
    } catch {setError('Could not log out. Please try again.');setBusy(false);}
  }
  return <><nav className="board-nav"><Wordmark/><span className="nav-divider"/><span>Student workspace</span><span className="account">{data && <><select aria-label="Active workspace" value={data.profile.id} disabled={busy} onChange={e=>{
      if(e.target.value==='create'){setPanel('create');return;}
      setPanel('');setFilter('All');load(e.target.value).catch(e=>setError(e.message));
    }}><option value="sample-riya">Sample profile</option>{data.hasPersonal?<option value="personal">My profile</option>:<option value="create">Add my résumé</option>}</select><button onClick={()=>setPanel('profile')}>Edit profile</button></>}<button className="sign-out" onClick={signOut} disabled={busy}>Log out</button></span></nav>
    <main className="board-main"><header className="hero"><div><p className="eyebrow">{data?.profile.is_sample?'Riya’s sample workspace':'Your workspace'}</p><h1>Application board</h1><p>Save a founder and project together, then follow the conversation.</p></div>
      <button className="primary add" disabled={!data || busy} onClick={()=>setPanel('new')}>Find opportunities</button></header>
      <div className="toolbar"><div className="filters" aria-label="Filter applications">{['All','Listed internship','Exploratory'].map(f=><button key={f} aria-pressed={filter===f} onClick={()=>setFilter(f)}>{f==='All'?'All opportunities':f}</button>)}</div>
        <span className="count">{cards.length} {cards.length===1?'card':'cards'}</span></div>
      {!panel && alert}{!data && !error && <p role="status">Loading board…</p>}
      <div className="board">{Object.entries(lanes).map(([stage,name])=>{
        const items=cards.filter(c=>c.stage===stage);
        return <section className={'lane '+stage+(over===stage?' over':'')} key={stage} aria-label={name}
          onDragOver={e=>{e.preventDefault();setOver(stage);}} onDragLeave={()=>setOver('')} onDrop={e=>{
            e.preventDefault();setOver('');const c=data?.cards.find(v=>v.id===e.dataTransfer.getData('text/plain'));
            if(c && c.stage!==stage)act({action:'move',id:c.id,revision:c.revision,stage});
          }}><header><span className="dot"/><h2>{name}</h2><span className="badge">{items.length}</span></header>
          {items.map(c=><button className="card" key={c.id} draggable={!busy} onDragStart={e=>e.dataTransfer.setData('text/plain',c.id)} onDragEnd={()=>setOver('')} onClick={()=>setPanel(c.id)}>
            <CompanyMark match={c.match}/><span className="type">{kind(c.match)}</span><strong>{c.match.company}</strong><span>{c.match.role?.title || c.match.founder}</span>
            <span className="project">{c.project.name}</span></button>)}
          {!items.length && <div className="empty">{stage==='shortlist' && filter==='All' ? <button disabled={!data} onClick={()=>setPanel('new')}>Find opportunities</button> : 'No cards'}</div>}
        </section>;
      })}</div>
    </main>{(panel==='profile'||panel==='create') && <Drawer title={panel==='create'?'Add your résumé':'Edit profile'} close={()=>setPanel('')}>{alert}
      <ProfileEditor accountId={accountId} initial={panel==='create'?null:data.profile} projects={panel==='create'?[]:data.projects}
        sample={panel==='profile' && !!data.profile.is_sample} busy={busy} onSave={profile=>act({action:'confirm',confirmed:true,profile},panel==='create'?'personal':data.profile.id)}
        onDelete={()=>act({action:'delete',confirmed:true})}/></Drawer>}
    {panel==='new' && <Drawer title="Find opportunities" compare close={()=>setPanel('')}>{alert}<Matches data={data} act={act} busy={busy} openCard={setPanel}
      view={searchViews[viewKey]||{}} setView={view=>setSearchViews(old=>({...old,[viewKey]:view}))}/></Drawer>}
    {active && <Drawer title="Application details" close={()=>setPanel('')}>{alert}<Details key={active.id} card={active} projects={data.projects} mail={data.mail} ai={data.ai} act={act} busy={busy}/></Drawer>}
  </>;
}
