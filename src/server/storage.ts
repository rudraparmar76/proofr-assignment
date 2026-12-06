import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
const projectRoot = process.cwd();
const catalogId = 0x50524652;
const runtimeId = 0x50525654;

export function openCatalog(
  path = join(projectRoot, "data", "startups.sqlite"),
) {
  const db = new DatabaseSync(path, { readOnly: true });
  try {
    if (
      db.prepare("PRAGMA application_id").get()?.application_id !== catalogId ||
      db.prepare("PRAGMA user_version").get()?.user_version !== 1
    ) {
      throw new Error(
        "Expected a Proofr research snapshot at schema version 1.",
      );
    }
    return db;
  } catch (error) {
    db.close();
    throw error;
  }
}

export function openRuntime(
  directory = process.env.PROOFR_RUNTIME_DIR || join(projectRoot, ".runtime"),
) {
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(join(directory, "outreach.sqlite"), {
    timeout: 5000,
  });
  try {
    db.exec("PRAGMA foreign_keys = ON; BEGIN IMMEDIATE");
    const id = db.prepare("PRAGMA application_id").get()?.application_id;
    const version = db.prepare("PRAGMA user_version").get()?.user_version;
    if (
      id === 0 &&
      version === 0 &&
      !db.prepare("SELECT 1 FROM sqlite_schema LIMIT 1").get()
    ) {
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
    } else if (
      id !== runtimeId ||
      ![1, 2, 3, 4, 5, 6, 7, 8].includes(Number(version))
    ) {
      throw new Error(
        "Unrecognized private database or unsupported schema version.",
      );
    }
    if (Number(version) < 2) {
      db.exec(`
        CREATE TABLE application (
          id TEXT PRIMARY KEY, profile_id TEXT NOT NULL, project_id TEXT NOT NULL,
          company_id TEXT NOT NULL, founder_id TEXT NOT NULL, role_id TEXT NOT NULL,
          stage TEXT NOT NULL DEFAULT 'shortlist'
            CHECK(stage IN ('shortlist','preparing','applied','conversation','closed')),
          revision INTEGER NOT NULL DEFAULT 1, subject TEXT, body TEXT, draft_evidence TEXT,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          UNIQUE(profile_id, company_id, founder_id, role_id),
          FOREIGN KEY(profile_id,project_id) REFERENCES project(profile_id,id)
        ) STRICT;
        CREATE TABLE movement (
          id INTEGER PRIMARY KEY, application_id TEXT NOT NULL REFERENCES application(id),
          stage TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        ) STRICT;
        CREATE TABLE delivery (
          id TEXT PRIMARY KEY, application_id TEXT NOT NULL REFERENCES application(id),
          draft_hash TEXT NOT NULL, mode TEXT NOT NULL CHECK(mode IN ('capture','smtp')),
          recipient TEXT NOT NULL, intended_founder TEXT NOT NULL, message_id TEXT NOT NULL, reconciliation TEXT,
          status TEXT NOT NULL CHECK(status IN ('unknown','captured','sent','failed')),
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        ) STRICT;
        CREATE UNIQUE INDEX one_dispatch ON delivery(application_id, draft_hash, mode)
          WHERE status <> 'failed';
        CREATE INDEX moves_by_card ON movement(application_id,id);
        PRAGMA user_version = 2;
      `);
    }
    if (Number(version) < 3) {
      db.exec(`
        ALTER TABLE profile ADD COLUMN education TEXT NOT NULL DEFAULT '';
        ALTER TABLE profile ADD COLUMN employers TEXT NOT NULL DEFAULT '';
        ALTER TABLE profile ADD COLUMN skills TEXT NOT NULL DEFAULT '';
        ALTER TABLE profile ADD COLUMN interests TEXT NOT NULL DEFAULT '';
        ALTER TABLE profile ADD COLUMN goal TEXT NOT NULL DEFAULT 'Discuss relevant work';
        ALTER TABLE profile ADD COLUMN paid_only INTEGER NOT NULL DEFAULT 0 CHECK(paid_only IN (0,1));
        ALTER TABLE profile ADD COLUMN version INTEGER NOT NULL DEFAULT 1;
        ALTER TABLE project ADD COLUMN original TEXT NOT NULL DEFAULT '';
        UPDATE project SET original=contribution;
        PRAGMA user_version=3;
      `);
    }
    if (Number(version) < 4) {
      db.exec(`
        CREATE TABLE match_review (
          id TEXT PRIMARY KEY, profile_id TEXT NOT NULL REFERENCES profile(id) ON DELETE CASCADE,
          company_id TEXT NOT NULL, founder_id TEXT NOT NULL, role_id TEXT NOT NULL,
          application_id TEXT REFERENCES application(id) ON DELETE CASCADE,
          UNIQUE(profile_id,company_id,founder_id,role_id)
        ) STRICT;
        PRAGMA user_version=4;
      `);
    }
    if (Number(version) < 5) {
      db.exec(`
        ALTER TABLE application ADD COLUMN draft_method TEXT NOT NULL DEFAULT 'template';
        CREATE TABLE composition (
          application_id TEXT NOT NULL REFERENCES application(id) ON DELETE CASCADE,
          cache_key TEXT NOT NULL, plan TEXT NOT NULL, tokens INTEGER NOT NULL, latency_ms INTEGER NOT NULL,
          PRIMARY KEY(application_id,cache_key)
        ) STRICT;
        PRAGMA user_version=5;
      `);
    }
    if (Number(version) < 6) {
      db.exec(
        "ALTER TABLE application ADD COLUMN search_preferences TEXT NOT NULL DEFAULT '{}'; PRAGMA user_version=6;",
      );
    }
    if (Number(version) < 7) {
      db.exec(`
        ALTER TABLE application ADD COLUMN follow_up TEXT;
        PRAGMA user_version=7;
      `);
    }
    if (Number(version) < 8) {
      db.exec(`
        ALTER TABLE profile ADD COLUMN portfolio_url TEXT NOT NULL DEFAULT '';
        PRAGMA user_version=8;
      `);
    }
    db.exec("COMMIT");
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
  db.exec("BEGIN IMMEDIATE");
  try {
    const inserted = db
      .prepare(
        `
      INSERT INTO profile (id, name, is_sample, track, location, work_mode)
      VALUES (?, ?, 1, ?, ?, ?) ON CONFLICT (id) DO NOTHING
    `,
      )
      .run(
        sample.id,
        sample.name,
        sample.track,
        sample.location,
        sample.workMode,
      );
    if (inserted.changes) {
      const insert = db.prepare(
        "INSERT INTO project (profile_id, id, name, contribution, original) VALUES (?, ?, ?, ?, ?)",
      );
      for (const project of sample.projects) {
        insert.run(
          sample.id,
          project.id,
          project.name,
          project.contribution,
          project.contribution,
        );
      }
    }
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}
