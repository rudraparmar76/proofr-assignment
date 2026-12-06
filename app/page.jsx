import { currentAccount } from "./current-account.js";
import Wordmark from "./wordmark.jsx";

function MatchGuide() {
  return (
    <figure className="folio-example">
      <figcaption>
        <span className="sample-light" /> How matching works
      </figcaption>
      <div className="sample-paper project-paper">
        <div className="paper-label">Your résumé</div>
        <h2>What did you build?</h2>
        <p>Pick a project and describe the part you personally worked on.</p>
      </div>
      <div className="paper-connector" aria-hidden="true">
        ↓
      </div>
      <div className="sample-paper founder-paper">
        <div className="paper-label">Your founder match</div>
        <h2>Who works on that problem?</h2>
        <p>
          Compare the founder’s background, the team’s product and your
          contribution side by side.
        </p>
        <div className="paper-foot">
          <span>Source-linked matches</span>
          <a href="/how-it-works">See a worked example →</a>
        </div>
      </div>
    </figure>
  );
}

export default async function Home() {
  const account = await currentAccount();
  const entry = account ? "/board" : "/signup";
  return (
    <div className="welcome">
      <nav className="public-nav">
        <Wordmark />
        <div>
          <a className="quiet-link" href="/how-it-works">
            How it works
          </a>
          {!account && (
            <a className="quiet-link" href="/login">
              Log in
            </a>
          )}
          <a className="ink-link" href={entry}>
            {account ? "Open board" : "Get started"}{" "}
            <span aria-hidden="true">↗</span>
          </a>
        </div>
      </nav>
      <main className="welcome-main">
        <section className="intro-hero">
          <div className="intro-copy">
            <p className="folio-label">Founder outreach for students</p>
            <h1>
              Your next intro starts with <em>what you built.</em>
            </h1>
            <p className="lead">
              Find a founder working on a problem you’ve tackled. See which
              résumé project gives you a reason to reach out, and what to say
              about it.
            </p>
            <a className="ink-link hero-link" href={entry}>
              {account ? "Open my board" : "Create my board"}{" "}
              <span aria-hidden="true">→</span>
            </a>
            <p className="entry-note">
              Upload a PDF, paste text or enter projects yourself.
            </p>
          </div>
          <MatchGuide />
        </section>
        <section className="why-intro" aria-labelledby="why-heading">
          <h2 id="why-heading">What goes into a match?</h2>
          <div className="reasons">
            <article>
              <span className="reason-icon" aria-hidden="true">
                ◎
              </span>
              <h3>Why this founder?</h3>
              <p>
                See the founder’s role, the problem their team works on and the
                public source behind the recommendation.
              </p>
            </article>
            <article>
              <span className="reason-icon" aria-hidden="true">
                ?
              </span>
              <h3>Why this project?</h3>
              <p>
                See which contribution from your résumé connects to the team’s
                work. Pick a different project if it tells your story better.
              </p>
            </article>
            <article>
              <span className="reason-icon" aria-hidden="true">
                ↗
              </span>
              <h3>Is there an opening?</h3>
              <p>
                Listed internships show the role, terms and application route.
                An exploratory match gives you a founder to approach without
                implying they’re hiring.
              </p>
            </article>
          </div>
        </section>
        <section className="follow-through">
          <div>
            <h2>From a match to a conversation.</h2>
            <p>
              Keep each founder and project together on your board. Draft when
              you’re ready, edit in your own words and review a self-test before
              marking your progress.
            </p>
          </div>
          <a href={entry}>
            {account ? "Go to board" : "Get started"}{" "}
            <span aria-hidden="true">→</span>
          </a>
        </section>
      </main>
    </div>
  );
}
