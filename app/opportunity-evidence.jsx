import { payStatus } from "../src/discovery.js";

export function readable(value = "") {
  const text = value.replaceAll("_", " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}
export function RoleFacts({ role }) {
  const paid = payStatus(role);
  return (
    <div className="role-facts">
      <span>{readable(role.track)}</span>
      <span>
        {role.work_mode === "unknown"
          ? "Work mode unconfirmed"
          : readable(role.work_mode)}
      </span>
      <span>{role.location}</span>
      <span>{paid === "unspecified" ? "Pay unconfirmed" : readable(paid)}</span>
    </div>
  );
}
const routeLabels = {
  founder_email: "Published founder email",
  hiring_email: "Shared hiring inbox",
  application_page: "Application page",
  careers_page: "Vacancy directory",
};
function SourceLine({ url, date }) {
  const host = new URL(url).hostname.replace(/^www\./, "");
  return (
    <small className="source-line">
      <a href={url} target="_blank" rel="noreferrer">
        {host} ↗
      </a>{" "}
      · Checked <time dateTime={date}>{date}</time>
    </small>
  );
}
export function TrustCard({ match }) {
  const { role, route, trust } = match;
  const email = route?.kind.endsWith("_email");
  const open = role?.display_status === "Open internship listed";
  return (
    <div className="trust-card" role="group" aria-label="Sources and checks">
      <div className="trust-title">
        <h4>Sources and checks</h4>
        <span className={"trust-chip " + (open ? "current" : "review")}>
          {role ? role.display_status : "Exploratory outreach"}
        </span>
      </div>
      <dl>
        <div>
          <dt>Founder identity</dt>
          <dd>
            {match.founder} · {match.founderRole}
            <SourceLine
              url={match.founderSource}
              date={match.founderReviewed}
            />
          </dd>
        </div>
        <div>
          <dt>India operations</dt>
          <dd>
            {trust.india}
            <SourceLine
              url={trust.indiaSource.url}
              date={trust.indiaSource.reviewed_on}
            />
          </dd>
        </div>
        <div>
          <dt>{role ? "Listing evidence" : "Hiring evidence"}</dt>
          <dd>
            {role ? (
              <>
                {role.title}
                <SourceLine url={role.url} date={role.reviewed_on} />
                {role.closes_on && <small>Deadline {role.closes_on}</small>}
              </>
            ) : (
              match.hiringNote
            )}
          </dd>
        </div>
        <div>
          <dt>{role ? "Application route" : "Contact route"}</dt>
          <dd>
            {route ? (
              <>
                <strong>{routeLabels[route.kind]}</strong>
                <p>{route.purpose}</p>
                {email && (
                  <small>
                    Syntax checked ·{" "}
                    {trust.mxDate
                      ? "domain MX observed " + trust.mxDate
                      : "domain routing unknown"}{" "}
                    · mailbox delivery unknown
                  </small>
                )}
                {(!role || open) && (
                  <a
                    className="route-action"
                    href={
                      email ? "mailto:" + route.destination : route.destination
                    }
                    target="_blank"
                    rel="noreferrer"
                  >
                    {email
                      ? route.destination
                      : route.kind === "careers_page"
                        ? "Open directory ↗"
                        : "View application instructions ↗"}
                  </a>
                )}
                <SourceLine
                  url={trust.routeSource.url}
                  date={trust.routeSource.reviewed_on}
                />
              </>
            ) : (
              "No published route established."
            )}
          </dd>
        </div>
      </dl>
    </div>
  );
}
export function Evidence({ match: m, option, project, children }) {
  const [basis, term] = option.reason.split(" · ");
  let reason = "We found no documented overlap for this project.";
  if (basis === "Project overlap")
    reason =
      "Your project and the company’s product both address " + term + ".";
  if (basis === "Demonstrated skill")
    reason =
      "Your project demonstrates " +
      term +
      ", which appears in the employer’s evidence.";
  if (basis === "Confirmed interest")
    reason =
      "Your stated interest in " + term + " overlaps with the company’s work.";
  return (
    <div className="evidence-stack">
      <div>
        <h4>Why this founder</h4>
        <p>
          <strong>{m.founder}</strong> · {m.founderRole}
        </p>
        <p>{m.background}</p>
        <p className="evidence-note">
          {option.founderPoint
            ? "Their documented work also overlaps with your evidence."
            : "The fit score comes from company or role evidence alone."}
        </p>
        <a href={m.founderSource} target="_blank" rel="noreferrer">
          Founder source ↗
        </a>
      </div>
      <div>
        <h4>Why this matches</h4>
        {option.scoreBreakdown && (
          <div className="score-breakdown" aria-label="Score breakdown">
            <span>Fit {option.scoreBreakdown.total}/4</span>
            {option.scoreBreakdown.base > 0 && (
              <span>
                {basis} (+{option.scoreBreakdown.base})
              </span>
            )}
            {option.scoreBreakdown.founderBonus > 0 && (
              <span>Founder background (+1)</span>
            )}
          </div>
        )}
        <p>{reason}</p>
        {basis === "Confirmed interest" && (
          <blockquote>{option.candidateFact}</blockquote>
        )}
        <p className="evidence-note">{option.companyFact || m.product}</p>
        <a
          href={option.evidenceUrl || m.source}
          target="_blank"
          rel="noreferrer"
        >
          {option.evidenceUrl === m.role?.url
            ? "Read role evidence"
            : "Read company evidence"}{" "}
          ↗
        </a>
      </div>
      <div>
        <h4>Why this project</h4>
        {children || <strong>{project.name}</strong>}
        <p className="evidence-note">
          {basis === "Confirmed interest" || !option.score
            ? "This project has no documented technical overlap with the opportunity."
            : basis === "Demonstrated skill"
              ? "Use this project to show your experience with " + term + "."
              : "Use this project to discuss your work on " + term + "."}
        </p>
        <blockquote>{project.contribution}</blockquote>
      </div>
    </div>
  );
}
export function ListingStatus({ role }) {
  const open = role?.display_status === "Open internship listed";
  return (
    <span
      className={
        "listing-status " + (!role ? "exploratory" : open ? "open" : "inactive")
      }
    >
      {!role
        ? "Exploratory"
        : open
          ? "Listed open"
          : role.display_status === "Listing closed"
            ? "Closed"
            : "Needs recheck"}
    </span>
  );
}
