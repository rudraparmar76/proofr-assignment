# Proofr Outreach

An internship outreach project for students who want to choose a founder and decide which project from their résumé to lead with. Phase 1 provides the research catalog, private local storage and a fictional candidate. The first email self-send is scheduled for Phase 2.

## Run Phase 1

From the repository root, use Node.js 24.13 or later. The committed catalog is ready to use. These commands need no API key, package download or database account.

```sh
npm run setup
npm test
```

Setup reports 18 companies, 31 founder or founding-team records and three sample projects. It creates `.runtime/outreach.sqlite` on first use. Running setup again preserves edits. Windows PowerShell users can use `npm.cmd` if local execution policy blocks `npm.ps1`.

## Verify the research

With Python 3.10 or later, rebuild the snapshot from the editable seed and run the catalog regression test.

```sh
python scripts/build_catalog.py
python scripts/build_catalog.py --check
python -m unittest discover -s tests
```

The application opens `data/startups.sqlite` read-only. Candidate and project records live in the Git-ignored runtime directory. Keep personal source material in `private/` and any future provider configuration in an ignored local environment file.

See the [catalog and coverage](data/README.md), [Phase 1 evidence and open item](docs/phase-1.md), and [release checklist](CHECKLIST.md).
