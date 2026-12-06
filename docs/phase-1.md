# Phase 1 release record

**Reviewed 5 December 2026.** The brief calls for a working startup outreach tool, a source repository with setup steps, a separate methodology Google Doc and a short database and founder-email note in the submission form. The submission deadline is 7 December at 18:00 IST. Phase 1 establishes the data and storage that the first self-send will use.

## Catalog reviewed

Seed commit `7921cf9`, JSON Git blob `a6d55b53e7130821eda5da303e62429cb676f8ea`. The 18 employers have 31 named founders or founding-team members, 50 source records, 10 role records and 27 routes. The snapshot view returned nine listed roles and one explicit closure on the review date. A listing describes what an employer published. An offer or placement would require a separate outcome.

Four of 31 people have published individual professional addresses. The best route for another 16 is a shared hiring inbox or application form. The remaining 11 have a directory. The seed records eight positive domain-level MX observations. The research log identifies held leads and coverage gaps. The original batch did not meter research labor, so its cost per 1,000 attempted founders is unknown. [Research decisions and coverage](../data/README.md)

## Three cases for the demo

Riya is a fictional engineering candidate based in India who wants remote work. Her three sample contributions are stored verbatim so a reviewer can trace each example. [Sample résumé projects](../examples/riya.json)

| Case                                              | What a reviewer should see                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Pradrix, relevant remote role                     | Riya wrote the TypeScript API for a payments reconciliation tool. The Full Stack Engineer Intern role asks for a relevant JavaScript or TypeScript project and includes backend API work. Show the three-month unpaid condition and the employer's application form. Identify Rinku Diwakar using the published founding-team designation. [Role and application route](https://pradrix.com/careers/full-stack-engineer-intern) · [Team](https://pradrix.com/about) · [India operations](https://pradrix.com/terms) |
| Coulomb AI, company fits but role is in marketing | Riya's battery anomaly dashboard gives her a specific reason to approach Santanu Mondal, the co-founder and CTO, about battery monitoring. The sampled remote internship is in marketing. Keep the company available for exploration and exclude that role from remote engineering results. [Founder and product](https://www.ycombinator.com/companies/coulomb-ai) · [Role](https://coulomb.ai/JoinUs/MarketingIntern)                                                                                             |
| mytribe, closed                                   | The engineering role page still describes the work and stipend, but also says the positions were filled. Show the closure when inspecting the record and exclude it from open-role results. [Employer listing](https://mytribe.in/careers/engineering-intern)                                                                                                                                                                                                                                                       |

Reopen the role pages before a live demo. The catalog view ages listed roles into a recheck state after 14 days. The next sourcing batch should look for paid remote engineering roles after the first self-send works.

## Verification

- Built a clean archive of commit `42b3617`. Setup opened the committed catalog and created the private runtime with all three sample projects. Rebuilding the public catalog left the private runtime file byte-for-byte intact.
- Rebuilt and compared the snapshot with the JSON seed. Inspected the internship review rows and the founder coverage totals. A test with a deliberately broken founder-source reference rejected the build and preserved the usable snapshot.
- Ran four storage tests covering read-only catalog access, preservation of edited sample contributions after restart, transaction rollback on a partial import and rejection of an unrelated database.
- Checked Git ignore rules for the runtime database, local configuration and private résumé folder.

## Applicant walkthrough

The public Mapped reference was reviewed. The brief also asks the applicant to use the signed-in experience. That walkthrough is pending. After trying it, record what information you supplied, what reason the tool gave for one recommendation and what you changed before sending. Those first-hand observations can inform the methodology Doc. [Mapped](https://mpped.com)
