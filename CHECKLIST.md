# Build and release checklist

Update this checklist in the same commit as each verified deliverable. If an item is only partly complete, split it and leave the remaining work open. Record the date, seed revision, commands, observed counts and unresolved issues in the release notes.

Phase 1 was verified on 5 December 2026 against seed commit `7921cf9`. Checked items below refer to that snapshot. [Verification and demo sources](docs/phase-1.md)

Phase 2 uses the same seed. Local board and email capture verification is recorded below. Personal inbox receipt is pending. [Phase 2 release notes](docs/phase-2.md)

[Phase 7 research log](docs/phase-7.md) covers the 6 December expansion. The checklist below includes historical checks on earlier snapshots.

## Submission handoff · 6 December 2026

- [x] Put the canonical hosted link, walkthrough, nine-section [methodology](docs/methodology.md), architecture diagram and local setup in the [README](README.md). Check all 19 relative links across those two files.
- [x] Verify the canonical homepage and example page (200) and the seekable walkthrough (206). In a signed-out browser the older Vercel URL redirected to `introfolio-assignment.vercel.app`. At the final address the board API required login (401) and an empty login form reached input validation (400).
- [x] Run `npm test` (21 passed), `npm run build`, and `npm run test:production` (one mock-database smoke test passed). Run `python scripts/build_catalog.py --check` and `python -m unittest discover -s tests` (one passed). Seed `0249890` contains 43 companies, 81 people, 19 role records, 110 sources and 62 contact routes.
- [x] Review tracked paths and scan reachable Git history for common credential formats and sensitive configuration filenames before handoff. The scan reported zero matches. The private form worksheet and local configuration are ignored.
- [ ] Owner to arrange access before submitting the form. Signed-out checks returned 404 for the private repository and 401 for the Google Doc export. Open the Doc as a signed-out viewer after changing its sharing setting.

## Vercel release readiness · 6 December 2026

- [x] Add a regression test for the published submission alias. Before the fix, anonymous GET requests to the hosted board API returned a hostname error (403). All 21 Node tests pass with the alias accepted on production and same-origin write checks retained.

- [x] Check the production homepage, signup, login and example pages. Signed-out board requests redirect to login and the board API returns 401. At revision `16a78d6`, the video returned HTML because the deployment excluded MP4 files. Allow only the tracked public walkthrough through the MP4 exclusion.
- [x] Verify the public walkthrough after revision `26a6df4`. A range request returned HTTP 206, `video/mp4`, bytes 0–31 of 3,800,062 and the MP4 `ftyp` signature.

Current runtime uses Supabase, Groq and downloadable email captures. Earlier SQLite, Gemini, SMTP and browser results are historical. Research seed revision `0249890`.

- [x] Run `npm run setup` against the configured Supabase project. Private schema checks returned no rows. Public counts matched the seed with 43 companies, 81 founders, 19 roles, 62 routes, 110 sources and 9 mail domain checks.
- [x] Run `npm test` (20 passed), including simulated cross-account card access, host and origin restrictions and the 3 MB PDF upload limit.
- [x] Run `npm run build` and `npm run test:production`. Verify signup, secure session cookies, cross-origin rejection, account checks and logout using the built app with a simulated Vercel host and database.
- [ ] Configure Vercel production variables, deploy and verify the actual HTTPS domain with two synthetic accounts. Check login, profile isolation, card and download access, logout, refresh and redeploy persistence.
- [ ] Port the legacy browser assertions to an isolated Supabase test project and rerun the complete desktop and mobile workflow.
- [ ] Verify the current draft preview discloses Groq processing and expose a key-free draft option when the provider is unavailable.

## 1. Before research

- [x] Define the India operations criteria and document coverage gaps for the next research batch. [Catalog research decisions](data/README.md)
- [x] Record Khatabook as the applicant’s personal company choice in the methodology and explain the engineering criteria used for the wider shortlist.
- [ ] Record additional personal target-sector preferences if supplied by the applicant.
- [ ] Complete the applicant’s signed-in Mapped walkthrough and record firsthand observations.
- [x] Check permitted sources. Open a batch log for sources examined, accepted/held candidates, reasons, time and expenses.
- [x] Deduplicate the proposed company against canonical domain and known aliases. Reuse stable IDs for updates.

## 2. Before admitting a record

- [x] Locate India operations and a concrete product/use case in a readable source. Save a URL, section note and actual check date.
- [ ] Verify founder identity, title and professional background. A founder of a subsidiary/product is distinct from a founder of the employer.
- [x] Inspect the careers index and any individual listing before assigning role, track, mode, deadline, location or eligibility. Check for closure language on a live page.
- [ ] Record the best application channel and its purpose. Tie named founder addresses to the correct individual. Check displayed text against link targets when available. Hold conflicting email addresses.
- [x] Follow source restrictions and keep private or inferred contact information out of the published seed. Record syntax and dated domain-level checks separately. Mailbox delivery stays unknown.
- [ ] Check whether evidence supports each displayed claim independently. Record missing, contradictory and stale findings; avoid filling gaps with guesses.

- [x] Review 50 new founder identities against YC company pages. Show a role alone where the biography is sparse. Withhold one disputed executive title and the ClickPe internship.
- [ ] Recheck final Fabric and Google form availability before demo. The employer instructions were readable on the listings.

## 3. Build and refresh the snapshot

- [x] Build and compare the 6 December expansion with the seed and run catalog regression tests. Count 43 companies, 81 founder records, 17 listed roles and one closure.

- [x] On 6 December, recheck the three Phase 3 demo listings and the Coulomb founder profile, rebuild the seed and verify the snapshot. The catalog retains nine listed roles and one explicit closure.

