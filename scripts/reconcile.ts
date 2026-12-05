import { openRuntime } from '../src/server/storage.ts';
const [id, resolution, ...words] = process.argv.slice(2);
const note = words.join(' ').trim();
if (!id || !['accepted', 'not-dispatched'].includes(resolution) || !note) {
  throw new Error('Stop the app, inspect the exact Message-ID in provider logs or local capture, then supply ATTEMPT_ID accepted|not-dispatched "evidence".');
}
const db = openRuntime();
try {
  const result = db.prepare(`UPDATE delivery SET reconciliation=?, status=CASE
    WHEN ?='not-dispatched' THEN 'failed' WHEN mode='capture' THEN 'captured' ELSE 'sent' END
    WHERE id=? AND status='unknown'`).run(note, resolution, id);
  if (!result.changes) throw new Error('No unknown attempt matched.');
  console.log('Recorded reconciliation for',id);
} finally {
  db.close();
}
