"use client";
import { useCallback, useEffect, useRef, useState } from "react";

import ProfileEditor from "./profile-editor.jsx";
import Matches from "./matches.jsx";
import Wordmark from "./wordmark.jsx";
import Drawer from "./components/drawer.jsx";
import CardDetails, {
  CompanyMark,
  kind,
  lanes,
} from "./components/card-details.jsx";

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

const emptyHints = {
  preparing: "Move a card here when you start preparing your application.",
  applied: "Move a card here after applying or reaching out.",
  conversation: "Track replies and interviews here.",
  closed: "Move finished applications here.",
};

export default function Board({ accountId }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [view, setView] = useState("board");
  const [panel, setPanel] = useState("");
  const [filter, setFilter] = useState("All");
  const [over, setOver] = useState("");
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

  async function act(payload) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/board", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-workspace": accountId,
        },
        body: JSON.stringify(payload),
      });
      if (res.status === 401) {
        window.location.replace("/login");
        return;
      }
      const next = await res.json();
      if (!res.ok) throw Error(next.error);
      setData(next);
      if (payload.action === "delete") {
        setPanel("");
        setView("board");
      }
      if (payload.action === "confirm") {
        setPanel("");
        setView("board");
      }
      return next;
    } catch (e) {
      setError(e.message || "Could not update the board.");
      if (payload.action !== "delete" && payload.action !== "confirm") {
        await load().catch(() => {});
      }
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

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

  const due = cards
    .filter((card) => card.follow_up && card.follow_up <= today)
    .sort((a, b) => a.follow_up.localeCompare(b.follow_up));
  const profile = data?.profile;

  return (
    <>
      <nav className="board-nav">
        <Wordmark />
        {profile && (
          <div className="board-nav-tabs" aria-label="Workspace">
            <button
              type="button"
              aria-current={view === "board" ? "page" : undefined}
              onClick={() => {
                setView("board");
                setPanel("");
              }}
            >
              Board
            </button>
            <button
              type="button"
              aria-current={view === "opportunities" ? "page" : undefined}
              onClick={() => {
                setView("opportunities");
                setPanel("");
              }}
            >
              Find opportunities
            </button>
            <button
              type="button"
              aria-current={view === "profile" ? "page" : undefined}
              onClick={() => {
                setView("profile");
                setPanel("");
              }}
            >
              Edit profile
            </button>
          </div>
        )}
        <span className="account">
          <a className="quiet-link" href="/how-it-works">
            How it works
          </a>
          <button className="sign-out" onClick={signOut} disabled={busy}>
            Log out
          </button>
        </span>
      </nav>

      {!panel && alert}
      {!data && !error && (
        <main className="board-loader" role="status" aria-live="polite">
          <div className="loader-card">
            <span className="loader-ring" aria-hidden="true" />
            <p>Loading board…</p>
          </div>
          <div className="board-skeleton" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
        </main>
      )}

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

      {profile && view === "board" && (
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
                  : "Use Find opportunities above to save your first founder match."}
              </p>
            </div>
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
                          onClick={() => setView("opportunities")}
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

      {profile && view === "profile" && (
        <main className="board-main workspace-view">
          <header className="workspace-head">
            <div>
              <p className="eyebrow">Profile &amp; résumé</p>
              <h1>Edit profile</h1>
            </div>
            <button type="button" onClick={() => setView("board")}>
              ← Back to board
            </button>
          </header>
          <div className="workspace-card">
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
          </div>
        </main>
      )}

      {profile && view === "opportunities" && (
        <main className="board-main workspace-view">
          <header className="workspace-head">
            <div>
              <p className="eyebrow">Discovery</p>
              <h1>Find opportunities</h1>
            </div>
            <button type="button" onClick={() => setView("board")}>
              ← Back to board
            </button>
          </header>
          <div className="workspace-card">
            {alert}
            <Matches
              data={data}
              act={act}
              busy={busy}
              openCard={(id) => {
                setView("board");
                setPanel(id);
              }}
              view={searchViews[viewKey] || {}}
              setView={(next) =>
                setSearchViews((old) => ({ ...old, [viewKey]: next }))
              }
            />
          </div>
        </main>
      )}

      {active && (
        <Drawer title="Application details" close={() => setPanel("")}>
          {alert}
          <CardDetails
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
