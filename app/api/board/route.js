import sample from '../../../examples/riya.json';
import { openCatalog, openRuntime, seedSample } from '../../../src/server/storage.ts';
import { BoardError, readBoard, updateBoard } from '../../../src/server/board.js';
import { mailConfig, sendTest } from '../../../src/server/mail.js';
import {confirmProfile,deletePersonal,personalId,sampleId} from '../../../src/server/profile.js';
import {extractFacts,readPdf} from '../../../src/server/intake.js';
import {compose,draftPreview,ownWords,model} from '../../../src/server/gemini.js';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const localHosts = new Set(['localhost','127.0.0.1','[::1]']);
const reply = (data, status = 200) => Response.json(data,{status,headers:{'Cache-Control':'no-store'}});

async function handle(request) {
  const host = request.headers.get('host');
  let origin;
  try { origin = new URL('http://' + host); } catch { return reply({error:'Invalid host.'},403); }
  if (!localHosts.has(origin.hostname) || (request.method === 'POST' &&
      (request.headers.get('origin') !== origin.origin || !request.headers.get('content-type')?.startsWith('application/json')))) {
    return reply({error:'Open the application on localhost to use this board.'},403);
  }
  let catalog, db;
  try {
    catalog = openCatalog();
    db = openRuntime();
    seedSample(db,sample);
    const config = mailConfig();
    let profileId=new URL(request.url).searchParams.get('profile')===personalId ? personalId : sampleId;
    let selected;
    if (request.method === 'POST') {
      const input = await request.json();
      if (!input || typeof input !== 'object') throw new BoardError('Invalid action.');
      if(input.action==='extract') return reply({facts:input.pdf ? await readPdf(input.pdf) : extractFacts(input.text)});
      if(input.action==='confirm') confirmProfile(db,profileId,input);
      else if(input.action==='delete' && profileId===personalId && input.confirmed===true) {deletePersonal(db);profileId=sampleId;}
      else if(input.action==='compose') await compose(db,catalog,input,profileId);
      else if (input.action === 'send') await sendTest(db,catalog,input,config,undefined,profileId);
      else selected = updateBoard(db,catalog,input,profileId);
    }
    const board=readBoard(db,catalog,profileId);
    for(const card of board.cards){
      card.aiPreview=draftPreview(card,board.profile);
      card.candidateWritten=ownWords(card.match);
    }
    return reply({...board,ai:{configured:!!process.env.GEMINI_API_KEY?.trim(),model},mail:{mode:config.mode,recipient:config.recipient},selected});
  } catch (err) {
    if (err instanceof SyntaxError || err instanceof BoardError) return reply({error:err.message},400);
    console.error('Board request failed:',err.name,err.code ?? '');
    return reply({error:'Could not open or update the local board.'},500);
  } finally {
    db?.close();
    catalog?.close();
  }
}
export const GET = handle;
export const POST = handle;
