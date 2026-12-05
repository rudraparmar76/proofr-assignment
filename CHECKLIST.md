# Build and release checklist

Use this checklist for each release. Record the date, seed revision, commands, observed counts and unresolved issues in the release notes. An unchecked box is work to perform. These boxes do not assert that the application has shipped.

## 1. Before research

- [ ] Choose the applicant’s genuine target sectors and define India inclusion criteria. Identify gaps by discipline, geography, work mode and employer size.
- [ ] Check permitted sources. Open a batch log for sources examined, accepted/held candidates, reasons, time and expenses.
- [ ] Deduplicate the proposed company against canonical domain and known aliases. Reuse stable IDs for updates.

## 2. Before admitting a record

- [ ] Locate India operations and a concrete product/use case in a readable source. Save a URL, section note and actual check date.
- [ ] Verify founder identity, title and professional background. A founder of a subsidiary/product is distinct from a founder of the employer.
- [ ] Inspect the careers index and any individual listing before assigning role, track, mode, deadline, location or eligibility. Check for closure language on a live page.
- [ ] Record the best application channel and its purpose. Tie named founder addresses to the correct individual. Check displayed text against link targets when available. Hold conflicting email addresses.
- [ ] Follow source restrictions and keep private or inferred contact information out of the published seed. Record syntax and dated domain-level checks separately. Mailbox delivery stays unknown.
- [ ] Check whether evidence supports each displayed claim independently. Record missing, contradictory and stale findings; avoid filling gaps with guesses.

## 3. Build and refresh the snapshot

- [ ] Change the JSON, then run `python scripts/build_catalog.py` and `python scripts/build_catalog.py --check` from the repository root.
- [ ] Inspect `internship_review` for role-specific openings, closures, unknown modes, expired deadlines and listings due for recheck. Reopen every active role used in the demo.
- [ ] Inspect `founder_coverage`; direct + shared hiring inbox/form + directory only + unresolved must equal distinct founder records. Multiple contacts for one person count once.
- [ ] Review changed high-impact sources. Confirm that a second build produces the same logical records. Confirm a broken source reference fails and leaves the valid snapshot intact.
- [ ] Publish aggregate coverage and costs with denominators. Identify segments the sample underrepresents and the next research batch. Keep source checks and research labor separate from model inference.

## 4. Build and test the experience

- [ ] Clean setup runs with no API key. A real sample and a manual/pasted résumé both reach a shortlist. Unreadable PDFs can recover through paste.
- [ ] Each match shows candidate evidence, company evidence, founder role, hiring status and route. A remote marketing listing cannot satisfy a remote software-engineering search.
- [ ] A closed internship remains inspectable but is excluded from open-role results. A company with no researched listing can still appear for exploration.
- [ ] Switch between two résumé projects, save, reopen and draft. Verify the draft follows the saved choice. Skip and Undo work by touch and keyboard.
- [ ] Change a contributing fact; the old approval expires. Unsupported metrics or individual ownership do not appear. Manual drafting works if the LLM hits quota.
- [ ] Test server-side recipient enforcement, repeat clicks, refresh, ambiguous transport failure and wrong client-supplied recipient. Inspect one actual self-test receipt. Never exercise founder addresses.
- [ ] Keep runtime data separate from the seed. Rebuild while a saved draft exists and confirm it survives. Public artifacts contain no secrets, actual CVs or identifying participant notes.

## 5. Hand off to Proofr

- [ ] Time a clean walkthrough. Include a relevant founder, a wrong or closed match, a project swap, and a real self-test.
- [ ] If participants are available, record observed choices, corrections and one improvement. Identify untested hypotheses. Keep an optional demo clearly labeled.
- [ ] Verify the tool or GitHub setup link, short README and public methodology Google Doc. Use the brief’s nine headings, in order.
- [ ] Fill the form with actual counts, founder-email method and cost assumptions, applicant details, portfolio and hours. Check viewer access. The owner authorizes any external submission.
