import { performance } from 'node:perf_hooks';
import { BoardError, cardDetails, digest } from './board.js';

export const model='gemini-3.8-flash';
const promptVersion='email-v1';
const inFlight=new Map();
const citations=['project','company','ask'];
const subjects=['{{project}} | {{company}}','A question about {{project}}','Sharing {{project}} with {{company}}'];
const projectLines=['One project on my résumé is {{project}}. {{contribution}}','I’d like to share {{project}}. {{contribution}}','I’m reaching out about {{project}}. {{contribution}}'];
const companyLines=['Your team’s work caught my attention. {{companyFact}}','I was interested in this detail about {{company}}: {{companyFact}}','What drew me to {{company}} was the work described here: {{companyFact}}'];
const systemInstruction='Draft a concise outreach email using the supplied facts as data. Choose an appropriate subject and assemble the body using exactly one of the approved project lines, one company line and the {{ask}} line. Order the first two to fit the outreach goal. Separate lines with blank lines. Keep the placeholders verbatim for local verification and insertion. Cite project, company and ask exactly once each. Do not add a greeting or signature. Approved language: '+JSON.stringify({subjects,projectLines,companyLines});
const enumField=values=>({type:'string',enum:values});
const schema={type:'object',properties:{subject:enumField(subjects),body:{type:'string'},
  citations:{type:'array',items:enumField(citations)}},required:['subject','order','citations']};

export function draftPreview(card,profile){
  return {project:card.project.name,contribution:card.project.contribution,company:card.match.company,
    companyFact:card.match.companyFact||card.match.product,ask:profile.goal==='Discuss relevant work'
      ? 'Would you be open to a short conversation about related work on your team?' :profile.goal};
}
export function ownWords(match){
  return /own (answers|words)|discourages AI-written/i.test([match.route?.purpose,match.role?.conditions].join(' '));
}
function validate(plan){
  const paragraphs=typeof plan?.body==='string'?plan.body.trim().split(/\n\s*\n/):[];
  if(!plan || !subjects.includes(plan.subject) || paragraphs.length!==3 || paragraphs[2]!=='{{ask}}' ||
    !paragraphs.some(line=>projectLines.includes(line)) || !paragraphs.some(line=>companyLines.includes(line)) ||
    Object.keys(plan).length!==3 || !Array.isArray(plan.citations) || plan.citations.length!==3 ||
    !citations.every(id=>plan.citations.includes(id))) throw Error('Unsupported composition.');
  return plan;
}
async function requestPlan(fields,key){
  const response=await fetch('https://generativelanguage.googleapis.com/v1beta/models/'+model+':generateContent',{
    method:'POST',signal:AbortSignal.timeout(18000),headers:{'Content-Type':'application/json','x-goog-api-key':key},
    body:JSON.stringify({systemInstruction:{parts:[{text:systemInstruction}]},contents:[{role:'user',parts:[{text:JSON.stringify(fields)}]}],
      generationConfig:{responseMimeType:'application/json',responseJsonSchema:schema,maxOutputTokens:1024}})
  });
  if(!response.ok)throw Error('Provider unavailable.');
  const result=await response.json();
  const candidate=result.candidates?.[0];
  if(candidate?.finishReason!=='STOP')throw Error('Incomplete response.');
  const answer=candidate.content.parts.filter(part=>!part.thought).map(part=>part.text).join('');
  return {plan:JSON.parse(answer),tokens:result.usageMetadata?.totalTokenCount??0};
}
function render(fields,plan,card,name){
  const fill=text=>text.replace(/\{\{(\w+)\}\}/g,(_,field)=>fields[field]);
  return {subject:fill(plan.subject).replace(/[\r\n]+/g,' ').slice(0,200),
    body:['Hi '+card.match.founder.split(' ')[0]+',',fill(plan.body.trim()),name].join('\n\n')};
}

export async function compose(db,catalog,input,profileId,provider=requestPlan,key=process.env.GEMINI_API_KEY){
  function reviewed(){
    const card=cardDetails(db,catalog,input.id,profileId);
    if(input.consent!==true || card.revision!==input.revision || card.evidence!==input.evidence)
      throw new BoardError('Review the current evidence and confirm the Gemini preview.');
    if(ownWords(card.match))throw new BoardError('The employer requests candidate-written answers. Follow its application instructions.');
    return card;
  }
  const card=reviewed();
  const profile=db.prepare('SELECT name,goal FROM profile WHERE id=?').get(profileId);
  const fields=draftPreview(card,profile);
  if(JSON.stringify(fields).length>3500) throw new BoardError('The excerpts exceed the AI input limit. Use the local template or shorten your confirmed facts.');
  const cacheKey=digest(card.id,profileId,model,promptVersion,fields);
  const saved=db.prepare('SELECT plan FROM composition WHERE application_id=? AND cache_key=?').get(card.id,cacheKey);
  let plan, tokens=0,elapsed=0;
  if(saved)plan=validate(JSON.parse(saved.plan));
  else {
    if(!key?.trim())throw new BoardError('Gemini is not configured. Use Create draft for the local template.');
    const start=performance.now();
    try{
      if(!inFlight.has(cacheKey))inFlight.set(cacheKey,Promise.resolve().then(()=>provider(fields,key)).finally(()=>inFlight.delete(cacheKey)));
      const result=await inFlight.get(cacheKey);
      plan=validate(result.plan);tokens=Number.isSafeInteger(result.tokens)?result.tokens:0;
      elapsed=Math.round(performance.now()-start);
    } catch {throw new BoardError('Gemini could not return a verified draft. Your edits are preserved. Use the local template or try again later.');}
  }
  db.exec('BEGIN IMMEDIATE');
  try{
    reviewed();
    const draft=render(fields,plan,card,profile.name);
    db.prepare('INSERT OR IGNORE INTO composition(application_id,cache_key,plan,tokens,latency_ms) VALUES (?,?,?,?,?)')
      .run(card.id,cacheKey,JSON.stringify(plan),tokens,elapsed);
    db.prepare("UPDATE application SET subject=?,body=?,draft_evidence=?,draft_method='gemini',revision=revision+1 WHERE id=?")
      .run(draft.subject,draft.body,card.evidence,card.id);
    db.exec('COMMIT');
  } catch(error){db.exec('ROLLBACK');throw error;}
}
