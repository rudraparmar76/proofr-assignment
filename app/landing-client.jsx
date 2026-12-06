"use client";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { IntrofolioMark } from "./wordmark.jsx";

const FOG_RIDGES = [
  "#f2c8a0",
  "#f6e2c8",
  "#d59b86",
  "#b9767a",
  "#8a5868",
  "#4f3646",
];

const NIGHT_RIDGES = [
  "#100d0b",
  "#261a18",
  "#1e1514",
  "#181010",
  "#120c0c",
  "#0a0707",
];

const SCENARIOS = [
  {
    label: "Exploratory",
    company: "Coulomb AI · Santanu Mondal (CTO)",
    alert: "Monitors electric vehicle battery degradation signals in real time.",
    reply:
      "Matched to your Battery Health Monitor project — streamed cell voltage & temperature alerts in Python.",
    voice: "Exploratory outreach · Public company source linked",
  },
  {
    label: "Listed internship",
    company: "Listed Engineering Intern · Remote (India)",
    alert: "Open listing with confirmed work mode, track, and application route.",
    reply:
      "Your résumé project aligns with the role’s pipeline requirements. Employer route shown first.",
    voice: "Listed internship · Rechecked within 14-day window",
  },
  {
    label: "Project swap",
    company: "Choose your strongest story",
    alert: "Default match picked Campus Transit ETA for this team.",
    reply:
      "Swapped to Battery Health Monitor — draft approval resets automatically so nothing stale is sent.",
    voice: "Confirmed résumé fact · Human-edited before export",
  },
];

const STEPS = [
  {
    num: "01",
    title: "Add your résumé",
    text: "Upload a text PDF, paste résumé text, or enter projects directly. Edit any extracted fact before matching.",
    cardTitle: "Résumé intake",
    badge: "Private to your account",
    items: [
      "Battery Health Monitor — Python telemetry & anomaly alerts",
      "Campus Transit ETA — Live GPS delay prediction",
      "Track filter — Engineering · Remote (India)",
    ],
  },
  {
    num: "02",
    title: "Review 3 focused matches",
    text: "Deterministic local matching pairs your confirmed contribution with a founder and a sourced company problem.",
    cardTitle: "Founder recommendation",
    badge: "Source-linked",
    items: [
      "Why this founder: CTO working on EV battery diagnostics",
      "Why this project: Shared signal-processing & alert pipeline",
      "Route: Direct founder email · Domain MX checked",
    ],
  },
  {
    num: "03",
    title: "Swap projects anytime",
    text: "Not the right angle? Replace the suggested résumé project on desktop compare or mobile swipe cards.",
    cardTitle: "Project–founder pair",
    badge: "Persisted on board",
    items: [
      "Selected: Battery Health Monitor",
      "Evidence binding: Updated automatically on swap",
      "Shortlist status: Saved without sending anything",
    ],
  },
  {
    num: "04",
    title: "Draft with Groq & export .eml",
    text: "Preview the exact verified facts sent to Groq, edit the email in your own words, and save a self-test .eml.",
    cardTitle: "Draft & self-test",
    badge: "Consent required",
    items: [
      "70–120 word draft grounded in confirmed facts",
      "Subject options & follow-ups in a clean tabbed drawer",
      "Local .eml capture before any external send",
    ],
  },
];

function Ridges({ tones = FOG_RIDGES, stars = false, uid }) {
  const gradId = `${uid}-sky`;
  return (
    <svg
      className="cnl-ridges"
      viewBox="0 0 1200 720"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={tones[0]} />
          <stop offset="1" stopColor={tones[1]} />
        </linearGradient>
      </defs>
      <rect width="1200" height="720" fill={`url(#${gradId})`} />
      {stars && (
        <g fill="#fff" opacity=".55">
          {[
            [90, 75, 1.2],
            [210, 120, 1],
            [360, 62, 1.4],
            [510, 110, 0.9],
            [690, 70, 1.3],
            [840, 130, 1],
            [980, 82, 1.2],
            [1110, 118, 1.1],
          ].map(([cx, cy, r], i) => (
            <circle key={i} cx={cx} cy={cy} r={r} />
          ))}
        </g>
      )}
      <path
        d="M0 390 Q210 315 430 375 T890 340 T1200 370 V720 H0 Z"
        fill={tones[2]}
        opacity=".78"
      />
      <path
        d="M0 450 Q280 390 540 445 T1010 410 T1200 440 V720 H0 Z"
        fill={tones[3]}
        opacity=".85"
      />
      <path
        d="M0 520 Q240 465 520 515 T960 485 T1200 515 V720 H0 Z"
        fill={tones[4]}
        opacity=".92"
      />
      <path
        d="M0 595 Q320 545 640 590 T1200 570 V720 H0 Z"
        fill={tones[5]}
      />
    </svg>
  );
}

