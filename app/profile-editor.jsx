'use client';
import {useState} from 'react';

const emptyProject=()=>({id:crypto.randomUUID(),name:'',original:'',contribution:''});
const blank={name:'',education:'',employers:'',skills:'',interests:'',goal:'Discuss relevant work',
  track:'engineering',location:'India',work_mode:'remote',paid_only:false,version:0};
export default function ProfileEditor({accountId,initial,projects,onSave,onDelete,busy}){
  const [form,setForm]=useState(()=>({...blank,...initial,projects:projects?.length?projects:[emptyProject()]}));
  const [review,setReview]=useState(false);
  const [manual,setManual]=useState(!!initial);
  const [text,setText]=useState(''),[notice,setNotice]=useState(''),[reading,setReading]=useState(false);
  const [deleting,setDeleting]=useState(false);
  const change=(key,value)=>setForm(p=>({...p,[key]:value}));
  const project=(id,key,value)=>setForm(p=>({...p,projects:p.projects.map(r=>r.id===id?{...r,[key]:value}:r)}));
  async function extract(file){
    setNotice('');setReading(true);
    try{
      let input={action:'extract',text};
      if(file){
        if(file.size>5*1024*1024) throw Error('Choose a PDF of up to 5 MB or paste its text.');
        const data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(file);});
        input={action:'extract',pdf:data.split(',')[1]};
      }
      const res=await fetch('/api/board',{method:'POST',headers:{'Content-Type':'application/json','X-Workspace':accountId},body:JSON.stringify(input)});
      if(res.status===401){window.location.replace('/login');return;}
      const result=await res.json();
      if(!res.ok)throw Error(result.error);
      const facts=result.facts;
      setForm(p=>({...p,...facts,projects:facts.projects.length?facts.projects.map(r=>({...r,id:p.projects.find(old=>old.name===r.name)?.id||crypto.randomUUID()})):[emptyProject()]}));
      setManual(true);
      setNotice('Review the extracted facts and correct your personal contribution before saving.');
    }catch(e){setNotice(e.message || 'Paste your résumé text to continue.');}
    finally{setReading(false);}
  }
  if(review) return <div className="detail review-profile">
    <h2 tabIndex={-1} ref={node=>{if(node)node.focus();}}>Review your profile</h2>
    <h3>{form.name}</h3>
    {['education','employers','skills','interests'].filter(key=>form[key]).map(key=><p key={key}><strong>{key[0].toUpperCase()+key.slice(1)}</strong><br/>{form[key]}</p>)}
    <section><h3>Projects and contributions</h3>
      {form.projects.map(item=><div key={item.id}><strong>{item.name}</strong><blockquote>{item.contribution}</blockquote></div>)}
    </section>
    <section><h3>Search preferences</h3><p>{form.track.replaceAll('_',' ')} · {form.work_mode} · {form.location||'Any location'}{form.paid_only?' · Paid only':''}</p><p>{form.goal}</p></section>
    <div className="actions"><button disabled={busy} onClick={()=>setReview(false)}>Back to edit</button>
      <button className="primary" disabled={busy} onClick={()=>onSave(form)}>Confirm facts and find matches</button></div>
  </div>;
  return <div className="detail"><h2>Your résumé</h2>
    <section><p>PDF and pasted text are processed on this computer. Only confirmed facts are saved.</p>
      <label>Text-based PDF<input type="file" accept="application/pdf,.pdf" disabled={reading} onChange={e=>{const file=e.target.files[0];if(file)extract(file);e.target.value='';}}/></label>
      <label>Paste résumé text<textarea rows="4" value={text} onChange={e=>setText(e.target.value)} maxLength={60000}/></label>
      <button disabled={reading||!text.trim()} onClick={()=>extract()}>Extract facts</button>
      {reading && <p role="status">Reading résumé…</p>}{notice && <p className="notice" role="status">{notice}</p>}
      {!manual && <button className="link" disabled={reading} onClick={()=>setManual(true)}>Enter details manually</button>}
    </section>
    {manual && <form onSubmit={e=>{e.preventDefault();setReview(true);}}>
      <label>Name<input required maxLength={120} value={form.name} onChange={e=>change('name',e.target.value)}/></label>
      {['education','employers','skills','interests'].map(key=><label key={key}>{key[0].toUpperCase()+key.slice(1)}<textarea rows="2" value={form[key]} maxLength={2000} onChange={e=>change(key,e.target.value)}/></label>)}
      <h3>Résumé projects</h3>
      {form.projects.map((r,i)=><fieldset key={r.id}><legend>Project {i+1}</legend>
        <label>Project name<input required value={r.name} onChange={e=>project(r.id,'name',e.target.value)}/></label>
        <label>Original résumé bullet<textarea value={r.original} onChange={e=>project(r.id,'original',e.target.value)}/></label>
        <label>My personal contribution<textarea required value={r.contribution} onChange={e=>project(r.id,'contribution',e.target.value)}/></label>
        {form.projects.length>1 && <button type="button" onClick={()=>change('projects',form.projects.filter(v=>v.id!==r.id))}>Remove project</button>}
      </fieldset>)}
      <button type="button" onClick={()=>change('projects',[...form.projects,emptyProject()])}>Add project</button>
      <section><h3>Search preferences</h3>
        <label>Internship track<select value={form.track} onChange={e=>change('track',e.target.value)}>
          {['engineering','marketing','operations','developer_relations','science_partnerships','design','analytics'].map(t=><option value={t} key={t}>{t.replace('_',' ')}</option>)}</select></label>
        <label>Required location<input value={form.location} placeholder="Leave blank for any location" onChange={e=>change('location',e.target.value)}/></label>
        <label>Work mode<select value={form.work_mode} onChange={e=>change('work_mode',e.target.value)}>{['any','remote','onsite','hybrid'].map(t=><option key={t}>{t}</option>)}</select></label>
        <label className="inline-check"><input type="checkbox" checked={!!form.paid_only} onChange={e=>change('paid_only',e.target.checked)}/>Require documented pay</label>
        <label>Outreach goal or question<input required maxLength={500} value={form.goal} onChange={e=>change('goal',e.target.value)}/></label>
      </section>
      <button className="primary" disabled={busy||reading}>Review profile</button>
    </form>}
    {initial && <section>{deleting?<><p>Delete this profile, its board, drafts, history and local email captures?</p><button onClick={onDelete}>Confirm deletion</button> <button onClick={()=>setDeleting(false)}>Cancel</button></>:<button onClick={()=>setDeleting(true)}>Delete my profile</button>}</section>}
  </div>;
}
