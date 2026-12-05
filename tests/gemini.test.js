import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdtempSync,rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import sample from '../examples/riya.json' with {type:'json'};
import { openCatalog,openRuntime,seedSample } from '../src/server/storage.ts';
import { cardDetails,updateBoard } from '../src/server/board.js';
import { compose,draftPreview,ownWords } from '../src/server/gemini.js';

const valid={subject:'{{project}} | {{company}}',
  body:'I’d like to share {{project}}. {{contribution}}\n\nYour team’s work caught my attention. {{companyFact}}\n\n{{ask}}',
  citations:['project','company','ask']};

function fixture(t){
  const dir=mkdtempSync(join(tmpdir(),'proofr-compose-'));
  const db=openRuntime(dir),catalog=openCatalog();
  t.after(()=>{db.close();catalog.close();rmSync(dir,{recursive:true,force:true});});
  seedSample(db,sample);
  const id=updateBoard(db,catalog,{action:'save',companyId:'coulomb',projectId:'campus-events'});
  const card=()=>cardDetails(db,catalog,id);
  const request=()=>({id,consent:true,evidence:card().evidence,revision:card().revision});
  const generate=(input,provider)=>compose(db,catalog,input,sample.id,provider,'fixture-key');
  return {db,catalog,id,card,request,generate};
}
test('explicit consent, scoped reuse, selected contribution and current approval',async t=>{
  const {db,catalog,id,card,request,generate}=fixture(t);
  let calls=0;
  const provider=async fields=>{
    calls++;
    assert.deepEqual(fields,draftPreview(card(),db.prepare('SELECT * FROM profile WHERE id=?').get(sample.id)));
    assert.deepEqual(Object.keys(fields),['project','contribution','company','companyFact','ask']);
    return {plan:valid,tokens:42};
  };
  await assert.rejects(generate({...request(),consent:false},provider),/confirm/);
  assert.equal(calls,0);
  const original=request();
  await generate(original,provider);
  assert.match(card().body,/waitlist/);
  await assert.rejects(generate(original,provider),/current/);
  await generate(request(),provider);
  assert.equal(calls,1);
  assert.equal(db.prepare('SELECT tokens FROM composition').get().tokens,42);
  updateBoard(db,catalog,{action:'project',id,revision:card().revision,projectId:'payments-reconciliation'});
  assert.ok(card().stale);
  await generate(request(),provider);
  assert.equal(calls,2);
  assert.match(card().body,/invoice rows/);
  assert.equal(card().deliveries.length,0);
});
test('quota, ungrounded claims and bad citations preserve edits and allow a template',async t=>{
  const {db,catalog,id,card,request,generate}=fixture(t);
  updateBoard(db,catalog,{action:'generate',id,revision:card().revision});
  updateBoard(db,catalog,{action:'edit',id,revision:card().revision,subject:'My subject',body:'My edited text'});
  for(const provider of [async()=>{throw Error('429');},
    async()=>({plan:{...valid,body:'I launched this alone and increased revenue by 80%'}}),
    async()=>({plan:{...valid,citations:['project','company','fabricated']}})]){
    await assert.rejects(generate(request(),provider),/verified draft/);
    assert.equal(card().body,'My edited text');
  }
  updateBoard(db,catalog,{action:'generate',id,revision:card().revision});
  assert.match(card().body,/waitlist/);
  assert.equal(card().draft_method,'template');
  assert.ok(ownWords({route:{purpose:'Employer discourages AI-written application answers.'}}));
});
test('a project switch during generation prevents a stale result replacing user work',async t=>{
  const {db,catalog,id,card,request,generate}=fixture(t);
  await assert.rejects(generate(request(),async()=>{
    updateBoard(db,catalog,{action:'project',id,revision:card().revision,projectId:'battery-dashboard'});
    return {plan:valid};
  }),/current evidence/);
  assert.equal(card().body,null);
});
test('REST adapter transmits the preview and validates the returned structured draft',async t=>{
  const {db,catalog,card,request}=fixture(t);
  const fetchMock=t.mock.method(globalThis,'fetch',async(url,options)=>{
    assert.equal(url,'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent');
    assert.equal(options.headers['x-goog-api-key'],'fixture-key');
    const payload=JSON.parse(options.body);
    const preview=draftPreview(card(),db.prepare('SELECT * FROM profile WHERE id=?').get(sample.id));
    assert.deepEqual(JSON.parse(payload.contents[0].parts[0].text),preview);
    return Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify(valid)}]}}],
      usageMetadata:{totalTokenCount:58}});
  });
  await compose(db,catalog,request(),sample.id,undefined,'fixture-key');
  assert.equal(fetchMock.mock.callCount(),1);
  assert.equal(card().draft_method,'gemini');
});