const STATEMENT =
  "Built for students who want real conversations, not mass templates.";

export default function LandingClient({ signedIn }) {
  const uid = useId().replace(/:/g, "");
  const entry = signedIn ? "/board" : "/signup";
  const rootRef = useRef(null);
  const statementRef = useRef(null);
  const linksRef = useRef(null);

  const [scrolled, setScrolled] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [sceneIdx, setSceneIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const [stepIdx, setStepIdx] = useState(0);
  const [lit, setLit] = useState(0);

  const words = useMemo(() => STATEMENT.split(" "), []);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduced(mq.matches);
    sync();
    mq.addEventListener?.("change", sync);
    return () => mq.removeEventListener?.("change", sync);
  }, []);

  useEffect(() => {
    if (paused || reduced) return;
    const id = window.setInterval(() => {
      setSceneIdx((i) => (i + 1) % SCENARIOS.length);
    }, 5200);
    return () => window.clearInterval(id);
  }, [paused, reduced]);

  useEffect(() => {
    let raf = 0;
    const tick = () => {
      raf = 0;
      setScrolled(window.scrollY > 12);
      const st = statementRef.current;
      if (st) {
        const r = st.getBoundingClientRect();
        const vh = window.innerHeight || 800;
        const start = vh * 0.86;
        const end = vh * 0.52;
        const raw = (start - r.top) / (start - end + r.height);
        const prog = raw < 0 ? 0 : raw > 1 ? 1 : raw;
        setLit(reduced ? words.length : Math.round(prog * words.length));
      }
    };
    const on = () => {
      if (!raf) raf = requestAnimationFrame(tick);
    };
    on();
    window.addEventListener("scroll", on, { passive: true });
    window.addEventListener("resize", on);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", on);
      window.removeEventListener("resize", on);
    };
  }, [words.length, reduced]);

  const movePill = (e) => {
    const wrap = linksRef.current;
    if (!wrap) return;
    const r = e.currentTarget.getBoundingClientRect();
    const wr = wrap.getBoundingClientRect();
    wrap.style.setProperty("--cnl-lx", `${r.left - wr.left}px`);
    wrap.style.setProperty("--cnl-lw", `${r.width}px`);
    wrap.style.setProperty("--cnl-lo", "1");
  };

  const hidePill = () => {
    linksRef.current?.style.setProperty("--cnl-lo", "0");
  };

  const scrollTo = useCallback(
    (id, e) => {
      setSheetOpen(false);
      const target = rootRef.current?.querySelector(`[data-sec="${id}"]`);
      if (!target) return;
      e.preventDefault();
      target.scrollIntoView({
        behavior: reduced ? "auto" : "smooth",
        block: "start",
      });
    },
    [reduced],
  );

  const activeScene = SCENARIOS[sceneIdx];
  const activeStep = STEPS[stepIdx];

  return (
    <div ref={rootRef} className="cnl-root">
      <style>{CNL_CSS}</style>

      <nav
        className={"cnl-nav" + (scrolled ? " is-scrolled" : "")}
        aria-label="Main"
      >
        <a href="/" className="cnl-brand">
          <IntrofolioMark size={24} />
          <span>Introfolio</span>
        </a>

        <div className="cnl-links" ref={linksRef} onPointerLeave={hidePill}>
          <a
            className="cnl-link"
            href="/how-it-works"
            onPointerEnter={movePill}
          >
            How it works
          </a>
          <a
            className="cnl-link"
            href="#workflow"
            onPointerEnter={movePill}
            onClick={(e) => scrollTo("workflow", e)}
          >
            Workflow
          </a>
          <a
            className="cnl-link"
            href="#pillars"
            onPointerEnter={movePill}
            onClick={(e) => scrollTo("pillars", e)}
          >
            Match criteria
          </a>
        </div>

        <div className="cnl-nav-end">
          {!signedIn && (
            <a className="cnl-signin" href="/login">
              Log in
            </a>
          )}
          <a className="cnl-pill" href={entry}>
            {signedIn ? "Open board" : "Get started"}
          </a>
          <button
            type="button"
            className="cnl-burger"
            aria-label="Open menu"
            onClick={() => setSheetOpen(true)}
          >
            <svg viewBox="0 0 18 14" width="16" height="14" aria-hidden="true">
              <path
                d="M1 2h16M1 7h16M1 12h16"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>
      </nav>

      {sheetOpen && (
        <div className="cnl-sheet" role="dialog" aria-modal="true" aria-label="Navigation">
          <div className="cnl-sheet-top">
            <a href="/" className="cnl-brand">
              <IntrofolioMark size={24} />
              <span>Introfolio</span>
            </a>
            <button
              type="button"
              className="cnl-burger"
              aria-label="Close menu"
              onClick={() => setSheetOpen(false)}
            >
              <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
                <path
                  d="M2 2l12 12M14 2L2 14"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
              </svg>
            </button>
          </div>
          <div className="cnl-sheet-links">
            <a href="/how-it-works">How it works</a>
            <a href="#workflow" onClick={(e) => scrollTo("workflow", e)}>
              Workflow
            </a>
            <a href="#pillars" onClick={(e) => scrollTo("pillars", e)}>
              Match criteria
            </a>
          </div>
          <div className="cnl-sheet-end">
            {!signedIn && (
              <a className="cnl-pill is-light" href="/login">
                Log in
              </a>
            )}
            <a className="cnl-pill is-lg" href={entry}>
              {signedIn ? "Open board" : "Create my board"}
            </a>
          </div>
        </div>
      )}

      <header className="cnl-hero">
        <div className="cnl-hero-copy">
          <a className="cnl-badge" href="/how-it-works">
            <span className="cnl-badge-dot" aria-hidden="true" />
            <span>Founder outreach for students</span>
            <svg
              className="cnl-svg"
              viewBox="0 0 12 12"
              width="11"
              height="11"
              aria-hidden="true"
            >
              <path
                d="M2.5 6h7M6.5 3l3 3-3 3"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </a>
          <h1 className="cnl-title">
            <span className="cnl-line">Your next intro starts</span>
            <span className="cnl-line">with what you built.</span>
          </h1>
          <p className="cnl-sub">
            Find a founder working on a problem you’ve tackled. See which résumé
            project gives you a reason to reach out, and what to say about it.
          </p>
          <div className="cnl-hero-cta">
            <a className="cnl-pill is-lg" href={entry}>
              {signedIn ? "Open my board" : "Create my board"}
            </a>
            <a className="cnl-pill is-lg is-light" href="/how-it-works">
              How it works
            </a>
          </div>
        </div>

        <div className="cnl-hero-stage">
          <div
            className="cnl-vista cnl-hero-vista"
            onPointerEnter={() => setPaused(true)}
            onPointerLeave={() => setPaused(false)}
          >
            <Ridges tones={FOG_RIDGES} uid={`${uid}-hero`} />
            <div className="cnl-vista-shade" />

            <div className="cnl-live">
              <span>
                <b>3</b> focused matches
              </span>
            </div>

            <div className="cnl-chat">
              <div className="cnl-b cnl-b-alert">
                <span className="cnl-b-dot" aria-hidden="true" />
                <div>
                  <p className="cnl-b-kicker">{activeScene.company}</p>
                  <p>{activeScene.alert}</p>
                </div>
              </div>

              <div className="cnl-b cnl-b-agent">
                <div className="cnl-b-in">
                  <span className="cnl-b-dot" aria-hidden="true" />
                  <div>
                    <p>{activeScene.reply}</p>
                    <a className="cnl-b-link" href="/how-it-works">
                      See a worked example →
                    </a>
                  </div>
                </div>
              </div>

              <div className="cnl-voice">
                <span className="cnl-eq" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                  <i />
                </span>
                <span>{activeScene.voice}</span>
              </div>
            </div>

            <div className="cnl-scenes" role="group" aria-label="Match modes">
              {SCENARIOS.map((s, i) => (
                <button
                  key={s.label}
                  type="button"
                  className="cnl-scene"
                  aria-pressed={sceneIdx === i}
                  onClick={() => setSceneIdx(i)}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </header>

      <section className="cnl-way" aria-label="Philosophy">
        <p className="cnl-kicker">Why Introfolio</p>
        <h2 className="cnl-h2" ref={statementRef}>
          {words.map((w, i) => (
            <span
              key={i}
              data-word=""
              className={i < lit ? "is-lit" : undefined}
            >
              {w}{" "}
            </span>
          ))}
        </h2>
      </section>

      <section className="cnl-canvas" data-sec="workflow">
        <div className="cnl-canvas-pin">
          <div>
            <p className="cnl-kicker">End-to-end workflow</p>
            <h3 className="cnl-canvas-h">
              From résumé upload to a verified .eml draft
            </h3>
            <p className="cnl-canvas-text">
              Upload a PDF, paste text, or enter projects yourself. Every step
              keeps your edits intact and binds recommendations to real sources.
            </p>
            <ul className="cnl-steps">
              {STEPS.map((s, i) => {
                const on = i === stepIdx;
                return (
                  <li key={s.num} className={on ? "is-on" : ""}>
                    <div className="cnl-step-bar">
                      <i />
                    </div>
                    <button
                      type="button"
                      className="cnl-step-btn"
                      onClick={() => setStepIdx(i)}
                    >
                      <span className="cnl-step-num">{s.num}</span>
                      <span>{s.title}</span>
                    </button>
                    <div className="cnl-step-body">
                      <div>
                        <p>{s.text}</p>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="cnl-vista cnl-canvas-vista">
            <Ridges tones={FOG_RIDGES} uid={`${uid}-canvas`} />
            <div className="cnl-vista-shade" />
            <div className="cnl-step-card" key={activeStep.num}>
              <div className="cnl-step-card-head">
                <div>
                  <span className="cnl-kicker">{activeStep.badge}</span>
                  <h4>{activeStep.cardTitle}</h4>
                </div>
                <span className="cnl-step-tag">{activeStep.num} / 04</span>
              </div>
              <ul className="cnl-step-items">
                {activeStep.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
              <div className="cnl-step-foot">
                <a className="cnl-pill" href={entry}>
                  {signedIn ? "Open my board" : "Try it on your board"}
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section
        className="cnl-pillars"
        data-sec="pillars"
        aria-labelledby="why-heading"
      >
        <div className="cnl-pillars-head">
          <p className="cnl-kicker">Match criteria</p>
          <h2 id="why-heading" className="cnl-h2">
            What goes into a match?
          </h2>
        </div>
        <div className="cnl-pillar-grid">
          <article className="cnl-pillar">
            <span className="cnl-pillar-num">01</span>
            <h3>Why this founder?</h3>
            <p>
              See the founder’s role, the problem their team works on and the
              public source behind the recommendation.
            </p>
          </article>
          <article className="cnl-pillar">
            <span className="cnl-pillar-num">02</span>
            <h3>Why this project?</h3>
            <p>
              See which contribution from your résumé connects to the team’s
              work. Pick a different project if it tells your story better.
            </p>
          </article>
          <article className="cnl-pillar">
            <span className="cnl-pillar-num">03</span>
            <h3>Is there an opening?</h3>
            <p>
              Listed internships show the role, terms and application route. An
              exploratory match gives you a founder to approach without implying
              they’re hiring.
            </p>
          </article>
        </div>
      </section>

      <section className="cnl-night">
        <div className="cnl-vista cnl-night-vista">
          <Ridges tones={NIGHT_RIDGES} stars uid={`${uid}-night`} />
          <div className="cnl-night-in">
            <p className="cnl-kicker cnl-kicker--light">Ready when you are</p>
            <h2 className="cnl-h2 cnl-h2--light">
              From a match to a conversation.
            </h2>
            <p className="cnl-night-sub">
              Keep each founder and project together on your board. Draft when
              you’re ready, edit in your own words and review a self-test before
              marking your progress.
            </p>
            <div className="cnl-hero-cta">
              <a className="cnl-pill is-lg is-light" href={entry}>
                {signedIn ? "Go to board" : "Get started"}
              </a>
              <a className="cnl-pill is-lg cnl-pill--ghost" href="/how-it-works">
                Worked example
              </a>
            </div>
          </div>
        </div>

        <footer className="cnl-foot">
          <div className="cnl-foot-brand">
            <span className="cnl-brand">
              <IntrofolioMark size={22} />
              <span>Introfolio</span>
            </span>
            <p>
              Local deterministic matching, source-linked company evidence, and
              human-edited outreach.
            </p>
          </div>
          <div className="cnl-foot-cols">
            <div>
              <p className="cnl-foot-h">Product</p>
              <a href={entry}>{signedIn ? "Open board" : "Create my board"}</a>
              <a href="/how-it-works">How it works</a>
              {!signedIn && <a href="/login">Log in</a>}
            </div>
            <div>
              <p className="cnl-foot-h">Explore</p>
              <a href="#workflow" onClick={(e) => scrollTo("workflow", e)}>
                Workflow
              </a>
              <a href="#pillars" onClick={(e) => scrollTo("pillars", e)}>
                Match criteria
              </a>
            </div>
          </div>
        </footer>
      </section>
    </div>
  );
}

const CNL_CSS = `
.cnl-root{--cnl-bg:#f8f5f0;--cnl-ink:#14110f;--cnl-mute:#645b53;--cnl-faint:#8d837a;--cnl-line:rgba(20,17,15,.1);--cnl-soft:#efeae2;--cnl-card:#fff;--cnl-dark:#100d0b;--cnl-accent:#a67438;--cnl-agent:#2c5282;--cnl-serif:"Instrument Serif","Newsreader","Iowan Old Style","Palatino Linotype",Palatino,Georgia,serif;--cnl-sans:"Inter","Inter Variable",ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;--cnl-mono:"JetBrains Mono","SF Mono",ui-monospace,Menlo,Consolas,monospace;--cnl-ease:cubic-bezier(.22,1,.36,1);position:relative;background:var(--cnl-bg);color:var(--cnl-ink);font-family:var(--cnl-sans);font-size:15px;line-height:1.5;overflow-x:clip;-webkit-font-smoothing:antialiased}
.cnl-root :where(*,*::before,*::after){box-sizing:border-box}
.cnl-root :where(h1,h2,h3,h4,p,ul){margin:0;padding:0}
.cnl-root :where(ul){list-style:none}
.cnl-root :where(a){color:inherit;text-decoration:none}
.cnl-root :where(button){font:inherit;color:inherit;background:none;border:0;padding:0;margin:0;cursor:pointer;text-align:inherit}
.cnl-root :where(a,button,[tabindex]):focus-visible{outline:2px solid var(--cnl-agent);outline-offset:3px;border-radius:8px}
.cnl-svg{display:block;max-width:none;flex:none}

.cnl-kicker{display:inline-flex;align-items:center;gap:10px;font:500 10.5px/1 var(--cnl-mono);letter-spacing:.1em;text-transform:uppercase;color:var(--cnl-ink)}
.cnl-kicker::before{content:"";width:7px;height:7px;flex:none;border-radius:50%;background:var(--cnl-accent);box-shadow:0 0 0 4px rgba(166,116,56,.18)}
.cnl-kicker--light{color:#efeeea}

.cnl-nav{position:sticky;top:0;z-index:40;height:68px;display:flex;align-items:center;gap:20px;padding:0 28px;transition:background-color .35s,box-shadow .35s}
.cnl-nav.is-scrolled{background:rgba(248,245,240,.86);-webkit-backdrop-filter:blur(14px) saturate(1.3);backdrop-filter:blur(14px) saturate(1.3);box-shadow:0 1px 0 var(--cnl-line)}
.cnl-brand{display:inline-flex;align-items:center;gap:9px;font-size:19px;font-weight:600;letter-spacing:-.03em}
.cnl-links{position:relative;display:flex;align-items:center;gap:2px;margin-left:36px;margin-right:auto}
.cnl-links::before{content:"";position:absolute;top:0;left:0;height:34px;width:var(--cnl-lw,0px);transform:translateX(var(--cnl-lx,0px));border-radius:999px;background:var(--cnl-soft);opacity:var(--cnl-lo,0);transition:transform .35s var(--cnl-ease),width .35s var(--cnl-ease),opacity .2s}
.cnl-link{position:relative;height:34px;display:inline-flex;align-items:center;padding:0 14px;font-size:13.5px;color:var(--cnl-mute);border-radius:999px;transition:color .2s}
.cnl-link:hover{color:var(--cnl-ink)}
.cnl-nav-end{display:flex;align-items:center;gap:18px;margin-left:auto}
.cnl-signin{font-size:13.5px;color:var(--cnl-mute);transition:color .2s}
.cnl-signin:hover{color:var(--cnl-ink)}
.cnl-burger{display:none;width:38px;height:38px;border-radius:999px;align-items:center;justify-content:center;background:var(--cnl-soft)}

.cnl-sheet{position:fixed;inset:0;z-index:60;background:var(--cnl-bg);display:flex;flex-direction:column;padding:16px 20px 28px}
.cnl-sheet-top{display:flex;align-items:center;justify-content:space-between;height:44px}
.cnl-sheet-links{display:flex;flex-direction:column;gap:8px;margin-top:36px}
.cnl-sheet-links a{font-family:var(--cnl-serif);font-size:40px;line-height:1.15;letter-spacing:-.02em}
.cnl-sheet-end{margin-top:auto;display:flex;gap:10px;flex-wrap:wrap}

.cnl-pill{display:inline-flex;align-items:center;justify-content:center;gap:8px;height:34px;padding:0 16px;border-radius:999px;background:var(--cnl-ink);color:var(--cnl-bg);font-size:13.5px;font-weight:500;white-space:nowrap;transition:background-color .2s,transform .2s,box-shadow .25s;box-shadow:0 1px 0 rgba(255,255,255,.12) inset,0 6px 18px -8px rgba(0,0,0,.45)}
.cnl-pill:hover{background:#242624;transform:translateY(-1px)}
.cnl-pill:active{transform:scale(.97)}
.cnl-pill.is-lg{height:44px;padding:0 22px;font-size:14.5px}
.cnl-pill.is-light{background:#fff;color:#111;border:1px solid rgba(17,18,17,.1);box-shadow:0 2px 10px -4px rgba(0,0,0,.1)}
.cnl-pill.is-light:hover{background:#fafaf8}
.cnl-pill--ghost{background:rgba(255,255,255,.08);color:#f7f7f5;border:1px solid rgba(255,255,255,.22)}
.cnl-pill--ghost:hover{background:rgba(255,255,255,.16)}

.cnl-hero{padding:42px 0 0}
.cnl-hero-copy{display:flex;flex-direction:column;align-items:center;text-align:center;padding:0 20px}
.cnl-badge{display:inline-flex;align-items:center;gap:10px;height:28px;padding:0 10px 0 12px;border-radius:999px;background:var(--cnl-soft);font:500 10.5px/1 var(--cnl-mono);letter-spacing:.06em;text-transform:uppercase;color:var(--cnl-ink);margin-bottom:22px}
.cnl-badge-dot{position:relative;width:7px;height:7px;border-radius:50%;background:var(--cnl-ink)}
.cnl-badge-dot::after{content:"";position:absolute;inset:-4px;border-radius:50%;border:1px solid var(--cnl-ink);opacity:0;animation:cnl-ping 2.6s var(--cnl-ease) infinite}
.cnl-title{font-family:var(--cnl-serif);font-weight:400;font-size:clamp(44px,6.8vw,78px);line-height:1.02;letter-spacing:-.03em;color:var(--cnl-ink);animation:cnl-fade-up .7s var(--cnl-ease) backwards}
.cnl-line{display:block}
.cnl-sub{margin-top:22px;max-width:44ch;font-size:15.5px;line-height:1.7;color:var(--cnl-mute);animation:cnl-fade-up .7s var(--cnl-ease) .1s backwards}
.cnl-hero-cta{margin-top:24px;display:flex;flex-wrap:wrap;justify-content:center;gap:10px;animation:cnl-fade-up .7s var(--cnl-ease) .18s backwards}

.cnl-hero-stage{margin-top:54px;padding:0 24px}
.cnl-vista{position:relative;overflow:hidden;border-radius:14px;background:#33403f;isolation:isolate}
.cnl-hero-vista{min-height:480px;max-width:1360px;margin:0 auto}
.cnl-ridges{position:absolute;inset:0;width:100%;height:100%;display:block}
.cnl-vista-shade{position:absolute;inset:0;pointer-events:none;background:linear-gradient(180deg,rgba(8,12,18,.06) 25%,rgba(8,12,18,.34))}

.cnl-live{position:absolute;top:18px;right:18px;display:inline-flex;align-items:center;gap:8px;height:28px;padding:0 12px;border-radius:999px;background:rgba(12,14,18,.34);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);color:#fff;font:500 11px/1 var(--cnl-mono);letter-spacing:.04em}
.cnl-live::before{content:"";width:6px;height:6px;border-radius:50%;background:#4ade80;box-shadow:0 0 0 3px rgba(74,222,128,.25)}

.cnl-chat{position:relative;z-index:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;padding:74px 20px 84px}
.cnl-b{display:flex;gap:12px;border-radius:12px;font-size:13.5px;line-height:1.55;box-shadow:0 24px 50px -24px rgba(0,0,0,.55),0 2px 6px -2px rgba(0,0,0,.18);transition:transform .35s var(--cnl-ease)}
.cnl-b:hover{transform:translateY(-3px)}
.cnl-b-dot{width:7px;height:7px;border-radius:50%;flex:none;margin-top:.55em}
.cnl-b-kicker{font:500 10px/1.2 var(--cnl-mono);text-transform:uppercase;letter-spacing:.06em;opacity:.68;margin-bottom:4px}
.cnl-b-alert{background:var(--cnl-dark);color:#f2f2ef;padding:14px 20px 14px 16px;max-width:340px;margin-left:70px}
.cnl-b-alert .cnl-b-dot{background:var(--cnl-accent)}
.cnl-b-agent{background:#fff;color:#151515;max-width:350px;margin-right:50px}
.cnl-b-agent .cnl-b-dot{background:var(--cnl-agent)}
.cnl-b-in{display:flex;gap:12px;padding:15px 20px 15px 16px}
.cnl-b-link{display:inline-flex;align-items:center;gap:4px;margin-top:8px;color:var(--cnl-agent);font-weight:500}
.cnl-b-link:hover{text-decoration:underline;text-underline-offset:3px}

.cnl-voice{display:flex;align-items:center;gap:12px;height:38px;padding:0 15px 0 13px;border-radius:10px;background:var(--cnl-dark);color:#f2f2ef;font-size:13px;max-width:100%;box-shadow:0 24px 50px -24px rgba(0,0,0,.55)}
.cnl-eq{display:flex;align-items:center;gap:2px;height:14px;flex:none}
.cnl-eq i{width:2px;height:100%;border-radius:2px;background:currentColor;animation:cnl-eq .9s ease-in-out infinite}
.cnl-eq i:nth-child(2){animation-delay:-.3s}
.cnl-eq i:nth-child(3){animation-delay:-.6s}
.cnl-eq i:nth-child(4){animation-delay:-.15s}

.cnl-scenes{position:absolute;left:50%;bottom:18px;transform:translateX(-50%);z-index:2;display:flex;gap:4px;padding:4px;border-radius:999px;background:rgba(12,14,18,.34);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);max-width:calc(100% - 24px);overflow-x:auto}
.cnl-scene{height:28px;padding:0 13px;white-space:nowrap;border-radius:999px;font-size:12px;color:rgba(255,255,255,.8);transition:background-color .25s,color .25s}
.cnl-scene[aria-pressed=true]{background:rgba(255,255,255,.18);color:#fff}

.cnl-way{padding:110px 24px 60px;text-align:center}
.cnl-h2{font-family:var(--cnl-serif);font-weight:400;font-size:clamp(34px,4.8vw,54px);line-height:1.08;letter-spacing:-.028em;margin-top:18px}
.cnl-way .cnl-h2{max-width:18ch;margin-inline:auto}
.cnl-way .cnl-h2 span{color:rgba(17,18,17,.26);transition:color .35s}
.cnl-way .cnl-h2 span.is-lit{color:var(--cnl-ink)}
.cnl-h2--light{color:#f7f7f5}

.cnl-canvas{padding:20px 0 40px}
.cnl-canvas-pin{display:grid;grid-template-columns:minmax(0,4.8fr) minmax(0,7.2fr);gap:48px;align-items:center;padding:28px 48px;max-width:1360px;margin:0 auto}
.cnl-canvas-h{margin-top:14px;font-family:var(--cnl-serif);font-size:clamp(28px,3.2vw,40px);line-height:1.08;font-weight:400;letter-spacing:-.025em}
.cnl-canvas-text{margin-top:16px;max-width:42ch;font-size:14.5px;line-height:1.75;color:var(--cnl-mute)}
.cnl-steps{margin-top:32px}
.cnl-steps li{position:relative;border-top:1px solid var(--cnl-line)}
.cnl-steps li:last-child{border-bottom:1px solid var(--cnl-line)}
.cnl-step-bar{position:absolute;left:0;right:0;top:-1px;height:1px;overflow:hidden}
.cnl-step-bar i{display:block;height:100%;background:var(--cnl-ink);transform-origin:0 50%;transform:scaleX(0);transition:transform .35s var(--cnl-ease)}
.cnl-steps li.is-on .cnl-step-bar i{transform:scaleX(1)}
.cnl-step-btn{display:flex;align-items:baseline;gap:12px;width:100%;padding:16px 0;font-size:15px;color:var(--cnl-mute);transition:color .25s}
.cnl-step-btn:hover,.cnl-steps li.is-on .cnl-step-btn{color:var(--cnl-ink)}
.cnl-step-num{font:500 12.5px/1 var(--cnl-mono);color:var(--cnl-faint)}
.cnl-steps li.is-on .cnl-step-num{color:var(--cnl-accent)}
.cnl-step-body{display:grid;grid-template-rows:0fr;transition:grid-template-rows .4s var(--cnl-ease)}
.cnl-step-body>div{overflow:hidden}
.cnl-step-body p{padding:0 0 18px;font-size:13.5px;line-height:1.7;color:var(--cnl-mute);max-width:44ch}
.cnl-steps li.is-on .cnl-step-body{grid-template-rows:1fr}

.cnl-canvas-vista{min-height:460px;display:grid;place-items:center;padding:36px 24px}
.cnl-step-card{position:relative;z-index:1;width:min(100%,420px);background:#fff;color:#111211;border-radius:14px;padding:24px;box-shadow:0 30px 60px -24px rgba(0,0,0,.45);border:1px solid rgba(0,0,0,.06);animation:cnl-fade-up .35s var(--cnl-ease)}
.cnl-step-card-head{display:flex;justify-content:space-between;align-items:flex-start;gap:12px}
.cnl-step-card h4{margin-top:10px;font-family:var(--cnl-serif);font-size:28px;font-weight:400;line-height:1.05;letter-spacing:-.02em}
.cnl-step-tag{font:500 11px/1 var(--cnl-mono);color:var(--cnl-faint);background:var(--cnl-soft);padding:6px 9px;border-radius:999px}
.cnl-step-items{display:grid;gap:10px;margin:20px 0 22px}
.cnl-step-items li{padding:11px 13px;border-radius:10px;background:#f7f7f5;border:1px solid rgba(17,18,17,.08);font-size:13px;line-height:1.45;color:#2b2e2b}
.cnl-step-foot{display:flex;justify-content:flex-start}

.cnl-pillars{max-width:1360px;margin:0 auto;padding:70px 48px 90px}
.cnl-pillars-head{margin-bottom:34px}
.cnl-pillar-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px}
.cnl-pillar{background:#fff;border:1px solid var(--cnl-line);border-radius:14px;padding:26px;box-shadow:0 12px 30px -22px rgba(0,0,0,.22);transition:transform .3s var(--cnl-ease),box-shadow .3s var(--cnl-ease)}
.cnl-pillar:hover{transform:translateY(-4px);box-shadow:0 24px 44px -24px rgba(0,0,0,.3)}
.cnl-pillar-num{display:inline-block;font:500 11px/1 var(--cnl-mono);color:var(--cnl-accent);margin-bottom:14px}
.cnl-pillar h3{font-family:var(--cnl-serif);font-size:27px;font-weight:400;letter-spacing:-.02em;margin-bottom:10px}
.cnl-pillar p{font-size:14px;line-height:1.65;color:var(--cnl-mute)}

.cnl-night{background:#100d0b;color:#f4efe8;padding:28px 24px 36px}
.cnl-night-vista{max-width:1360px;margin:0 auto;min-height:420px;display:grid;place-items:center;padding:56px 24px;text-align:center}
.cnl-night-in{position:relative;z-index:1;max-width:600px;display:flex;flex-direction:column;align-items:center}
.cnl-night-sub{margin-top:16px;font-size:15px;line-height:1.65;color:rgba(239,238,234,.75)}

.cnl-foot{max-width:1360px;margin:44px auto 0;padding-top:32px;border-top:1px solid rgba(255,255,255,.1);display:flex;justify-content:space-between;flex-wrap:wrap;gap:32px}
.cnl-foot-brand{max-width:300px}
.cnl-foot-brand p{margin-top:12px;font-size:13px;color:rgba(239,238,234,.6);line-height:1.6}
.cnl-foot-cols{display:flex;gap:56px;flex-wrap:wrap}
.cnl-foot-cols>div{display:flex;flex-direction:column;gap:8px}
.cnl-foot-h{font:500 10.5px/1 var(--cnl-mono);text-transform:uppercase;letter-spacing:.08em;color:rgba(239,238,234,.45);margin-bottom:4px}
.cnl-foot-cols a{font-size:13.5px;color:rgba(239,238,234,.82)}
.cnl-foot-cols a:hover{color:#fff}

@keyframes cnl-ping{0%{transform:scale(.9);opacity:.7}100%{transform:scale(2.4);opacity:0}}
@keyframes cnl-eq{0%,100%{transform:scaleY(.35)}50%{transform:scaleY(1)}}
@keyframes cnl-fade-up{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}

@media (max-width:1024px){
  .cnl-canvas-pin{grid-template-columns:1fr;padding:20px 24px}
  .cnl-pillars{padding:56px 24px 72px}
  .cnl-pillar-grid{grid-template-columns:1fr}
}
@media (max-width:860px){
  .cnl-nav{padding:0 16px}
  .cnl-links,.cnl-signin,.cnl-nav-end .cnl-pill{display:none}
  .cnl-burger{display:inline-flex}
  .cnl-hero-stage{padding:0 12px}
  .cnl-b-alert,.cnl-b-agent{margin-left:0;margin-right:0}
  .cnl-night{padding:18px 12px 28px}
}
@media (prefers-reduced-motion:reduce){
  .cnl-root *,.cnl-root *::before,.cnl-root *::after{animation:none !important;transition:none !important}
}
`;

