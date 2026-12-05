# Phase 2 application board

Verified against research seed `7921cf9` on 5 December 2026. Run the local board and configure a self-test using the [setup guide](../README.md).

## What the board records

Riya can shortlist the reviewed Coulomb AI founder relationship or the listed Pradrix engineering role when it passes the catalog freshness check. Each card points to the company evidence and the published route. The drawer keeps three decisions visible together: which project to use, which sourced fact supports the outreach, and which recipient will receive the test.

The student owns the five stages: Shortlisted, Preparing, Applied / contacted, In conversation and Closed. Moving a card writes a timestamped stage event. Generating a draft, capturing a test or receiving SMTP acceptance writes no application-stage event. All stages start empty in a fresh workspace.

## Verification

- `npm test` passed eight tests for storage, card moves, draft evidence and delivery handling. The tests include a changed project, competing sends, a rejected SMTP attempt, and an ambiguous attempt that blocks resending even after the draft is edited.
- `npm run build` produced the production app. `npm run test:board` ran the browser through shortlisting, stage selection, editing, local capture, refresh, dragging, and filtering at a 390-pixel viewport. The isolated run produced one email file. It left the student's board untouched.
- `python scripts/build_catalog.py --check` matched the seed. The Python catalog regression test passed. The snapshot still contains 18 companies, 31 founder or founding-team records, 50 source references, 10 roles and 27 contact routes.

## Outstanding evidence

Inbox delivery requires the applicant's SMTP configuration and an observed receipt with the same Message-ID as the stored attempt. The local capture test exercises the message content and recipient controls. No application, reply, interview or offer was inferred from that test.
