"""Build or check the standalone, read-only startup research snapshot."""
import argparse
import datetime as dt
import json
import os
import re
import sqlite3
import tempfile
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
SEED = ROOT / "data" / "startups.json"
SNAPSHOT = ROOT / "data" / "startups.sqlite"
CATALOG_ID = 0x50524652
SCHEMA = """
CREATE TABLE company(
 id TEXT PRIMARY KEY, name TEXT NOT NULL, domain TEXT UNIQUE COLLATE NOCASE NOT NULL,
 theme TEXT NOT NULL, product TEXT NOT NULL, product_source TEXT NOT NULL,
 india_operations TEXT NOT NULL, india_source TEXT NOT NULL,
 curation_reason TEXT NOT NULL, research_note TEXT NOT NULL,
 FOREIGN KEY(id,product_source) REFERENCES source(company_id,key) DEFERRABLE INITIALLY DEFERRED,
 FOREIGN KEY(id,india_source) REFERENCES source(company_id,key) DEFERRABLE INITIALLY DEFERRED
);
CREATE TABLE source(
 company_id TEXT NOT NULL REFERENCES company(id), key TEXT NOT NULL, url TEXT NOT NULL,
 locator TEXT NOT NULL, reviewed_on TEXT NOT NULL, PRIMARY KEY(company_id,key),
 UNIQUE(company_id,url)
);
CREATE TABLE founder(
 company_id TEXT NOT NULL, id TEXT NOT NULL, name TEXT NOT NULL COLLATE NOCASE,
 role TEXT NOT NULL, background TEXT NOT NULL, source TEXT NOT NULL,
 PRIMARY KEY(company_id,id), UNIQUE(company_id,name),
 FOREIGN KEY(company_id,source) REFERENCES source(company_id,key)
);
CREATE TABLE opportunity(
 company_id TEXT NOT NULL, id TEXT NOT NULL, title TEXT NOT NULL,
 status TEXT NOT NULL CHECK(status IN ('listed','closed')),
 work_mode TEXT NOT NULL CHECK(work_mode IN ('onsite','hybrid','remote','unknown')),
 location TEXT NOT NULL, conditions TEXT NOT NULL, source TEXT NOT NULL,
 track TEXT NOT NULL, closes_on TEXT,
 PRIMARY KEY(company_id,id), FOREIGN KEY(company_id,source) REFERENCES source(company_id,key)
);
CREATE TABLE contact_route(
 company_id TEXT NOT NULL, kind TEXT NOT NULL CHECK(kind IN
 ('founder_email','hiring_email','careers_page','application_page')),
 source TEXT NOT NULL, destination TEXT NOT NULL, purpose TEXT NOT NULL,
 founder_id TEXT, opportunity_id TEXT,
 CHECK ((kind='founder_email') = (founder_id IS NOT NULL)),
 FOREIGN KEY(company_id,source) REFERENCES source(company_id,key),
 FOREIGN KEY(company_id,founder_id) REFERENCES founder(company_id,id),
 FOREIGN KEY(company_id,opportunity_id) REFERENCES opportunity(company_id,id)
);
CREATE UNIQUE INDEX route_identity ON contact_route(company_id,kind,lower(destination),
 coalesce(founder_id,''),coalesce(opportunity_id,''));
CREATE TABLE mail_domain_check(
 domain TEXT PRIMARY KEY COLLATE NOCASE, checked_on TEXT NOT NULL, method TEXT NOT NULL,
 exchanges_json TEXT NOT NULL
);
CREATE VIEW internship_review AS
 SELECT o.*,s.url,s.reviewed_on,
 CASE WHEN status='closed' OR closes_on < date('now','+5 hours','+30 minutes') THEN 'Listing closed'
 WHEN date(reviewed_on,'+14 days') < date('now','+5 hours','+30 minutes') THEN 'Recheck listing'
 ELSE 'Open internship listed' END AS display_status
 FROM opportunity o JOIN source s ON s.company_id=o.company_id AND s.key=o.source;
CREATE VIEW founder_coverage AS
 SELECT f.company_id,f.id,f.name,CASE
 WHEN EXISTS (SELECT 1 FROM contact_route r WHERE r.company_id=f.company_id AND r.founder_id=f.id)
 THEN 'published_direct'
 WHEN EXISTS (SELECT 1 FROM contact_route r WHERE r.company_id=f.company_id AND r.kind IN ('hiring_email','application_page'))
 THEN 'hiring_inbox_or_form'
 WHEN EXISTS (SELECT 1 FROM contact_route r WHERE r.company_id=f.company_id AND r.kind='careers_page')
 THEN 'directory_only' ELSE 'unresolved' END AS best_route
 FROM founder f;
"""

def date_value(value):
    parsed = dt.date.fromisoformat(value)
    if parsed > dt.datetime.now(dt.timezone(dt.timedelta(hours=5, minutes=30))).date():
        raise ValueError(f"Future observation date: {value}")
    return value

