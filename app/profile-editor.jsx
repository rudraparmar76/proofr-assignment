"use client";
import { useState } from "react";
import { pdfBytes, pdfSizeMessage } from "../src/pdf-limit.js";

const emptyProject = () => ({
  id: crypto.randomUUID(),
  name: "",
  original: "",
  contribution: "",
});
const blank = {
  name: "",
  portfolio_url: "",
  education: "",
  employers: "",
  skills: "",
  interests: "",
  goal: "Discuss relevant work",
  track: "engineering",
  location: "India",
  work_mode: "remote",
  paid_only: false,
  version: 0,
};

const bulletLine = /^(?:[•●▪◦‣*]|[-–—](?=\s)|\d{1,2}[.)](?=\s))\s*/u;
const stackLine =
  /^(?:tools(?: used)?|tech(?:nology)? stack|technologies(?: used)?|frameworks)\s*:\s*(.+)$/i;

function splitLines(text) {
  return String(text || "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
}

function FormattedLines({ text }) {
  const lines = splitLines(text);
  const blocks = [];
  let list = [];
  const flush = () => {
    if (list.length) {
      blocks.push({ type: "list", items: list });
      list = [];
    }
  };
  for (const line of lines) {
    if (bulletLine.test(line)) list.push(line.replace(bulletLine, ""));
    else {
      flush();
      blocks.push({ type: "line", text: line });
    }
  }
  flush();
  return (
    <>
      {blocks.map((b, i) =>
        b.type === "list" ? (
          <ul key={i} className="resume-bullets">
            {b.items.map((item, j) => (
              <li key={j}>{item}</li>
            ))}
          </ul>
        ) : (
          <p key={i} className="resume-line">
            {b.text}
          </p>
        ),
      )}
    </>
  );
}

function FormattedSkills({ text }) {
  const lines = splitLines(text);
  return (
    <div className="resume-skills">
      {lines.map((line, i) => {
        const colon = line.indexOf(":");
        const label =
          colon > 0 && colon < 32 ? line.slice(0, colon).trim() : "";
        const raw = label ? line.slice(colon + 1) : line;
        const items = raw
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);
        return (
          <div key={i} className="resume-skill-row">
            {label && <strong className="resume-skill-label">{label}</strong>}
            <div className="resume-skill-tags">
              {items.map((item, j) => (
                <span key={j} className="resume-tag">
                  {item}
                </span>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function ExtractedResumeCard({
  form,
  title = "Extracted résumé preview",
  subtitle,
}) {
  const projects = form.projects.filter(
    (p) => p.name.trim() || p.contribution.trim(),
  );
  return (
    <section className="resume-preview-card" aria-label={title}>
      <div className="resume-preview-top">
        <span className="paper-label">{title}</span>
        {subtitle && <small className="resume-preview-sub">{subtitle}</small>}
      </div>
      <header className="resume-preview-head">
        <h3>{form.name.trim() || "Candidate profile"}</h3>
        {form.portfolio_url?.trim() && (
          <p className="resume-line">
            <a href={form.portfolio_url} target="_blank" rel="noreferrer">
              {form.portfolio_url} ↗
            </a>
          </p>
        )}
        <div className="role-facts">
          <span>{form.track.replaceAll("_", " ")}</span>
          <span>{form.work_mode}</span>
          <span>{form.location.trim() || "Any location"}</span>
          {!!form.paid_only && <span>Paid only</span>}
        </div>
      </header>
      {form.education.trim() && (
        <div className="resume-preview-block">
          <h4>Education</h4>
          <FormattedLines text={form.education} />
        </div>
      )}
      {form.skills.trim() && (
        <div className="resume-preview-block">
          <h4>Skills</h4>
          <FormattedSkills text={form.skills} />
        </div>
      )}
      {form.employers.trim() && (
        <div className="resume-preview-block">
          <h4>Experience</h4>
          <FormattedLines text={form.employers} />
        </div>
      )}
      {projects.length > 0 && (
        <div className="resume-preview-block">
          <h4>Projects</h4>
          <div className="resume-project-list">
            {projects.map((item) => {
              const lines = splitLines(item.contribution);
              const tools = [];
              const bullets = [];
              for (const line of lines) {
                const m = line.match(stackLine);
                if (m)
                  tools.push(
                    ...m[1]
                      .split(",")
                      .map((s) => s.trim())
                      .filter(Boolean),
                  );
                else bullets.push(line.replace(bulletLine, ""));
              }
              return (
                <article key={item.id} className="resume-project-item">
                  <strong>{item.name || "Untitled project"}</strong>
                  {tools.length > 0 && (
                    <div className="resume-skill-tags">
                      {tools.map((t, i) => (
                        <span key={i} className="resume-tag">
                          {t}
                        </span>
                      ))}
                    </div>
                  )}
                  {bullets.length > 0 && (
                    <ul className="resume-bullets">
                      {bullets.map((b, i) => (
                        <li key={i}>{b}</li>
                      ))}
                    </ul>
                  )}
                </article>
              );
            })}
          </div>
        </div>
      )}
      {form.interests.trim() && (
        <div className="resume-preview-block">
          <h4>Interests</h4>
          <FormattedLines text={form.interests} />
        </div>
      )}
      {form.goal.trim() && (
        <div className="resume-preview-foot">
          <span className="paper-label">Outreach goal</span>
          <p>{form.goal}</p>
        </div>
      )}
    </section>
  );
}

export default function ProfileEditor({
  accountId,
  initial,
  projects,
  onSave,
  onDelete,
  busy,
}) {
  const [form, setForm] = useState(() => ({
    ...blank,
    ...initial,
    projects: projects?.length ? projects : [emptyProject()],
  }));
  const [review, setReview] = useState(false);
  const [manual, setManual] = useState(!!initial);
  const [extracted, setExtracted] = useState(false);
  const [text, setText] = useState(""),
    [notice, setNotice] = useState(""),
    [reading, setReading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const change = (key, value) => setForm((p) => ({ ...p, [key]: value }));
  const project = (id, key, value) =>
    setForm((p) => ({
      ...p,
      projects: p.projects.map((r) =>
        r.id === id ? { ...r, [key]: value } : r,
      ),
    }));
  async function extract(file) {
    setNotice("");
    setReading(true);
    try {
      let input = { action: "extract", text };
      if (file) {
        if (file.size > pdfBytes) throw Error(pdfSizeMessage);
        const data = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result);
          reader.onerror = reject;
          reader.readAsDataURL(file);
        });
        input = { action: "extract", pdf: data.split(",")[1] };
      }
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
      if (!res.ok) throw Error(result.error);
      const facts = result.facts;
      setForm((p) => ({
        ...p,
        ...facts,
        projects: facts.projects.length
          ? facts.projects.map((r) => ({
              ...r,
              id:
                p.projects.find((old) => old.name === r.name)?.id ||
                crypto.randomUUID(),
            }))
          : [emptyProject()],
      }));
      setManual(true);
      setExtracted(true);
      setNotice(
        "Review the extracted résumé card below and edit any field before proceeding.",
      );
    } catch (e) {
      setNotice(e.message || "Paste your résumé text to continue.");
    } finally {
      setReading(false);
    }
  }
  if (review)
    return (
      <div className="detail review-profile">
        <h2
          tabIndex={-1}
          ref={(node) => {
            if (node) node.focus();
          }}
        >
          Review your profile
        </h2>
        <ExtractedResumeCard
          form={form}
          title="Confirmed résumé profile"
          subtitle="This is what will be used for matching and outreach drafts."
        />
        <div className="actions">
          <button disabled={busy} onClick={() => setReview(false)}>
            Back to edit
          </button>
          <button
            className="primary"
            disabled={busy}
            onClick={() => onSave(form)}
          >
            Confirm facts and find matches
          </button>
        </div>
      </div>
    );
  return (
    <div className="detail">
      <h2>Your résumé</h2>
      <section>
        <p>
          Introfolio sends your PDF or pasted text to its server for extraction.
          Your original upload isn’t saved. The profile facts you confirm are
          stored in Supabase.
        </p>
        <label>
          Text-based PDF (up to 3 MB, 30 pages)
          <input
            type="file"
            accept="application/pdf,.pdf"
            disabled={reading}
            onChange={(e) => {
              const file = e.target.files[0];
              if (file) extract(file);
              e.target.value = "";
            }}
          />
        </label>
        <label>
          Paste résumé text
          <textarea
            rows="4"
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={60000}
          />
        </label>
        <button disabled={reading || !text.trim()} onClick={() => extract()}>
          Extract facts
        </button>
        {reading && <p role="status">Reading résumé…</p>}
        {notice && (
          <p className="notice" role="status">
            {notice}
          </p>
        )}
        {!manual && (
          <button
            className="link"
            disabled={reading}
            onClick={() => setManual(true)}
          >
            Enter details manually
          </button>
        )}
      </section>
      {extracted && (
        <ExtractedResumeCard
          form={form}
          subtitle="Updates live as you edit the fields below."
        />
      )}
      {manual && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setReview(true);
          }}
        >
          <label>
            Name
            <input
              required
              maxLength={120}
              value={form.name}
              onChange={(e) => change("name", e.target.value)}
            />
          </label>
          <label>
            GitHub or portfolio link
            <input
              type="url"
              maxLength={300}
              placeholder="https://github.com/username"
              value={form.portfolio_url || ""}
              onChange={(e) => change("portfolio_url", e.target.value)}
            />
          </label>
          {["education", "employers", "skills", "interests"].map((key) => (
            <label key={key}>
              {key[0].toUpperCase() + key.slice(1)}
              <textarea
                rows="2"
                value={form[key]}
                maxLength={2000}
                onChange={(e) => change(key, e.target.value)}
              />
            </label>
          ))}
          <h3>Résumé projects</h3>
          {form.projects.map((r, i) => (
            <fieldset key={r.id}>
              <legend>Project {i + 1}</legend>
              <label>
                Project name
                <input
                  required
                  value={r.name}
                  onChange={(e) => project(r.id, "name", e.target.value)}
                />
              </label>
              <label>
                Original résumé bullet
                <textarea
                  value={r.original}
                  onChange={(e) => project(r.id, "original", e.target.value)}
                />
              </label>
              <label>
                My personal contribution
                <textarea
                  required
                  value={r.contribution}
                  onChange={(e) =>
                    project(r.id, "contribution", e.target.value)
                  }
                />
              </label>
              {form.projects.length > 1 && (
                <button
                  type="button"
                  onClick={() =>
                    change(
                      "projects",
                      form.projects.filter((v) => v.id !== r.id),
                    )
                  }
                >
                  Remove project
                </button>
              )}
            </fieldset>
          ))}
          <button
            type="button"
            onClick={() =>
              change("projects", [...form.projects, emptyProject()])
            }
          >
            Add project
          </button>
          <section>
            <h3>Search preferences</h3>
            <label>
              Internship track
              <select
                value={form.track}
                onChange={(e) => change("track", e.target.value)}
              >
                {[
                  "engineering",
                  "marketing",
                  "operations",
                  "developer_relations",
                  "science_partnerships",
                  "design",
                  "analytics",
                ].map((t) => (
                  <option value={t} key={t}>
                    {t.replace("_", " ")}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Required location
              <input
                value={form.location}
                placeholder="Leave blank for any location"
                onChange={(e) => change("location", e.target.value)}
              />
            </label>
            <label>
              Work mode
              <select
                value={form.work_mode}
                onChange={(e) => change("work_mode", e.target.value)}
              >
                {["any", "remote", "onsite", "hybrid"].map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </label>
            <label className="inline-check">
              <input
                type="checkbox"
                checked={!!form.paid_only}
                onChange={(e) => change("paid_only", e.target.checked)}
              />
              Require documented pay
            </label>
            <label>
              Outreach goal or question
              <input
                required
                maxLength={500}
                value={form.goal}
                onChange={(e) => change("goal", e.target.value)}
              />
            </label>
          </section>
          <button className="primary" disabled={busy || reading}>
            Review profile
          </button>
        </form>
      )}
      {initial && (
        <section>
          {deleting ? (
            <>
              <p>
                Delete this profile, its board, drafts, history and saved email
                captures?
              </p>
              <button onClick={onDelete}>Confirm deletion</button>{" "}
              <button onClick={() => setDeleting(false)}>Cancel</button>
            </>
          ) : (
            <button onClick={() => setDeleting(true)}>Delete my profile</button>
          )}
        </section>
      )}
    </div>
  );
}
