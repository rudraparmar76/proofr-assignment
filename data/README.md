# Startup research catalog

**Expanded on 6 December 2026. Individual source dates are stored with each claim.** This catalog is the public research input to the outreach application. Use the SQLite file read-only. Edit the JSON to add or correct evidence, then rebuild. The seed contains 43 employers with documented India operations and includes both small teams and established startup-origin companies. Curation reasons describe project relevance. The applicant should decide which employers they personally want to work for.

## Files and commands

- [startups.json](startups.json) is the reviewable source. Each company owns its source keys, founders, opportunities and routes.
- [startups.sqlite](startups.sqlite) is the generated relational snapshot. Candidate projects, credentials and messages belong in a separate store.
- [build_catalog.py](../scripts/build_catalog.py) uses the Python standard library. From the project root run `python scripts/build_catalog.py` to rebuild and `python scripts/build_catalog.py --check` to validate and compare the current snapshot.
- [Agent rules](../AGENTS.md) and the [release checklist](../CHECKLIST.md) define the collection and release process.

## Coverage for this release

| Item                                                           | Observed |
| -------------------------------------------------------------- | -------: |
| Companies                                                      |       43 |
| Named founders or documented founding-team members             |       81 |
| Source references with review dates and section notes          |      110 |
| Individual internships or roles with an explicit intern option |       19 |
| Listed roles / explicitly closed roles                         |   18 / 1 |
| Role, company and founder contact routes                       |       62 |
| Email domains with a dated positive MX lookup                  |        9 |

Founder coverage is mutually exclusive. Of 81 people, **4** have a published individual professional address, **25** have an employer application page or hiring inbox as their best recorded route, and **52** have a directory only. Four direct addresses out of 81 people is **4.9% direct coverage within the accepted sample**. A shared form can serve multiple founders; the form belongs to the employer. This denominator does not include every discovery lead examined. No founder mailbox was probed or emailed. The domain check establishes mail routing only.

## Reading the data

A founder ID is scoped to its company. Join a source by both company ID and source key. Each URL has a review date and a paraphrased locator; author names, product descriptions and opportunities point to those records. Founder backgrounds may be limited to the documented remit. Use the preferred application route attached to the chosen opportunity first. `founder_coverage` summarizes the strongest evidence for contact discovery; it does not grant permission or override company application instructions.

Use `internship_review` for listings. A positive status ages into “Recheck listing” after 14 days, using India time. An explicit closure or passed closing date takes precedence. A company without an opportunity row has no role established in this sample. Work mode and country eligibility are independent; surface conditions for remote roles before suggesting an application. Role-specific pay and duration are included in conditions when researched.

For example, this query isolates the currently supported remote engineering path:

```sql
SELECT c.name, r.title, r.location, r.conditions, r.url, r.reviewed_on
FROM internship_review AS r
JOIN company AS c ON c.id = r.company_id
WHERE r.display_status = 'Open internship listed'
  AND r.track = 'engineering'
  AND r.work_mode = 'remote';
```

On 6 December this returned Pradrix, SuperKalam and Coulomb AI. Country eligibility is a separate filter. Coulomb’s battery modelling role leaves eligible countries unspecified. [Employer-posted battery modelling role](https://www.ycombinator.com/companies/coulomb-ai/jobs/Y65PGEG-battery-modelling-intern)

## Research decisions and cases to revisit

| Case                  | Evidence decision                                                                                                                                                                                                                                                                 |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Envisstack            | The people page supports individual professional addresses. The employer lists a separate careers inbox/form for the Mumbai hybrid internship. Route applicants to the latter. [Founders](https://envisstack.com/about/) · [AI Intern](https://envisstack.com/careers/ai-intern/) |
| SigNoz                | The technical co-founder’s address is inconsistently displayed in the retrieved source. Retain his founder record and withhold the address until reconciled. [About](https://signoz.io/about-us/)                                                                                 |
| mytribe               | Preserve the filled engineering internship to test closure handling. The company’s general careers invitation does not reopen that role. [Internship](https://mytribe.in/careers/engineering-intern)                                                                              |
| Skcript and Frappe    | Surface the employer’s request for candidate-written application answers. Distinguish an email draft for outreach from filling an employer’s application. [Skcript role](https://www.skcript.com/careers/ai-engineering-intern) · [Frappe form](https://frappe.io/join-us/new)    |
| Greyquill and Fincept | Discovery leads held outside the catalog. A relevant role was found, but the reviewed materials did not sufficiently establish all of founder identity and India operations for this batch. [Greyquill](https://www.greyquill.io/about-us/) · [Fincept](https://fincept.in/team)  |
| Dynnova               | The search-indexed internship description and the career page content available on direct inspection differed. Recheck the live application before publishing. [Careers](https://www.dynnova.io/careers)                                                                          |

The builder checks stable references, unique domains, founder and role associations, source dates, constrained statuses and basic email syntax. Diagnostics also confirmed that each published email domain had an MX observation, a corrupt founder-source reference failed the build, and the prior snapshot survived. Publication status and recruiter responsiveness require external evidence.

## Expansion priorities and research cost

The next batch should increase the choice of paid remote engineering internships, add smaller teams outside Bengaluru, and cover more sectors such as logistics and education. Investigate current first-party sources for named founder routes without lowering the evidence threshold. Revisit directories that expose only a general careers page. The directory still has limited geographic coverage.

The initial 18-company batch did not capture sourcing time. See the [second batch log](../docs/phase-7.md) for the measured research window, assumptions and limitations.
