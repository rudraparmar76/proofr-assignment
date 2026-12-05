import sample from '../../../examples/riya.json';
import { openCatalog, openRuntime, seedSample } from '../../../src/server/storage.ts';
import { BoardError, readBoard, updateBoard } from '../../../src/server/board.js';
import { mailConfig, sendTest } from '../../../src/server/mail.js';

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
    let selected;
    if (request.method === 'POST') {
      const input = await request.json();
      if (!input || typeof input !== 'object') throw new BoardError('Invalid action.');
      if (input.action === 'send') await sendTest(db,catalog,input,config);
      else selected = updateBoard(db,catalog,input);
    }
    return reply({...readBoard(db,catalog),mail:{mode:config.mode,recipient:config.recipient},selected});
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
