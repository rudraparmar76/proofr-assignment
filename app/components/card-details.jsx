"use client";
import { useEffect, useState } from "react";
import { RouteLink } from "../matches.jsx";
import { Evidence, RoleFacts, TrustCard } from "../opportunity-evidence.jsx";
import OutreachStrategy from "./outreach-strategy.jsx";

export const lanes = {
  shortlist: "Shortlisted",
  preparing: "Preparing",
  applied: "Applied / contacted",
  conversation: "In conversation",
  closed: "Closed",
};

const statuses = {
  captured: "Captured locally",
  sent: "Accepted by SMTP",
  failed: "Delivery failed",
  unknown: "Outcome unknown",
};

export const kind = (match) => (match.roleId ? "Listed internship" : "Exploratory");

const formatTimestamp = (value) =>
  new Date(String(value).replace(" ", "T") + (String(value).endsWith("Z") ? "" : "Z")).toLocaleString(
    undefined,
    {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    },
  );

export function CompanyMark({ match }) {
  return (
    <span aria-hidden="true" className={"company-mark " + match.companyId}>
      {match.company.slice(0, 1)}
    </span>
  );
}

function FollowUp({ card, run, busy }) {
  const [day, setDay] = useState(card.follow_up || "");
  return (
    <section className="follow-up">
      <h3>Follow-up reminder</h3>
      <p>Reminders appear on your board. Closing a card clears its reminder.</p>
      <label>
        Follow-up date
        <input
          type="date"
          value={day}
          onChange={(e) => setDay(e.target.value)}
        />
      </label>
      <div className="actions">
        <button
          disabled={busy || !day || day === card.follow_up}
          onClick={() => run("remind", { date: day })}
        >
          Set reminder
        </button>
        {card.follow_up && (
          <button disabled={busy} onClick={() => run("remind", { date: null })}>
            Clear reminder
          </button>
        )}
      </div>
      {card.follow_up && <p role="status">Reminder set for {card.follow_up}</p>}
    </section>
  );
}

