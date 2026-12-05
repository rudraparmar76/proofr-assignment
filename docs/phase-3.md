# Phase 3 release record

Verified on 6 December 2026 against catalog revision `78f5068`. The snapshot contains 18 companies, 31 people, 50 source references, 10 roles and 27 contact routes. The sample and personal workspace each retain their own projects, applications and drafts on this computer.

## Matching walkthrough

- In Riya’s sample, the battery dashboard and Coulomb AI’s battery-monitoring product earn three points for project overlap. Santanu Mondal’s documented battery management experience adds the fourth point. [Founder and company evidence](https://www.ycombinator.com/companies/coulomb-ai)
- Under listed internships, Pradrix matches Riya’s TypeScript payments project. The card surfaces the three-month unpaid condition and the employer application route. Requiring documented pay excludes it. Coulomb’s sampled role is in marketing. The closed mytribe internship remains visible in the listing details. [Pradrix role](https://pradrix.com/careers/full-stack-engineer-intern) · [Coulomb role](https://coulomb.ai/JoinUs/MarketingIntern) · [mytribe closure](https://mytribe.in/careers/engineering-intern)
- The matcher looks for named concepts in confirmed project titles, contributions or interests and the employer evidence. One founder per company appears in each view, up to three. Ties use evidence dates and stable IDs. A student can select a lower-scoring project and inspect the revised explanation before saving it.

## Verification and limits

Ten Node tests passed, along with the Python catalog regression and snapshot comparison. A production browser test exercised PDF text extraction, recovery through paste, correcting a contribution, a no-result location constraint, shortlisting, draft generation, refresh and personal-profile deletion. The browser used fictional résumé text and an isolated local mail capture.

Text extraction works best with conventional section headings. The student reviews inferred sections and can enter or correct any field. Matching uses a finite vocabulary. Individual listing conditions such as academic standing still need the student's review. A real-student walkthrough, SMTP inbox receipt, and Phase 4 swipe and AI drafting checks remain open in the [release checklist](../CHECKLIST.md).
