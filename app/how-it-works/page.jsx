import sample from "../../examples/riya.json";
import seed from "../../data/startups.json";
import { currentAccount } from "../current-account.js";
import Wordmark from "../wordmark.jsx";

const company = seed.companies.find((item) => item.id === "coulomb");
const founder = company.founders.find((item) => item.id === "santanu-mondal");
const project = sample.projects.find((item) => item.id === "battery-dashboard");
const evidence = company.sources.find((item) => item.key === founder.source);

function Example() {
  return (
    <figure
      className="folio-example"
      aria-label="An example project and founder match"
    >
      <figcaption>
        <span className="sample-light" /> Sample match{" "}
        <span>Riya · Engineering</span>
      </figcaption>
      <div className="sample-paper project-paper">
        <div className="paper-label">From Riya’s résumé</div>
        <h2>{project.name}</h2>
        <p>“{project.contribution}”</p>
      </div>
      <div className="paper-connector" aria-hidden="true">
        ↓
      </div>
      <div className="sample-paper founder-paper">
        <div className="paper-label">Founder match</div>
        <div className="founder-line">
          <span className="initials" aria-hidden="true">
            SM
          </span>
          <div>
            <h2>{founder.name}</h2>
            <p>
              {founder.role} · {company.name}
            </p>
          </div>
        </div>
        <p>
          Riya has worked with the same kind of battery signals Coulomb monitors
          for electric vehicles.
        </p>
        <div className="paper-foot">
          <span>Exploratory outreach</span>
          <a href={evidence.url} target="_blank" rel="noreferrer">
            Founder source ↗
          </a>
        </div>
      </div>
    </figure>
  );
}

export const metadata = { title: "How it works · Introfolio" };
export default async function HowItWorks() {
  const account = await currentAccount();
  return (
    <div className="welcome">
      <nav className="public-nav">
        <Wordmark />
        <a className="ink-link" href={account ? "/board" : "/signup"}>
          {account ? "My board" : "Get started"} →
        </a>
      </nav>
      <main className="welcome-main">
        <section className="intro-hero">
          <div className="intro-copy">
            <p className="folio-label">How it works · Fictional example</p>
            <h1>Meet Riya.</h1>
            <p className="lead">
              Riya wants a remote engineering internship in India. Introfolio
              compares the work she did on each project with what founders and
              their teams build.
            </p>
            <h2>Riya’s sample résumé</h2>
            {sample.projects.map((item) => (
              <details
                className="sample-project"
                key={item.id}
                open={item.id === project.id}
              >
                <summary>{item.name}</summary>
                <p>{item.contribution}</p>
              </details>
            ))}
          </div>
          <Example />
        </section>
        <section className="why-intro">
          <h2>Why this introduction?</h2>
          <div className="reasons">
            <article>
              <h3>Why this founder?</h3>
              <p>
                Santanu Mondal has worked on battery management and charging
                systems. Coulomb AI monitors electric vehicle batteries.
              </p>
            </article>
            <article>
              <h3>Why this project?</h3>
              <p>
                Riya’s parser and temperature charts show she can work with
                battery data. That gives her a specific technical question to
                ask.
              </p>
            </article>
            <article>
              <h3>Is there an opening?</h3>
              <p>
                Coulomb has published a battery modelling internship. It
                specifies remote work but leaves eligible countries unclear.
                Riya would also need to check its modelling requirements.
              </p>
              <a
                href="https://www.ycombinator.com/companies/coulomb-ai/jobs/Y65PGEG-battery-modelling-intern"
                target="_blank"
                rel="noreferrer"
              >
                Read the engineering listing ↗
              </a>
            </article>
          </div>
        </section>
        <section className="why-intro" id="sources">
          <h2>Where do the listings come from?</h2>
          <div className="reasons">
            <article>
              <h3>Discover the team</h3>
              <p>
                We look for India operations, a named founder and a product
                problem. Search and startup directories help us find leads. Each
                card links to the evidence.
              </p>
              <a href="https://www.ycombinator.com/companies/location/india">
                YC India directory ↗
              </a>
            </article>
            <article>
              <h3>Read the job posting</h3>
              <p>
                We open the specific role on the employer’s site, its recruiting
                platform or its YC jobs page. We record the requirements, work
                mode, location, pay and application instructions when published.
              </p>
              <a href="https://job-boards.eu.greenhouse.io/groww/jobs/5049076101">
                Example employer posting ↗
              </a>
            </article>
            <article>
              <h3>Check before applying</h3>
              <p>
                The catalog is a curated snapshot. Listings leave open
                recommendations after 14 days without review, after a deadline
                or on confirmed closure. Each card shows its source dates. A
                domain mail check only establishes email routing.
              </p>
            </article>
          </div>
        </section>
        <section className="follow-through">
          <div>
            <h2>Try it with your projects.</h2>
            <p>
              Confirm your contribution, compare up to three matches and save a
              founder with the project you choose. Open the saved card to draft
              a message or set a follow-up.
            </p>
          </div>
          <a href={account ? "/board" : "/signup"}>
            {account ? "My board" : "Create my board"} →
          </a>
        </section>
      </main>
    </div>
  );
}
