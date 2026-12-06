# Introfolio methodology

Submission copy of the [methodology Google Doc](https://docs.google.com/document/d/1D642G_J7aTqOW56d91oKpvDmkn1tSL__RXfFhnpFcmk/edit).

## Approach

I understood the brief as a decision a student faces before writing an email. I have three projects on my résumé and time to approach one founder. Whom should I contact, which project gives me a reason to write, and how does this company want me to apply?

I built one complete path around that decision. First, the student checks what the app extracted from their résumé, especially what they personally built. Next, they compare up to three companies and save a founder with one project. That choice stays on their application board, where they can draft, edit and export a test email. I added the project selector so students can choose work they feel confident discussing in an interview.

## Data sourcing

I started with the YC India directory to discover companies. For each one, I looked for evidence of a team or operation in India, a named founder and a specific product problem. For an internship, I also looked for an individual posting and the employer’s application instructions. I saved the source link, the relevant passage or a short note, and the date I checked it. See the [discovery directory](https://www.ycombinator.com/companies/location/india) and [research log](../docs/phase-7.md).

Khatabook is one company I would like to work for because the role I have in mind aligns with my interests. Its mobile ledger helps merchants track credit and debit entries. I recorded its [careers page](https://khatabook.com/hiring/) as a place to explore roles. For the wider shortlist, I chose teams whose product I could connect to a student project, such as a tracing tool for SigNoz. The catalog contains 43 startups, 81 founders or founding-team members and 19 role records backed by 110 source references. See the [catalog](../data/README.md).

## Email-finding method

I start with the founder’s bio on the company website. I record a professional address against a person only when the page attributes it to them and the displayed address agrees with the underlying link. At SigNoz, I kept the CEO’s address and withheld the CTO’s after finding a discrepancy. If a company publishes a hiring inbox or application form, I label it as such and follow the instructions on the role. See the [founder bios](https://signoz.io/about-us/).

I check that each email is well formed, then look up the domain’s mail-routing records. Nine domains had a positive result. Whether an individual inbox exists or accepts a message remains unknown. Of 81 people reviewed in the accepted sample, four had a published individual address, 25 had a form or hiring inbox as their best route, and 52 had only a directory.

I would budget about ₹16,667 to research 1,000 founders. That assumes two minutes per search, including unsuccessful ones, at ₹500 an hour and ₹0 for paid lookups. Those are planning assumptions. The research log records identity checks and seed entry, so the actual time per completed email search and the cost per deliverable address are still unknown.

## Matching and personalisation

I score each pairing of a founder and a student’s project. A shared product problem earns three points, a relevant skill the project demonstrates earns two, and a stated interest earns one. I take the strongest of those signals and add one point if the founder’s documented work also overlaps. The app applies the student’s filters and shows up to three different companies. Each card shows the contribution and company evidence behind its score.

For example, Riya, the fictional student in the demo, wrote a Python parser for simulated battery data. Her dashboard earns three points for its overlap with Coulomb AI’s battery-monitoring product and one for CTO Santanu Mondal’s battery experience. She can explore the founder. If she asks specifically for remote roles open to students in India, the app leaves out the battery internship because the posting does not establish country eligibility. See the [employer’s posting](https://www.ycombinator.com/companies/coulomb-ai/jobs/Y65PGEG-battery-modelling-intern).

For the email, Riya can review the selected project, her own contribution, the company fact and the question she wants to ask. An example opening is “I wrote a Python parser that plots temperature changes during simulated battery charge cycles. How does your team tell a faulty sensor reading from an early battery fault?” She can edit every word. Changing the project makes the earlier draft stale and requires a fresh review before export.

## Tools and AI used

I used ChatGPT to work through the brief and compare product ideas. I used Codex to implement the workflow, debug résumé parsing, write regression tests and prepare documentation. For the catalog, I used public company and employer pages, Python to check the records, SQLite for the offline research snapshot and DNS lookups for mail routing. The deployed app reads its data from Supabase.

Inside the product, the open-source unpdf library reads PDF text and JavaScript rules rank the matches. Groq hosts the open-weight model openai/gpt-oss-120b for drafting. Once the student approves the preview, the model suggests a subject, body and follow-ups from the selected facts. The server checks the requested source references and flags some unsupported numbers. The student makes the final factual check. Repeating an approved request with the same inputs reuses the saved draft.

## Tech stack and architecture

**How a recommendation is made.** A student uploads a résumé or pastes text into the React website. The Next.js app on Vercel extracts the text and asks the student to correct it. The server compares the confirmed projects with the startup catalog in Supabase. The student sees the founder, the project that earned the match and the company source behind it.

**What happens after Save.** Supabase stores the chosen founder and project on the student’s private board. If the student asks for an email, the app previews the facts it will send to Groq and asks for consent. The student can edit the result and download a test email. Keeping parsing, matching and tracking in one app means those steps work independently of the writing service.

## Costs

**Running the demo.** The website runs on Vercel and the database runs on Supabase. For a personal demo within the providers’ free allowances, the hosting and database budget can be $0 per month. Uploading a résumé, finding matches and saving a card require no paid AI request. Drafting is the only feature that calls the model.

**A monthly budget for 1,000 active students.** Suppose each student requests one new draft that month. With one Vercel Pro seat ($20), one Supabase Pro project (from $25) and about $0.48 for 1,000 short drafts, I would budget about $45.48 before tax, overages and research labour. The drafting estimate assumes 800 input and 300 output tokens per draft. Keeping listings current is a separate recurring cost. I would track reviewer hours as the catalog grows. See [Vercel](https://vercel.com/pricing), [Supabase](https://supabase.com/pricing) and [Groq pricing](https://console.groq.com/docs/model/openai/gpt-oss-120b).

## Limitations and trade-offs

**Coverage and matching.** I chose 43 startups so I could check the source for each company, founder and role. That leaves gaps for students in other sectors. A role can also close between checks. The app flags listings older than 14 days for review. I used matching rules a student can inspect, accepting that unfamiliar project descriptions can leave a good founder out of the results.

**Uploads, drafting and delivery.** I deferred OCR for scanned résumés because students can paste text or correct the extracted fields. Drafting in the current interface requires Groq to be available. I also limited the assignment to downloading a test email so a student could inspect it without contacting a founder. A real self-send and proof of inbox receipt are still missing. Students update application outcomes themselves.

## Beyond the product (brownie points)

**The student I would build for first.** Mapped’s flow in the brief starts with a person to contact. A student often has to answer “Which project gives me a reason to approach this person?” Introfolio already saves a founder with a specific résumé project. I would add a choice between the student’s two best projects for that founder, each with the contribution that supports it. The student could pick the one they can defend in an interview.

**How I would grow the catalog.** I would start with one group, such as students looking for paid engineering internships in India. A scheduled check would revisit permitted employer pages and flag a changed deadline, a broken form or a newly closed role. A reviewer would approve changes before publication. As the catalog grows, the database would narrow the search by track, location and work mode before the app scores projects. A source change would then benefit everyone who saved that role.

**How I would decide what to build next.** I would watch five students use their own résumés and ask each to explain one shortlist decision. I would record where they got stuck and whether they reached a usable application route. If they could explain the match but found closed roles, I would spend the next sprint on source freshness. If the roles were usable but students kept replacing the suggested project, I would improve matching first.
