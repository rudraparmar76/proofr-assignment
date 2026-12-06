-- Introfolio Supabase Postgres Schema
-- Run this in the Supabase SQL Editor before running scripts/seed_supabase.mjs.

-- ---------------------------------------------------------------------------
-- 1. Public research catalog (replaces data/startups.sqlite)
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS company (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  domain TEXT NOT NULL UNIQUE,
  theme TEXT NOT NULL,
  product TEXT NOT NULL,
  product_source TEXT NOT NULL,
  india_operations TEXT NOT NULL,
  india_source TEXT NOT NULL,
  curation_reason TEXT NOT NULL,
  research_note TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS source (
  company_id TEXT NOT NULL REFERENCES company(id) ON DELETE CASCADE,
  key TEXT NOT NULL,
  url TEXT NOT NULL,
  locator TEXT NOT NULL,
  reviewed_on DATE NOT NULL,
  PRIMARY KEY (company_id, key),
  UNIQUE (company_id, url)
);

CREATE TABLE IF NOT EXISTS founder (
  company_id TEXT NOT NULL REFERENCES company(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  name TEXT NOT NULL,
  role TEXT NOT NULL,
  background TEXT NOT NULL,
  source TEXT NOT NULL,
  PRIMARY KEY (company_id, id),
  UNIQUE (company_id, name),
  FOREIGN KEY (company_id, source) REFERENCES source(company_id, key)
);

CREATE TABLE IF NOT EXISTS opportunity (
  company_id TEXT NOT NULL REFERENCES company(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  title TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('listed', 'closed')),
  work_mode TEXT NOT NULL CHECK (work_mode IN ('onsite', 'hybrid', 'remote', 'unknown')),
  location TEXT NOT NULL,
  conditions TEXT NOT NULL,
  source TEXT NOT NULL,
  track TEXT NOT NULL,
  closes_on DATE,
  PRIMARY KEY (company_id, id),
  FOREIGN KEY (company_id, source) REFERENCES source(company_id, key)
);

CREATE TABLE IF NOT EXISTS contact_route (
  company_id TEXT NOT NULL REFERENCES company(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('founder_email', 'hiring_email', 'careers_page', 'application_page')),
  source TEXT NOT NULL,
  destination TEXT NOT NULL,
  purpose TEXT NOT NULL,
  founder_id TEXT,
  opportunity_id TEXT,
  CHECK ((kind = 'founder_email') = (founder_id IS NOT NULL)),
  FOREIGN KEY (company_id, source) REFERENCES source(company_id, key),
  FOREIGN KEY (company_id, founder_id) REFERENCES founder(company_id, id),
  FOREIGN KEY (company_id, opportunity_id) REFERENCES opportunity(company_id, id)
);

CREATE UNIQUE INDEX IF NOT EXISTS route_identity
  ON contact_route (
    company_id,
    kind,
    lower(destination),
    coalesce(founder_id, ''),
    coalesce(opportunity_id, '')
  );

CREATE TABLE IF NOT EXISTS mail_domain_check (
  domain TEXT PRIMARY KEY,
  checked_on DATE NOT NULL,
  method TEXT NOT NULL,
  exchanges_json JSONB NOT NULL
);

CREATE OR REPLACE VIEW internship_review AS
SELECT
  o.*,
  s.url,
  s.reviewed_on,
  CASE
    WHEN o.status = 'closed' OR o.closes_on < (now() AT TIME ZONE 'Asia/Kolkata')::date
      THEN 'Listing closed'
    WHEN (s.reviewed_on + INTERVAL '14 days')::date < (now() AT TIME ZONE 'Asia/Kolkata')::date
      THEN 'Recheck listing'
    ELSE 'Open internship listed'
  END AS display_status
FROM opportunity o
JOIN source s ON s.company_id = o.company_id AND s.key = o.source;

CREATE OR REPLACE VIEW founder_coverage AS
SELECT
  f.company_id,
  f.id,
  f.name,
  CASE
    WHEN EXISTS (SELECT 1 FROM contact_route r WHERE r.company_id = f.company_id AND r.founder_id = f.id)
      THEN 'published_direct'
    WHEN EXISTS (SELECT 1 FROM contact_route r WHERE r.company_id = f.company_id AND r.kind IN ('hiring_email', 'application_page'))
      THEN 'hiring_inbox_or_form'
    WHEN EXISTS (SELECT 1 FROM contact_route r WHERE r.company_id = f.company_id AND r.kind = 'careers_page')
      THEN 'directory_only'
    ELSE 'unresolved'
  END AS best_route
FROM founder f;

-- ---------------------------------------------------------------------------
-- 2. Private student accounts & runtime workspace (replaces SQLite runtime)
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS account (
  id UUID PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  salt TEXT NOT NULL,
  verifier TEXT NOT NULL,
  legacy BOOLEAN NOT NULL DEFAULT false
);

CREATE TABLE IF NOT EXISTS session (
  digest TEXT PRIMARY KEY,
  account_id UUID NOT NULL REFERENCES account(id) ON DELETE CASCADE,
  expires BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS auth_window (
  bucket TEXT PRIMARY KEY,
  until_ms BIGINT NOT NULL,
  attempts INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS profile (
  account_id UUID NOT NULL REFERENCES account(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  name TEXT NOT NULL,
  is_sample BOOLEAN NOT NULL DEFAULT false,
  track TEXT NOT NULL,
  location TEXT NOT NULL,
  work_mode TEXT NOT NULL,
  education TEXT NOT NULL DEFAULT '',
  employers TEXT NOT NULL DEFAULT '',
  skills TEXT NOT NULL DEFAULT '',
  interests TEXT NOT NULL DEFAULT '',
  goal TEXT NOT NULL DEFAULT 'Discuss relevant work',
  paid_only BOOLEAN NOT NULL DEFAULT false,
  version INTEGER NOT NULL DEFAULT 1,
  portfolio_url TEXT NOT NULL DEFAULT '',
  PRIMARY KEY (account_id, id)
);

CREATE TABLE IF NOT EXISTS project (
  account_id UUID NOT NULL,
  profile_id TEXT NOT NULL,
  id TEXT NOT NULL,
  name TEXT NOT NULL,
  contribution TEXT NOT NULL,
  original TEXT NOT NULL DEFAULT '',
  PRIMARY KEY (account_id, profile_id, id),
  FOREIGN KEY (account_id, profile_id) REFERENCES profile(account_id, id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS application (
  id TEXT PRIMARY KEY,
  account_id UUID NOT NULL,
  profile_id TEXT NOT NULL,
  project_id TEXT NOT NULL,
  company_id TEXT NOT NULL,
  founder_id TEXT NOT NULL,
  role_id TEXT NOT NULL,
  stage TEXT NOT NULL DEFAULT 'shortlist'
    CHECK (stage IN ('shortlist', 'preparing', 'applied', 'conversation', 'closed')),
  revision INTEGER NOT NULL DEFAULT 1,
  subject TEXT,
  body TEXT,
  draft_evidence TEXT,
  draft_method TEXT NOT NULL DEFAULT 'template',
  search_preferences JSONB NOT NULL DEFAULT '{}'::jsonb,
  follow_up DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (account_id, profile_id, company_id, founder_id, role_id),
  FOREIGN KEY (account_id, profile_id, project_id)
    REFERENCES project(account_id, profile_id, id)
);

CREATE TABLE IF NOT EXISTS movement (
  id BIGSERIAL PRIMARY KEY,
  application_id TEXT NOT NULL REFERENCES application(id) ON DELETE CASCADE,
  stage TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS delivery (
  id TEXT PRIMARY KEY,
  application_id TEXT NOT NULL REFERENCES application(id) ON DELETE CASCADE,
  draft_hash TEXT NOT NULL,
  mode TEXT NOT NULL CHECK (mode IN ('capture', 'smtp')),
  recipient TEXT NOT NULL,
  intended_founder TEXT NOT NULL,
  message_id TEXT NOT NULL,
  reconciliation TEXT,
  status TEXT NOT NULL CHECK (status IN ('unknown', 'captured', 'sent', 'failed')),
  eml_content TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS one_dispatch
  ON delivery (application_id, draft_hash, mode)
  WHERE status <> 'failed';

CREATE TABLE IF NOT EXISTS match_review (
  id TEXT PRIMARY KEY,
  account_id UUID NOT NULL,
  profile_id TEXT NOT NULL,
  company_id TEXT NOT NULL,
  founder_id TEXT NOT NULL,
  role_id TEXT NOT NULL,
  application_id TEXT REFERENCES application(id) ON DELETE CASCADE,
  UNIQUE (account_id, profile_id, company_id, founder_id, role_id),
  FOREIGN KEY (account_id, profile_id) REFERENCES profile(account_id, id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS composition (
  application_id TEXT NOT NULL REFERENCES application(id) ON DELETE CASCADE,
  cache_key TEXT NOT NULL,
  plan JSONB NOT NULL,
  tokens INTEGER NOT NULL,
  latency_ms INTEGER NOT NULL,
  PRIMARY KEY (application_id, cache_key)
);

-- ---------------------------------------------------------------------------
-- 3. Row-Level Security (RLS)
-- ---------------------------------------------------------------------------

ALTER TABLE company ENABLE ROW LEVEL SECURITY;
ALTER TABLE source ENABLE ROW LEVEL SECURITY;
ALTER TABLE founder ENABLE ROW LEVEL SECURITY;
ALTER TABLE opportunity ENABLE ROW LEVEL SECURITY;
ALTER TABLE contact_route ENABLE ROW LEVEL SECURITY;
ALTER TABLE mail_domain_check ENABLE ROW LEVEL SECURITY;

ALTER TABLE account ENABLE ROW LEVEL SECURITY;
ALTER TABLE session ENABLE ROW LEVEL SECURITY;
ALTER TABLE auth_window ENABLE ROW LEVEL SECURITY;
ALTER TABLE profile ENABLE ROW LEVEL SECURITY;
ALTER TABLE project ENABLE ROW LEVEL SECURITY;
ALTER TABLE application ENABLE ROW LEVEL SECURITY;
ALTER TABLE movement ENABLE ROW LEVEL SECURITY;
ALTER TABLE delivery ENABLE ROW LEVEL SECURITY;
ALTER TABLE match_review ENABLE ROW LEVEL SECURITY;
ALTER TABLE composition ENABLE ROW LEVEL SECURITY;

-- Public read-only access to the research catalog
CREATE POLICY catalog_public_read_company ON company FOR SELECT USING (true);
CREATE POLICY catalog_public_read_source ON source FOR SELECT USING (true);
CREATE POLICY catalog_public_read_founder ON founder FOR SELECT USING (true);
CREATE POLICY catalog_public_read_opportunity ON opportunity FOR SELECT USING (true);
CREATE POLICY catalog_public_read_route ON contact_route FOR SELECT USING (true);
CREATE POLICY catalog_public_read_mx ON mail_domain_check FOR SELECT USING (true);

-- Explicit grants for Supabase roles
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT SELECT ON company, source, founder, opportunity, contact_route, mail_domain_check, internship_review, founder_coverage TO anon, authenticated;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;