export default function CardDetails({ card, projects, mail, ai, act, busy }) {
  const [subject, setSubject] = useState(card.subject || "");
  const [body, setBody] = useState(card.body || "");
  const [showHistory, setShowHistory] = useState(false);
  const [preview, setPreview] = useState(null);
  const [copied, setCopied] = useState("");

  useEffect(() => {
    setSubject(card.subject || "");
    setBody(card.body || "");
    setCopied("");
  }, [card.id, card.subject, card.body]);

  async function copy(key, value) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(key);
      setTimeout(() => setCopied((v) => (v === key ? "" : v)), 2000);
    } catch {}
  }

  const dirty = subject !== (card.subject || "") || body !== (card.body || "");
  const run = (action, extra = {}) =>
    act({ action, id: card.id, revision: card.revision, ...extra });
  const m = card.match;

  return (
    <div className="detail">
      <div className="identity">
        <CompanyMark match={m} />
        <div>
          <span className="type">{kind(m)}</span>
          <h2>{m.company}</h2>
        </div>
      </div>

      <label>
        Application stage
        <select
          disabled={busy}
          value={card.stage}
          onChange={(e) => run("move", { stage: e.target.value })}
        >
          {Object.entries(lanes).map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
      </label>

      {card.stage !== "closed" && (
        <FollowUp key={card.follow_up} card={card} run={run} busy={busy} />
      )}

      <Evidence match={m} option={m} project={card.project}>
        <label>
          Résumé project
          <select
            disabled={busy || dirty}
            value={card.project_id}
            onChange={(e) => run("project", { projectId: e.target.value })}
          >
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
      </Evidence>

      {m.role && (
        <section>
          <h3>Role requirements</h3>
          <RoleFacts role={m.role} />
          {m.companyFact !== m.role.conditions && <p>{m.role.conditions}</p>}
        </section>
      )}

      <TrustCard match={m} />

      <section>
        <h3>Email draft</h3>
        {card.candidateWritten ? (
          <p className="notice">
            The employer asks for candidate-written application answers.{" "}
            <RouteLink route={m.route} />
          </p>
        ) : (
          <div className="ai-tools">
            <button
              className={!card.body ? "primary" : undefined}
              disabled={busy || dirty}
              onClick={() => setPreview(card.evidence)}
            >
              Draft mail
            </button>
            {preview === card.evidence && (() => {
              const fields = card.aiPreview || {};
              const metaItems = [
                { key: "recipient", label: "Recipient", value: fields.recipient },
                { key: "recipientRole", label: "Role", value: fields.recipientRole },
                { key: "company", label: "Company", value: fields.company },
                { key: "role", label: "Target role", value: fields.role },
              ].filter((item) => item.value);
              const detailItems = [
                { key: "companyFact", label: "Company evidence", value: fields.companyFact },
                { key: "founderBackground", label: "Founder background", value: fields.founderBackground },
                { key: "requirements", label: "Requirements", value: fields.requirements },
                { key: "project", label: "Project", value: fields.project },
                { key: "contribution", label: "Confirmed contribution", value: fields.contribution },
                { key: "ask", label: "Goal", value: fields.ask },
              ].filter((item) => item.value);

              return (
                <section className="ai-preview">
                  <div className="ai-preview-head">
                    <h3>Review what is drafted</h3>
                    <span className="ai-preview-badge">Verified facts only</span>
                  </div>
                  {metaItems.length > 0 && (
                    <dl className="ai-preview-grid">
                      {metaItems.map((item) => (
                        <div key={item.key} className="ai-preview-cell">
                          <dt>{item.label}</dt>
                          <dd>{item.value}</dd>
                        </div>
                      ))}
                    </dl>
                  )}
                  {fields.portfolioUrl && (
                    <div className="ai-preview-link">
                      <span>GitHub / portfolio</span>
                      <a
                        href={fields.portfolioUrl}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {fields.portfolioUrl} ↗
                      </a>
                    </div>
                  )}
                  {detailItems.length > 0 && (
                    <dl className="ai-preview-blocks">
                      {detailItems.map((item) => (
                        <div key={item.key}>
                          <dt>{item.label}</dt>
                          <dd>{item.value}</dd>
                        </div>
                      ))}
                    </dl>
                  )}
                  {card.body && (
                    <p className="ai-preview-note">
                      The result replaces the current saved draft, including your
                      edits.
                    </p>
                  )}
                  {!ai?.configured && (
                    <p className="ai-preview-note">
                      Set GROQ_API_KEY in .env.local and restart for Groq
                      drafting.
                    </p>
                  )}
                  <div className="actions">
                    <button
                      className="primary"
                      disabled={busy || dirty || !ai?.configured}
                      onClick={async () => {
                        if (
                          await run("compose", {
                            evidence: preview,
                            consent: true,
                          })
                        )
                          setPreview(null);
                      }}
                    >
                      {card.body
                        ? "Confirm and replace draft"
                        : "Confirm and draft"}
                    </button>
                    <button onClick={() => setPreview(null)}>Cancel</button>
                  </div>
                </section>
              );
            })()}
          </div>
        )}

        {card.body && (
          <>
            <p className="meta">
              {card.draft_method === "groq"
                ? "AI-assisted draft"
                : "Local draft"}{" "}
              ·{" "}
              <a
                href={m.evidenceUrl || m.source}
                target="_blank"
                rel="noreferrer"
              >
                Company evidence ↗
              </a>
            </p>
            <label>
              Subject
              <input
                value={subject}
                maxLength={200}
                onChange={(e) => setSubject(e.target.value)}
              />
            </label>
            <label>
              Message
              <textarea
                aria-label="Message"
                rows="9"
                value={body}
                maxLength={10000}
                onChange={(e) => setBody(e.target.value)}
              />
            </label>
            {card.stale && (
              <p role="status" className="notice">
                The supporting evidence changed. Regenerate to use the current
                project.
              </p>
            )}
            <div className="actions">
              <button
                disabled={busy || !dirty || card.stale}
                onClick={() => run("edit", { subject, body })}
              >
                Save edits
              </button>
              <button
                type="button"
                onClick={() => copy("email", `Subject: ${subject}\n\n${body}`)}
              >
                {copied === "email" ? "Copied!" : "Copy email"}
              </button>
              {m.route?.kind?.endsWith("_email") && (
                <a
                  className="quiet-link"
                  href={`mailto:${encodeURIComponent(m.route.destination)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`}
                >
                  Open in mail app ↗
                </a>
              )}
            </div>
            <p className="meta">Local .eml export · {mail.recipient}</p>
            <div className="actions">
              <button
                className="primary"
                disabled={busy || dirty || card.stale || !m.eligible}
                onClick={() =>
                  run("send", {
                    evidence: card.evidence,
                    attemptKey: crypto.randomUUID(),
                  })
                }
              >
                Save .eml
              </button>
              {card.deliveries.find((d) => d.status === "captured") && (
                <a
                  className="ink-link"
                  href={`/api/board?download=${encodeURIComponent(card.deliveries.find((d) => d.status === "captured").id)}`}
                  download
                >
                  Download .eml
                </a>
              )}
            </div>
            {card.strategy && (
              <OutreachStrategy
                strategy={card.strategy}
                subject={subject}
                onSelectSubject={setSubject}
                copy={copy}
                copied={copied}
              />
            )}
            {dirty && (
              <p className="meta">
                Save your edits before exporting the .eml draft.
              </p>
            )}
          </>
        )}
      </section>

      <section>
        <h3>Export history</h3>
        {card.deliveries.length === 0 ? (
          <p className="meta">No .eml exports yet.</p>
        ) : (
          card.deliveries.map((d) => (
            <details key={d.id}>
              <summary>
                {statuses[d.status]} · {formatTimestamp(d.created_at)}
              </summary>
              <p>
                Intended for {d.intended_founder}
                <br />
                Draft recipient: {d.recipient}
                <br />
                Message-ID: {d.message_id}
                <br />
                Attempt: {d.id}
              </p>
              {d.status === "captured" && (
                <p>
                  <a
                    href={`/api/board?download=${encodeURIComponent(d.id)}`}
                    download
                  >
                    Download .eml file ↗
                  </a>
                </p>
              )}
              {d.status === "unknown" && (
                <p>
                  Check the export log before retrying. See the README for
                  reconciliation.
                </p>
              )}
              {d.reconciliation && <p>{d.reconciliation}</p>}
            </details>
          ))
        )}
      </section>

      <button
        className="link"
        aria-expanded={showHistory}
        onClick={() => setShowHistory(!showHistory)}
      >
        Stage history ({card.moves.length})
      </button>
      {showHistory && (
        <ol>
          {card.moves.map((move, i) => (
            <li key={i}>
              {lanes[move.stage]} · {formatTimestamp(move.created_at)}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

