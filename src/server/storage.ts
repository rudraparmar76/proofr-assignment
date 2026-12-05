import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

const projectRoot = fileURLToPath(new URL('../../', import.meta.url));
const catalogId = 0x50524652;
const runtimeId = 0x50525654;

export function openCatalog(path = join(projectRoot, 'data', 'startups.sqlite')) {
  const db = new DatabaseSync(path, { readOnly: true });
  try {
    if (db.prepare('PRAGMA application_id').get()?.application_id !== catalogId ||
        db.prepare('PRAGMA user_version').get()?.user_version !== 1) {
      throw new Error('Expected a Proofr research snapshot at schema version 1.');
    }
    return db;
  } catch (error) {
    db.close();
    throw error;
  }
}

export function openRuntime(directory = join(projectRoot, '.runtime')) {
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(join(directory, 'outreach.sqlite'), { timeout: 5000 });
  try {
    db.exec('PRAGMA foreign_keys = ON; BEGIN IMMEDIATE');
    const id = db.prepare('PRAGMA application_id').get()?.application_id;
    const version = db.prepare('PRAGMA user_version').get()?.user_version;
    if (id === 0 && version === 0 && !db.prepare('SELECT 1 FROM sqlite_schema LIMIT 1').get()) {
      db.exec(`
        CREATE TABLE profile (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          is_sample INTEGER NOT NULL CHECK (is_sample IN (0, 1)),
          track TEXT NOT NULL,
          location TEXT NOT NULL,
          work_mode TEXT NOT NULL
        ) STRICT;
        CREATE TABLE project (
          profile_id TEXT NOT NULL REFERENCES profile(id) ON DELETE CASCADE,
          id TEXT NOT NULL,
          name TEXT NOT NULL,
          contribution TEXT NOT NULL,
          PRIMARY KEY (profile_id, id)
        ) STRICT;
        PRAGMA application_id = ${runtimeId};
        PRAGMA user_version = 1;
      `);
    } else if (id !== runtimeId || version !== 1) {
      throw new Error('Unrecognized private database or unsupported schema version.');
    }
    db.exec('COMMIT');
    return db;
  } catch (error) {
    db.close();
    throw error;
  }
}

interface SampleProfile {
  id: string;
  name: string;
  track: string;
  location: string;
  workMode: string;
  projects: { id: string; name: string; contribution: string }[];
}

export function seedSample(db: DatabaseSync, sample: SampleProfile) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const inserted = db.prepare(`
      INSERT INTO profile (id, name, is_sample, track, location, work_mode)
      VALUES (?, ?, 1, ?, ?, ?) ON CONFLICT (id) DO NOTHING
    `).run(sample.id, sample.name, sample.track, sample.location, sample.workMode);
    if (inserted.changes) {
      const insert = db.prepare('INSERT INTO project (profile_id, id, name, contribution) VALUES (?, ?, ?, ?)');
      for (const project of sample.projects) {
        insert.run(sample.id, project.id, project.name, project.contribution);
      }
    }
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}