- [x] Build from the JSON seed with `python scripts/build_catalog.py` and verify with `python scripts/build_catalog.py --check`. Repeat after seed edits.
- [x] Inspect `internship_review` for status, mode and freshness. Reopen the demo sources. The snapshot returned nine listed roles and one closed role.
- [x] Reconcile `founder_coverage` against all 31 people. Four had a direct address, 16 had a hiring inbox or form, 11 had a directory only and zero were unresolved.
- [x] Review the demo evidence, verify a repeat build against the seed and confirm that a broken source reference leaves the valid snapshot intact.
- [x] Publish coverage with denominators and identify the next research batch. [Catalog coverage and gaps](data/README.md)
- [x] Estimate cost per 1,000 attempted founders from a metered batch, including unsuccessful attempts. The baseline batch did not capture labor time.

- [x] Reopen the employer-posted Coulomb battery modelling internship and YC jobs directory. Record remote work and unspecified eligible countries. Final totals are 19 roles including 18 listed and one closed, with 110 source references and 62 contact routes.

## 4. Build and test the experience

- [x] Verify Sources and checks in the production browser flow, including Cityfurnish’s specific Fabric instructions and mobile card width. Verify catalog filters, account isolation, saved cards, draft review and capture. The production build, 16 Node tests, Python catalog tests and desktop/mobile walkthrough passed.

- [x] Move Riya’s fictional résumé and founder example to **How it works**. Check the live homepage, signup, login and example page and verify the public link in Chromium on 6 December 2026.
- [x] Verify that a new account starts with personal intake, even for a legacy sample query. Review and edit a pasted résumé, confirm it, see automatic matches, reopen the board after login, delete the personal profile and its capture, then repeat intake with a PDF. Check mobile width and account isolation.
- [x] Verify an overdue follow-up survives refresh and appears on the board. Migrate a temporary version 6 board with a saved draft, reject an invalid date and clear a reminder on closing a card.

- [x] Review Introfolio’s landing page at 1360 and 390 pixels, including the sample project, sourced founder match and exploratory status. Follow signup to the application board and verify returning login, invalid passwords and logout across two tabs.
- [x] Verify signed-out access is blocked, logout revokes the session, a second account has an empty board, and a stale tab cannot write to another account. Test duplicate registration and reversible access to the original board with temporary accounts. Production build and isolated Chromium walkthrough passed on 6 December 2026.

- [x] Open **Find opportunities** from both the board header and the empty shortlist column, then verify the labeled finder and its search flow in the production browser walkthrough.

- [x] Verify catalog cards, founder/project explanations, keyword search before ranking, combined track and status filters, empty results, and saving a match under temporary search preferences. Verified the production desktop walkthrough and the 390-pixel mobile catalog on 6 December 2026.

- [x] Exercise deterministic founder–project scoring, independent role eligibility, confirmed personal profile storage and deletion, and preservation of the selected project and outreach goal in a draft.

- [x] Run setup from a clean checkout without an API key. Seed the fictional Riya profile and three projects. Verify that rerunning setup preserves edited contributions.
- [x] Test PDF extraction, unreadable-PDF recovery through paste, confirmation, shortlisting, reload and personal-profile deletion using a fictional candidate in an isolated browser session.
- [ ] Observe a student using their own résumé through shortlisting.
- [x] Show the confirmed candidate fact, sourced employer evidence, founder role, hiring status and route. Verify that remote marketing is excluded from a remote engineering search.
- [x] Exclude closed listings from eligible results, retain them in the researched listing details and allow company exploration without an opening.
- [x] Choose a different existing résumé project and verify that the saved card and draft use the chosen contribution.
- [x] Verify three-column comparison at desktop width, left/right swipe and tap Undo at mobile width, keyboard Skip/Save/Undo, and opening the saved Kanban card. Tested in Chromium on 6 December 2026.
- [x] Verify current evidence and consent before Gemini composition, cache reuse, rejection of unsupported claims and citations, and preservation of edits during a simulated quota failure or project change. Verify the key-free template and browser preview.
- [ ] Verify a live Groq response with synthetic facts after consent. Adapter tests use simulated responses.
- [x] Persist the selected founder and project, manual Kanban moves and local self-test attempts in the private store. Reopening the store restores the stage and movement history.
- [x] In a browser, add an exploratory opportunity, change its stage using the selector and drag-and-drop, save an edited draft, capture one test and refresh. Verify the saved stage, subject and test history. Check filtering and horizontal layout at mobile width.
- [x] Test fixed envelope and message recipients, rejected recipient overrides, concurrent sends, retry after rejection and duplicate suppression after an ambiguous result. Inspect a locally captured email.
- [ ] Inspect one actual self-test in the applicant's inbox and compare its Message-ID with the stored attempt. Never exercise founder addresses.
- [x] Open the research catalog read-only, rebuild it and confirm the private runtime database containing the sample profile and projects stays byte-for-byte intact.
- [x] Verify Git ignores the runtime database, local configuration and private résumé folder.
- [ ] Rebuild while a saved draft exists and confirm the draft survives. Inspect the final submission artifacts for secrets, actual CVs and identifying participant notes.

## 5. Hand off to Proofr

- [ ] Time a clean walkthrough. Include a relevant founder, a wrong or closed match, a project swap, and a real self-test.
- [ ] If participants are available, record observed choices, corrections and one improvement. Identify untested hypotheses. Keep an optional demo clearly labeled.
- [x] Check the hosted tool landing page, README, Tally questions and private methodology draft. Verify all nine headings in order and inspect the exported three-page document.
- [ ] Enable viewer access to the methodology and provide reviewers with source access. Check both links signed out or with the intended reviewer account. The repository is private.
- [ ] Fill the form with actual counts, founder-email method and cost assumptions, applicant details, portfolio and hours. Check viewer access. The owner authorizes any external submission.
