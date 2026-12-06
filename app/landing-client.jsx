"use client";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { IntrofolioMark } from "./wordmark.jsx";
import "./landing.css";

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
    title: "Draft mail & export .eml",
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
  const vistaRef = useRef(null);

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

  useEffect(() => {
    const root = rootRef.current;
    if (!root || reduced || typeof IntersectionObserver === "undefined") return;
    const vh = window.innerHeight || 800;
    const targets = Array.from(root.querySelectorAll(".cnl-reveal")).filter(
      (el) => el.getBoundingClientRect().top > vh * 0.95,
    );
    targets.forEach((el) => el.classList.add("is-pending"));
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.remove("is-pending");
            io.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.14, rootMargin: "0px 0px -24px 0px" },
    );
    targets.forEach((el) => io.observe(el));
    return () => {
      io.disconnect();
      targets.forEach((el) => el.classList.remove("is-pending"));
    };
  }, [reduced]);

  const onVistaMove = (e) => {
    const el = vistaRef.current;
    if (!el || reduced || e.pointerType === "touch") return;
    const r = el.getBoundingClientRect();
    const nx = (e.clientX - r.left) / r.width - 0.5;
    const ny = (e.clientY - r.top) / r.height - 0.5;
    el.style.setProperty("--cnl-mx", `${(nx * 18).toFixed(1)}px`);
    el.style.setProperty("--cnl-my", `${(ny * 12).toFixed(1)}px`);
  };

  const onVistaLeave = () => {
    setPaused(false);
    const el = vistaRef.current;
    if (!el) return;
    el.style.setProperty("--cnl-mx", "0px");
    el.style.setProperty("--cnl-my", "0px");
  };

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
            href="#walkthrough"
            onPointerEnter={movePill}
            onClick={(e) => scrollTo("walkthrough", e)}
          >
            Walkthrough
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
            <a href="#walkthrough" onClick={(e) => scrollTo("walkthrough", e)}>
              Walkthrough
            </a>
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
            <a
              className="cnl-pill is-lg is-light"
              href="#walkthrough"
              onClick={(e) => scrollTo("walkthrough", e)}
            >
              Watch walkthrough
            </a>
          </div>
        </div>

        <div className="cnl-hero-stage">
          <div
            ref={vistaRef}
            className="cnl-vista cnl-hero-vista"
            onPointerEnter={() => setPaused(true)}
            onPointerMove={onVistaMove}
            onPointerLeave={onVistaLeave}
          >
            <Ridges tones={FOG_RIDGES} uid={`${uid}-hero`} />
            <div className="cnl-vista-shade" />

            <div className="cnl-live">
              <span>
                <b>3</b> focused matches
              </span>
            </div>

            <div className="cnl-chat" key={sceneIdx}>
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

      <section className="cnl-walkthrough" data-sec="walkthrough">
        <div className="cnl-walkthrough-head cnl-reveal">
          <p className="cnl-kicker">Product walkthrough</p>
          <h2 className="cnl-h2">See Introfolio in 78 seconds.</h2>
          <p className="cnl-walkthrough-sub">
            From résumé extraction and deterministic founder matching to
            consent-first Groq drafting and safe .eml self-test exports.
          </p>
        </div>
        <div className="cnl-video-frame cnl-reveal">
          <video
            controls
            preload="metadata"
            playsInline
            src="/introfolio-walkthrough.mp4"
            aria-label="Introfolio product walkthrough video"
          />
        </div>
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

          <div className="cnl-vista cnl-canvas-vista cnl-reveal">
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
          <article className="cnl-pillar cnl-reveal">
            <span className="cnl-pillar-num">01</span>
            <h3>Why this founder?</h3>
            <p>
              See the founder’s role, the problem their team works on and the
              public source behind the recommendation.
            </p>
          </article>
          <article className="cnl-pillar cnl-reveal">
            <span className="cnl-pillar-num">02</span>
            <h3>Why this project?</h3>
            <p>
              See which contribution from your résumé connects to the team’s
              work. Pick a different project if it tells your story better.
            </p>
          </article>
          <article className="cnl-pillar cnl-reveal">
            <span className="cnl-pillar-num">03</span>
            <h3>Is there an opening?</h3>
            <p>
              Listed internships show the role, terms and application route. An
              exploratory match gives you a founder to approach without implying
              they’re hiring.
            </p>
          </article>
        </div>

        <div className="cnl-scoring cnl-reveal" aria-label="Deterministic scoring rubric">
          <div className="cnl-scoring-head">
            <p className="cnl-kicker">0–4 Scoring mechanism</p>
            <h3>Transparent, deterministic ranking</h3>
            <p>
              Every match is scored from 0 to 4 using confirmed facts—never
              black-box heuristics—then sorted by score and source recency.
            </p>
          </div>
          <div className="cnl-scoring-grid">
            <div className="cnl-score-item">
              <span className="cnl-score-pts">+3</span>
              <strong>Domain &amp; problem overlap</strong>
              <p>Your résumé project tackles the same problem space as the team.</p>
            </div>
            <div className="cnl-score-item">
              <span className="cnl-score-pts">+2</span>
              <strong>Skill &amp; role alignment</strong>
              <p>Your project demonstrates tools or languages in the role or product.</p>
            </div>
            <div className="cnl-score-item">
              <span className="cnl-score-pts">+1</span>
              <strong>Confirmed interest</strong>
              <p>Your stated interests align with the company’s domain.</p>
            </div>
            <div className="cnl-score-item">
              <span className="cnl-score-pts">+1</span>
              <strong>Founder background bonus</strong>
              <p>The founder’s own documented background overlaps your work.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="cnl-night">
        <div className="cnl-vista cnl-night-vista">
          <Ridges tones={NIGHT_RIDGES} stars uid={`${uid}-night`} />
          <div className="cnl-night-in cnl-reveal">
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

