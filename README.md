# Introfolio

A local internship application board for choosing a founder, selecting a résumé project and tracking outreach. Each account uses its owner’s confirmed résumé, projects, drafts and board history. [How it works](http://127.0.0.1:3000/how-it-works) walks through a fictional example with Riya.

## Run the board

From the repository root, use Node.js 24.13 or later. Install the locked dependencies once. The catalog, drafting and local capture work without API keys or external accounts.

```sh
npm ci
npm run setup
npm run dev
```

Setup reports 43 companies, 81 founder or founding-team records and three sample projects. It creates `.runtime/outreach.sqlite` on first use. Running setup again preserves edits. Windows PowerShell users can use `npm.cmd` if local execution policy blocks `npm.ps1`.

Open [Introfolio](http://127.0.0.1:3000). Choose **Get started** to create a local account with an email and a password of at least 12 characters. Returning users can choose **Log in**. Email serves as a local username. The app has no email verification or password reset service. Sessions expire after seven days, and **Log out** revokes the current session.

After confirming your résumé, compare up to three founder matches. Returning users go straight to their own board. Choose **Find opportunities** to compare matches, select an existing project and **Save** the pair. On mobile, swipe right to save or left to skip. Undo restores the last reversible choice. A card with subsequent work stays on the board. Choose **Open card** to edit a draft and review the test destination.

On your first visit, upload a text-based PDF (up to 5 MB and 30 pages), paste text, or fill in the fields. Review each suggested fact and your individual contributions. Set your track, work mode, required location and outreach goal, then choose **Review profile**. Check your contributions and preferences, then choose **Confirm facts and find matches**. Scanned or unreadable files fall back to paste or manual entry. **Edit profile** lets you change or delete your personal workspace.

**Explore founders** and **Listed internships** each show up to three companies. The local matcher gives three points for project/problem overlap, two for a demonstrated skill or one for an interest. It takes the strongest signal and adds one point for related work in the founder’s documented background. Each result shows its supporting facts. Work mode, track, location, freshness and documented pay are independent listing filters. Employer conditions remain visible for review. The matching vocabulary covers selected concepts in this research catalog. Unrecognized terms can yield an empty result.

Drag a card between columns or choose its **Application stage** in the details panel. **Applied / contacted** and **In conversation** are progress you record yourself. A self-test adds an entry to the card’s test history. Refreshing the page restores both histories. Open a card to set or clear a follow-up date. Due and overdue reminders appear on the board in the current filter, using this computer’s calendar. Closing the card clears its reminder. Reminders are in-app only. The server accepts local requests only.

In **Find opportunities**, search for a company, founder, role or keyword. Use the inline filters to change your search while keeping your profile defaults. **View all 19 listings** opens the catalog with status, terms, source dates and an explanation of how each role compares with those defaults. **Sources and checks** shows dated founder and India evidence, listing freshness, the published contact type and the employer’s instructions. Email routes distinguish domain routing from mailbox delivery. Open **Founder and project fit** to inspect the evidence. Saving a recommended role preserves its selected project and the search preferences used to find it.

## Existing local boards

New accounts use separate databases in `.runtime/accounts/<id>/`. The local account registry stores salted scrypt password hashes and session digests in `.runtime/accounts.sqlite`. The original board in `.runtime/outreach.sqlite` stays separate. To give one registered account access to that board, the machine owner can stop the server and run `node scripts/legacy-board.js attach ACCOUNT_EMAIL` with the intended account’s email. Restart the server and log in. This switches which board the account opens. Both databases stay in place. Only the original personal profile is shown. Earlier sample cards stay stored separately. Use `detach` in the same command to switch back.

## Test email

**Optional Gemini drafting.** Set `GEMINI_API_KEY` in the Git-ignored `.env.local` and restart the app. From a saved card, choose **Draft with AI** and inspect the exact fields. Confirming requests a Gemini 3.8 Flash composition. The server validates the cited fields and wording and inserts the confirmed contribution and company fact verbatim. The greeting and signature are added locally. The editor also offers a key-free template. Repeating a request for the same card, model, prompt version and inputs reuses the saved composition. Quotas depend on the API project. Free-tier data terms apply to excerpts shared with Google. [Model pricing](https://ai.google.dev/gemini-api/docs/pricing) · [Rate limits](https://ai.google.dev/gemini-api/docs/rate-limits) · [Data terms](https://ai.google.dev/gemini-api/terms)

The default mode writes an inspectable `.eml` into the `mail/` folder beside the account’s board database. The detail panel shows the intended founder, actual test recipient, Message-ID and outcome. For an inbox self-test, copy `.env.example` to `.env.local`, set `PROOFR_MAIL_MODE=smtp`, configure your own inbox and SMTP credentials, and restart the app. All local accounts share the configured test destination. Review the displayed destination, send once, and compare the received Message-ID with the history entry. An SMTP acceptance and an observed inbox receipt are separate checks.

If the outcome is unknown, stop the app and inspect the provider log, test inbox or local capture for that exact Message-ID. After confirming acceptance or non-dispatch, run the command below with the recorded attempt ID and evidence. Use `not-dispatched` only with affirmative evidence that dispatch failed. An empty inbox alone leaves the result unknown.

```sh
node scripts/reconcile.ts --account ACCOUNT_EMAIL ATTEMPT_ID accepted "provider receipt or capture reference"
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
