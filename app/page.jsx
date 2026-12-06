import sample from '../examples/riya.json';
import seed from '../data/startups.json';
import { currentAccount } from './current-account.js';
import Wordmark from './wordmark.jsx';

const company=seed.companies.find(item=>item.id==='coulomb');
const founder=company.founders.find(item=>item.id==='santanu-mondal');
const project=sample.projects.find(item=>item.id==='battery-dashboard');
const evidence=company.sources.find(item=>item.key===founder.source);

function Example() {
  return <figure className="folio-example" aria-label="An example project and founder match">
    <figcaption><span className="sample-light"/> Sample match <span>Riya · Engineering</span></figcaption>
    <div className="sample-paper project-paper">
      <div className="paper-label">From Riya’s résumé</div>
      <h2>{project.name}</h2><p>“{project.contribution}”</p>
    </div>
    <div className="paper-connector" aria-hidden="true">↓</div>
    <div className="sample-paper founder-paper">
      <div className="paper-label">Founder match</div>
      <div className="founder-line"><span className="initials" aria-hidden="true">SM</span><div><h2>{founder.name}</h2><p>{founder.role} · {company.name}</p></div></div>
      <p>Riya has worked with the same kind of battery signals Coulomb monitors for electric vehicles.</p>
      <div className="paper-foot"><span>Exploratory outreach</span><a href={evidence.url} target="_blank" rel="noreferrer">Founder source ↗</a></div>
    </div>
  </figure>;
}

export default async function Home() {
  const account=await currentAccount();
  const entry=account?'/board':'/signup';
  return <div className="welcome">
    <nav className="public-nav"><Wordmark/><div>{!account && <a className="quiet-link" href="/login">Log in</a>}<a className="ink-link" href={entry}>{account?'Open board':'Get started'} <span aria-hidden="true">↗</span></a></div></nav>
    <main className="welcome-main">
      <section className="intro-hero"><div className="intro-copy">
        <p className="folio-label">Founder outreach for students</p>
        <h1>Your next intro starts with <em>what you built.</em></h1>
        <p className="lead">Find a founder working on a problem you’ve tackled. See which résumé project gives you a reason to reach out, and what to say about it.</p>
        <a className="ink-link hero-link" href={entry}>{account?'Open my board':'Create my board'} <span aria-hidden="true">→</span></a>
        <p className="entry-note">Try Riya’s sample or bring your own résumé.</p>
      </div><Example/></section>
      <section className="why-intro" aria-labelledby="why-heading"><h2 id="why-heading">What goes into a match?</h2>
        <div className="reasons">
          <article><span className="reason-icon" aria-hidden="true">◎</span><h3>Why this founder?</h3><p>See the founder’s role, the problem their team works on and the public source behind the recommendation.</p></article>
          <article><span className="reason-icon" aria-hidden="true">⌁</span><h3>Why this project?</h3><p>See which contribution from your résumé connects to the team’s work. Pick a different project if it tells your story better.</p></article>
          <article><span className="reason-icon" aria-hidden="true">↗</span><h3>Is there an opening?</h3><p>Listed internships show the role, terms and application route. An exploratory match gives you a founder to approach without implying they’re hiring.</p></article>
        </div>
      </section>
      <section className="follow-through"><div><h2>From a match to a conversation.</h2><p>Keep each founder and project together on your board. Draft when you’re ready, edit in your own words and review a self-test before marking your progress.</p></div><a href={entry}>{account?'Go to board':'Get started'} <span aria-hidden="true">→</span></a></section>
    </main>
  </div>;
}
