"use client";
import { useCallback, useEffect, useRef, useState } from "react";

import ProfileEditor from "./profile-editor.jsx";
import Matches, { RouteLink } from "./matches.jsx";
import { Evidence, RoleFacts, TrustCard } from "./opportunity-evidence.jsx";
import Wordmark from "./wordmark.jsx";

const lanes = {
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
const kind = (match) => (match.roleId ? "Listed internship" : "Exploratory");
const date = (value) =>
  new Date(value.replace(" ", "T") + "Z").toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

function CompanyMark({ match }) {
  return (
    <span aria-hidden="true" className={"company-mark " + match.companyId}>
      {match.company.slice(0, 1)}
    </span>
  );
}

function Drawer({ title, close, children, compare = false }) {
  const dialog = useRef(null);
  useEffect(() => {
    const el = dialog.current;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      className={compare ? "compare" : ""}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === dialog.current) close();
      }}
    >
      <div className="sheet">
        <header className="sheet-head">
          {compare ? <h2>{title}</h2> : <strong>{title}</strong>}
          <button className="close" aria-label="Close panel" onClick={close}>
            ×
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}

function localDay() {
  const now = new Date();
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-");
}

function nextStep(card, today) {
  if (card.stage === "closed") return "View history";
  if (card.follow_up) {
    if (card.follow_up < today) return "Follow-up overdue";
    if (card.follow_up === today) return "Follow up today";
    return (
      "Follow up " +
      new Date(card.follow_up + "T12:00").toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    );
  }
  if (card.stage === "conversation") return "Review conversation";
  if (card.stage === "applied") return "Set a follow-up";
  if (card.match.role) return "Review application route";
  if (card.stale) return "Update draft";
  return card.body ? "Review draft" : "Draft introduction";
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

const emptyHints = {
  preparing: "Move a card here when you start preparing your application.",
  applied: "Move a card here after applying or reaching out.",
  conversation: "Track replies and interviews here.",
  closed: "Move finished applications here.",
};

function Details({ card, projects, mail, ai, act, busy }) {
  const [subject, setSubject] = useState(card.subject || "");
  const [body, setBody] = useState(card.body || "");
  const [showHistory, setShowHistory] = useState(false);
  const [confirmReplace, setConfirmReplace] = useState(false);
  const [preview, setPreview] = useState(null);
  const [copied, setCopied] = useState("");
  useEffect(() => {
    setSubject(card.subject || "");
    setBody(card.body || "");
    setConfirmReplace(false);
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
              disabled={busy || dirty}
              onClick={() => setPreview(card.evidence)}
            >
              Draft with Groq
            </button>
            {preview === card.evidence && (
              <section className="ai-preview">
                <h3>Review what Groq receives</h3>
                <p>
                  Groq ({ai?.model}) uses only these verified facts to write a
                  70–120 word personalized email, 3 subject options, and
                  follow-ups.
                </p>
                <dl>
                  {Object.entries(card.aiPreview || {})
                    .filter(([, value]) => value)
                    .map(([key, value]) => (
                      <div key={key}>
                        <dt>
                          {{
                            recipient: "Recipient",
                            recipientRole: "Recipient role",
                            company: "Company",
                            companyFact: "Company evidence",
                            founderBackground: "Founder background",
                            role: "Target role",
                            requirements: "Company requirements",
                            project: "Project",
                            contribution: "Confirmed contribution",
                            portfolioUrl: "GitHub / portfolio",
                            ask: "Goal",
                          }[key] || key}
                        </dt>
                        <dd>{value}</dd>
                      </div>
                    ))}
                </dl>
                {card.body && (
                  <p>
                    The result replaces the current saved draft, including your
                    edits.
                  </p>
                )}
                {!ai?.configured && (
                  <p>
                    Set GROQ_API_KEY in .env.local and restart for Groq
                    drafting. The local template is available below.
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
            )}
          </div>
        )}
        {card.body && (
          <p className="meta">
            {card.draft_method === "groq"
              ? "Groq-assisted draft"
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
        )}
        {!card.body ? (
          <button
            className="primary"
            disabled={busy}
            onClick={() => run("generate")}
          >
            Create draft
          </button>
        ) : (
          <>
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
              <button disabled={busy} onClick={() => setConfirmReplace(true)}>
                Regenerate
              </button>
            </div>
            {confirmReplace && (
              <div className="notice">
                Replace the current draft and edits?
                <div className="actions">
                  <button
                    disabled={busy}
                    onClick={async () => {
                      const result = await run("generate");
                      const fresh = result?.cards.find((c) => c.id === card.id);
                      if (fresh) {
                        setConfirmReplace(false);
                        setSubject(fresh.subject);
                        setBody(fresh.body);
                      }
                    }}
                  >
                    Replace draft
                  </button>
                  <button onClick={() => setConfirmReplace(false)}>
                    Keep draft
                  </button>
                </div>
              </div>
            )}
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
              <details>
                <summary>Outreach strategy &amp; follow-ups</summary>
                {card.strategy.rationale && (
                  <p>
                    <strong>Personalization rationale:</strong>{" "}
                    {card.strategy.rationale}
                  </p>
                )}
                {card.strategy.subjectOptions?.length > 0 && (
                  <div>
                    <strong>Subject options (click to use):</strong>
                    <div className="actions">
                      {card.strategy.subjectOptions.map((opt, i) => (
                        <button
                          key={i}
                          type="button"
                          onClick={() => setSubject(opt)}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                {card.strategy.followUp1 && (
                  <p>
                    <strong>Follow-up 1 (3–5 business days):</strong>{" "}
                    <button
                      type="button"
                      onClick={() => copy("f1", card.strategy.followUp1)}
                    >
                      {copied === "f1" ? "Copied!" : "Copy"}
                    </button>
                    <br />
                    {card.strategy.followUp1}
                  </p>
                )}
                {card.strategy.followUp2 && (
                  <p>
                    <strong>Final follow-up:</strong>{" "}
                    <button
                      type="button"
                      onClick={() => copy("f2", card.strategy.followUp2)}
                    >
                      {copied === "f2" ? "Copied!" : "Copy"}
                    </button>
                    <br />
                    {card.strategy.followUp2}
                  </p>
                )}
              </details>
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
                {statuses[d.status]} · {date(d.created_at)}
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
          {card.moves.map((m, i) => (
            <li key={i}>
              {lanes[m.stage]} · {date(m.created_at)}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

export default function Board({ accountId }) {
  const [data, setData] = useState(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const [panel, setPanel] = useState(""),
    [filter, setFilter] = useState("All"),
    [over, setOver] = useState("");
  const lock = useRef(false);
  const [searchViews, setSearchViews] = useState({});
  const viewKey = data?.profile?.version;
  const [today, setToday] = useState(localDay);
  useEffect(() => {
    const timer = setInterval(() => setToday(localDay()), 60000);
    return () => clearInterval(timer);
  }, []);
  const load = useCallback(async () => {
    const res = await fetch("/api/board", { cache: "no-store" });
    if (res.status === 401) {
      window.location.replace("/login");
      return;
    }
    const result = await res.json();
    if (!res.ok) throw Error(result.error);
    setData(result);
  }, []);
  useEffect(() => {
    load().catch((e) => setError(e.message));
    function checkAccount(event) {
      if (event.key === "introfolio-session") window.location.reload();
    }
    function onRestore(event) {
      if (event.persisted) window.location.reload();
    }
    window.addEventListener("storage", checkAccount);
    window.addEventListener("pageshow", onRestore);
    return () => {
      window.removeEventListener("storage", checkAccount);
      window.removeEventListener("pageshow", onRestore);
    };
  }, [load]);
  async function act(input) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/board", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Workspace": accountId,
        },
        body: JSON.stringify(input),
      });
      if (res.status === 401) {
        window.location.replace("/login");
        return;
      }
      const result = await res.json();
      if (!res.ok) {
        await load();
        throw Error(result.error);
      }
      setData(result);
      if (input.action === "confirm") {
        setSearchViews({});
        setFilter("All");
        setPanel("new");
      }
      if (input.action === "delete") {
        setPanel("");
        setFilter("All");
        setSearchViews({});
      }
      if (input.action === "add") {
        setFilter("All");
        setPanel(result.selected);
      }
      return result;
    } catch (e) {
      setError(e.message);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  const cards = (data?.cards || []).filter(
    (c) => filter === "All" || kind(c.match) === filter,
  );
  const active = data?.cards.find((c) => c.id === panel);
  const alert = error && (
    <p role="alert" className="notice">
      {error}{" "}
      <button
        onClick={() => {
          setError("");
          load().catch((e) => setError(e.message));
        }}
      >
        Refresh
      </button>
    </p>
  );
  async function signOut() {
    setBusy(true);
    try {
      const response = await fetch("/api/auth/logout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      if (!response.ok) throw Error();
      localStorage.setItem("introfolio-session", crypto.randomUUID());
      window.location.replace("/");
    } catch {
      setError("Could not log out. Please try again.");
      setBusy(false);
    }
  }
  const due = cards
    .filter((card) => card.follow_up && card.follow_up <= today)
    .sort((a, b) => a.follow_up.localeCompare(b.follow_up));
  const profile = data?.profile;
  return (
    <>
      <nav className="board-nav">
        <Wordmark />
        <a className="quiet-link" href="/how-it-works">
          How it works
        </a>
        <span className="account">
          {profile && (
            <button onClick={() => setPanel("profile")}>Edit profile</button>
          )}
          <button className="sign-out" onClick={signOut} disabled={busy}>
            Log out
          </button>
        </span>
      </nav>
      {!panel && alert}
      {!data && !error && <p role="status">Loading board…</p>}
      {data && !profile && (
        <main className="first-board">
          <header>
            <p className="folio-label">Set up your application board</p>
            <h1>
              Start with <em>your work.</em>
            </h1>
            <p>
              Add a project you’ve worked on. We’ll use your contribution to
              find a founder and explain the connection.
            </p>
            <a href="/how-it-works">See how matching works ↗</a>
          </header>
          <div className="intake-card">
            <ProfileEditor
              accountId={accountId}
              busy={busy}
              onSave={(profile) =>
                act({ action: "confirm", confirmed: true, profile })
              }
            />
          </div>
        </main>
      )}
      {profile && (
        <main className="board-main">
          <header className="hero">
            <div>
              <p className="eyebrow">Welcome, {profile.name}</p>
              <h1>Application board</h1>
              <p>
                {data.cards.length
                  ? data.cards.filter((c) => c.stage !== "closed").length +
                    " active · " +
                    data.cards.filter((c) => c.stage === "conversation")
                      .length +
                    " in conversation · " +
                    data.cards.filter((c) => c.stage === "closed").length +
                    " closed"
                  : "Find your first founder match and save it with a project."}
              </p>
            </div>
            <button
              className="primary add"
              disabled={busy}
              onClick={() => setPanel("new")}
            >
              Find opportunities
            </button>
          </header>
          {due.length > 0 && (
            <section className="due-list" aria-label="Follow-ups due">
              <strong>Follow-ups due</strong>
              {due.map((card) => (
                <button key={card.id} onClick={() => setPanel(card.id)}>
                  {card.match.company} · {nextStep(card, today)}
                </button>
              ))}
            </section>
          )}
          <div className="toolbar">
            <div className="filters" aria-label="Filter applications">
              {["All", "Listed internship", "Exploratory"].map((f) => (
                <button
                  key={f}
                  aria-pressed={filter === f}
                  onClick={() => setFilter(f)}
                >
                  {f === "All" ? "All opportunities" : f}
                </button>
              ))}
            </div>
            <span className="count">
              {cards.length} {cards.length === 1 ? "card" : "cards"}
            </span>
          </div>

          <div className="board">
            {Object.entries(lanes).map(([stage, name]) => {
              const items = cards.filter((c) => c.stage === stage);
              return (
                <section
                  className={"lane " + stage + (over === stage ? " over" : "")}
                  key={stage}
                  aria-label={name}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setOver(stage);
                  }}
                  onDragLeave={() => setOver("")}
                  onDrop={(e) => {
                    e.preventDefault();
                    setOver("");
                    const c = data?.cards.find(
                      (v) => v.id === e.dataTransfer.getData("text/plain"),
                    );
                    if (c && c.stage !== stage)
                      act({
                        action: "move",
                        id: c.id,
                        revision: c.revision,
                        stage,
                      });
                  }}
                >
                  <header>
                    <span className="dot" />
                    <h2>{name}</h2>
                    <span className="badge">{items.length}</span>
                  </header>
                  {items.map((c) => (
                    <button
                      className="card"
                      key={c.id}
                      draggable={!busy}
                      onDragStart={(e) =>
                        e.dataTransfer.setData("text/plain", c.id)
                      }
                      onDragEnd={() => setOver("")}
                      onClick={() => setPanel(c.id)}
                    >
                      <CompanyMark match={c.match} />
                      <span className="type">{kind(c.match)}</span>
                      <strong>{c.match.company}</strong>
                      <span>{c.match.role?.title || c.match.founder}</span>
                      <span className="project">{c.project.name}</span>
                      <span className="next-step">{nextStep(c, today)} →</span>
                    </button>
                  ))}
                  {!items.length && (
                    <div className="empty">
                      {stage === "shortlist" && filter === "All" ? (
                        <button
                          disabled={!data}
                          onClick={() => setPanel("new")}
                        >
                          Find opportunities
                        </button>
                      ) : filter === "All" ? (
                        emptyHints[stage]
                      ) : (
                        "No matching cards"
                      )}
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        </main>
      )}
      {panel === "profile" && profile && (
        <Drawer title="Edit profile" close={() => setPanel("")}>
          {alert}
          <ProfileEditor
            accountId={accountId}
            initial={profile}
            projects={data.projects}
            busy={busy}
            onSave={(profile) =>
              act({ action: "confirm", confirmed: true, profile })
            }
            onDelete={() => act({ action: "delete", confirmed: true })}
          />
        </Drawer>
      )}
      {panel === "new" && profile && (
        <Drawer title="Find opportunities" compare close={() => setPanel("")}>
          {alert}
          <Matches
            data={data}
            act={act}
            busy={busy}
            openCard={setPanel}
            view={searchViews[viewKey] || {}}
            setView={(view) =>
              setSearchViews((old) => ({ ...old, [viewKey]: view }))
            }
          />
        </Drawer>
      )}
      {active && (
        <Drawer title="Application details" close={() => setPanel("")}>
          {alert}
          <Details
            key={active.id}
            card={active}
            projects={data.projects}
            mail={data.mail}
            ai={data.ai}
            act={act}
            busy={busy}
          />
        </Drawer>
      )}
    </>
  );
}
