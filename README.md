# Proofr Outreach

A local internship application board for choosing a founder, selecting a résumé project and tracking outreach. Phase 2 includes two curated opportunities for Riya, a fictional candidate. The board stores movement history and email receipts separately.

## Run the board

From the repository root, use Node.js 24.13 or later. Install the locked dependencies once. The catalog, drafting and local capture work without API keys or external accounts.

```sh
npm ci
npm run setup
npm run dev
```

Setup reports 18 companies, 31 founder or founding-team records and three sample projects. It creates `.runtime/outreach.sqlite` on first use. Running setup again preserves edits. Windows PowerShell users can use `npm.cmd` if local execution policy blocks `npm.ps1`.

Open [the local board](http://127.0.0.1:3000). Choose **Add opportunity**, then **Add to shortlist**. Open the card to inspect the sources, change the selected project and generate a draft. Edit the subject or message and save before using the review-and-test button.

Drag a card between columns or choose its **Application stage** in the details panel. **Applied / contacted** and **In conversation** are progress you record yourself. A self-test adds an entry to the card’s test history. Refreshing the page restores both histories. This is a single-user, loopback-only workspace.

## Test email

The default mode writes an inspectable `.eml` into `.runtime/mail/`. The detail panel shows the intended founder, actual test recipient, Message-ID and outcome. For an inbox self-test, copy `.env.example` to `.env.local`, set `PROOFR_MAIL_MODE=smtp`, configure your own inbox and SMTP credentials, and restart the app. Use an inbox your SMTP account can send from. Review the displayed destination, send once, and compare the received Message-ID with the history entry. An SMTP acceptance and an observed inbox receipt are separate checks.

If the outcome is unknown, stop the app and inspect the provider log, test inbox or local capture for that exact Message-ID. After confirming acceptance or non-dispatch, run the command below with the recorded attempt ID and evidence. Use `not-dispatched` only with affirmative evidence that dispatch failed. An empty inbox alone leaves the result unknown.

```sh
node scripts/reconcile.ts ATTEMPT_ID accepted "provider receipt or capture reference"
```

## Verify the board

```sh
npm test
npm run build
npm run test:board
```

The browser test starts an isolated server on a free port, uses a temporary database and forces local capture. It uses installed Chrome or Edge on Windows. Set `PROOFR_BROWSER_PATH` to a Chromium executable on another system. For a production-mode local session, run `npm start` after the build.

## Verify the research

With Python 3.10 or later, rebuild the snapshot from the editable seed and run the catalog regression test.

```sh
python scripts/build_catalog.py
python scripts/build_catalog.py --check
python -m unittest discover -s tests
```

The application opens `data/startups.sqlite` read-only. Candidate and project records live in the Git-ignored runtime directory. Keep personal source material in `private/` and any future provider configuration in an ignored local environment file.

See the [catalog and coverage](data/README.md), [Phase 1 evidence and open item](docs/phase-1.md), and [release checklist](CHECKLIST.md).
