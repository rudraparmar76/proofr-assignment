"use client";
import { useState } from "react";

export default function OutreachStrategy({
  strategy,
  subject,
  onSelectSubject,
  copy,
  copied,
}) {
  const tabs = [
    strategy.subjectOptions?.length > 0 && {
      id: "subjects",
      label: `Subjects (${strategy.subjectOptions.length})`,
    },
    (strategy.followUp1 || strategy.followUp2) && {
      id: "followups",
      label: "Follow-ups",
    },
    strategy.rationale && {
      id: "rationale",
      label: "Why it fits",
    },
  ].filter(Boolean);

  const [tab, setTab] = useState(tabs[0]?.id || "subjects");
  if (tabs.length === 0) return null;
  const active = tabs.some((t) => t.id === tab) ? tab : tabs[0].id;
  const followUps = [
    strategy.followUp1 && {
      key: "f1",
      label: "Day 3–5",
      text: strategy.followUp1,
    },
    strategy.followUp2 && {
      key: "f2",
      label: "Final follow-up",
      text: strategy.followUp2,
    },
  ].filter(Boolean);

  return (
    <details className="strategy-panel">
      <summary>Outreach strategy &amp; follow-ups</summary>
      <div
        className="strategy-tabs"
        role="tablist"
        aria-label="Outreach strategy"
      >
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={active === t.id}
            className={active === t.id ? "strategy-tab active" : "strategy-tab"}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>
      {active === "subjects" && (
        <div className="strategy-list" role="tabpanel">
          {strategy.subjectOptions.map((opt, i) => {
            const selected = subject === opt;
            return (
              <button
                key={i}
                type="button"
                className="strategy-option"
                aria-pressed={selected}
                onClick={() => onSelectSubject(opt)}
              >
                <span>{opt}</span>
                <small>{selected ? "Selected" : "Use"}</small>
              </button>
            );
          })}
        </div>
      )}
      {active === "followups" && (
        <div className="strategy-list" role="tabpanel">
          {followUps.map((item) => (
            <div key={item.key} className="strategy-card">
              <div className="strategy-card-head">
                <strong>{item.label}</strong>
                <button
                  type="button"
                  className="strategy-copy"
                  onClick={() => copy(item.key, item.text)}
                >
                  {copied === item.key ? "Copied!" : "Copy"}
                </button>
              </div>
              <p>{item.text}</p>
            </div>
          ))}
        </div>
      )}
      {active === "rationale" && (
        <div className="strategy-card" role="tabpanel">
          <p>{strategy.rationale}</p>
        </div>
      )}
    </details>
  );
}