def check_text(row, keys):
    for key in keys.split():
        if not isinstance(row[key], str) or not row[key].strip():
            raise ValueError(f"Missing text for {key}: {row!r}")

def public_link(value):
    url = urlsplit(value)
    if url.scheme != "https" or not url.hostname or url.username or url.password:
        raise ValueError(f"Expected public HTTPS source or application URL: {value}")

def insert(conn, table, row, columns):
    keys = columns.split()
    values = tuple(row[key] for key in keys)
    params = ",".join("?" for _ in keys)
    conn.execute(f"INSERT INTO {table} ({','.join(keys)}) VALUES ({params})", values)

def populate(conn, seed):
    if seed["schema_version"] != 1 or not seed["companies"]:
        raise ValueError("Unsupported or empty catalog")
    conn.execute("PRAGMA foreign_keys = ON")
    conn.executescript(SCHEMA)
    conn.execute(f"PRAGMA application_id = {CATALOG_ID}")
    conn.execute("PRAGMA user_version = 1")
    with conn:
        for c in seed["companies"]:
            check_text(c, "id name domain theme product india_operations curation_reason")
            if c["domain"] != (urlsplit("https://" + c["domain"]).hostname or "") or "." not in c["domain"]:
                raise ValueError(f"Invalid canonical domain: {c['domain']}")
            if not c["founders"] or not c["sources"]:
                raise ValueError(f"Missing founder or evidence for {c['id']}")
            insert(conn, "company", c, "id name domain theme product product_source india_operations india_source curation_reason research_note")
            for source in c["sources"]:
                check_text(source, "key url locator")
                public_link(source["url"])
                date_value(source["reviewed_on"])
                insert(conn, "source", dict(source, company_id=c["id"]), "company_id key url locator reviewed_on")
            for f in c["founders"]:
                check_text(f, "id name role background source")
                insert(conn, "founder", dict(f, company_id=c["id"]), "company_id id name role background source")
            for o in c["opportunities"]:
                check_text(o, "id title location conditions source track")
                if o["closes_on"] is not None:
                    dt.date.fromisoformat(o["closes_on"])
                insert(conn, "opportunity", dict(o, company_id=c["id"]), "company_id id title status work_mode location conditions source track closes_on")
            for route in c["contact_routes"]:
                check_text(route, "source destination purpose")
                if route["kind"].endswith("_email"):
                    if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", route["destination"]):
                        raise ValueError(f"Invalid published email syntax for {c['id']}")
                else:
                    public_link(route["destination"])
                insert(conn, "contact_route", dict(route, company_id=c["id"]), "company_id kind source destination purpose founder_id opportunity_id")
        for check in seed["mail_domain_checks"]:
            date_value(check["checked_on"])
            if not check["exchanges"] or any(not host.strip(". ") for host in check["exchanges"]):
                raise ValueError("Only positive non-null MX observations belong in this table")
            conn.execute("INSERT INTO mail_domain_check VALUES (?,?,?,?)",
                         (check["domain"], check["checked_on"], check["method"], json.dumps(check["exchanges"])))
    if conn.execute("PRAGMA integrity_check").fetchone()[0] != "ok" or conn.execute("PRAGMA foreign_key_check").fetchall():
        raise ValueError("Catalog integrity check failed")

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Validate JSON and compare the existing snapshot without writing")
    args = parser.parse_args()
    seed = json.loads(SEED.read_text(encoding="utf-8-sig"))
    expected = sqlite3.connect(":memory:")
    populate(expected, seed)
    if SNAPSHOT.exists():
        existing = sqlite3.connect(SNAPSHOT.as_uri() + "?mode=ro", uri=True)
        try:
            if existing.execute("PRAGMA application_id").fetchone()[0] != CATALOG_ID:
                raise ValueError("Output path holds a different database")
            if args.check and list(expected.iterdump()) != list(existing.iterdump()):
                raise ValueError("Snapshot differs from the source records. Rebuild it.")
        finally:
            existing.close()
    elif args.check:
        raise FileNotFoundError(SNAPSHOT)
    if not args.check:
        with tempfile.NamedTemporaryFile(dir=SNAPSHOT.parent, delete=False, suffix=".sqlite") as handle:
            temp = Path(handle.name)
        try:
            dest = sqlite3.connect(temp)
            try:
                expected.backup(dest)
            finally:
                dest.close()
            os.replace(temp, SNAPSHOT)
        finally:
            temp.unlink(missing_ok=True)
    for table in ("company", "founder", "source", "opportunity", "contact_route", "mail_domain_check"):
        print(f"{table}: {expected.execute('SELECT count(*) FROM ' + table).fetchone()[0]}")
    for category, n in expected.execute("SELECT best_route,count(*) FROM founder_coverage GROUP BY best_route ORDER BY best_route"):
        print(f"{category}: {n}")
    expected.close()

if __name__ == "__main__":
    main()
