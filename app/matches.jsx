"use client";
import { useRef, useState } from "react";
import {
  anyFilters,
  filtersFor,
  inSearch,
  locationFits,
  payStatus,
  shortlistResults,
} from "../src/discovery.js";
import {
  Evidence,
  ListingStatus,
  RoleFacts,
  TrustCard,
  readable,
} from "./opportunity-evidence.jsx";
export function RouteLink({ route }) {
  if (!route)
    return <span className="meta">No application route established.</span>;
  const email = route.kind.endsWith("_email");
  return (
    <a
      href={email ? "mailto:" + route.destination : route.destination}
      target="_blank"
      rel="noreferrer"
    >
      {route.purpose} ↗
    </a>
  );
}
function SelectFilter({ label, value, onChange, options, any = "Any" }) {
  return (
    <label>
      {label}
      <select
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="any">{any}</option>
        {options.map((v) => (
          <option key={v} value={v}>
            {readable(v)}
          </option>
        ))}
      </select>
    </label>
  );
}
function profileComparison(role, profile) {
  if (role.display_status !== "Open internship listed")
    return role.display_status === "Listing closed"
      ? "This role is closed."
      : "Its opening needs a fresh source check.";
  if (role.track !== profile.track)
    return (
      "You selected " +
      readable(profile.track) +
      ". This role is in " +
      readable(role.track) +
      "."
    );
  if (profile.work_mode !== "any" && profile.work_mode !== role.work_mode)
    return "Your preferred work mode is " + profile.work_mode + ".";
  if (!locationFits(role, profile.location))
    return (
      "Eligibility in " + profile.location + " is unconfirmed for this role."
    );
  if (profile.paid_only && payStatus(role) !== "paid")
    return "Your profile requires documented pay.";
  return "Meets your track, work mode, location and pay preferences.";
}
function CatalogCard({
  match,
  projects,
  profile,
  existing,
  projectId,
  onProjectChange,
  onSave,
  onOpen,
  busy,
}) {
  const role = match.role;
  const project = projects.find((p) => p.id === projectId);
  const isOpen = role.display_status === "Open internship listed";
  return (
    <article className="catalog-card">
      <div className="post-top">
        <div>
          <h3>{role.title}</h3>
          <div className="post-sub">
            <span className="company-label">{match.company}</span>
            <ListingStatus role={role} />
          </div>
        </div>
        <span className="post-logo" aria-hidden="true">
          {match.company.slice(0, 1)}
        </span>
      </div>
      <RoleFacts role={role} />
      <p className="card-summary">{profileComparison(role, profile)}</p>
      <details className="card-details">
        <summary>Company source &amp; verification</summary>
        {role.conditions && <p className="card-conditions">{role.conditions}</p>}
        <TrustCard match={match} />
      </details>
      <details className="card-details">
        <summary>Founder and project fit · {match.score}/4</summary>
        <Evidence match={match} option={match} project={project} />
      </details>
      {isOpen && (
        <div className="actions">
          <label>
            Résumé project
            <select
              value={projectId}
              onChange={(e) => onProjectChange(e.target.value)}
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <button
            className="primary"
            disabled={busy}
            onClick={() =>
              existing && existing.project_id === projectId
                ? onOpen(existing.id)
                : onSave(projectId)
            }
          >
            {existing
              ? existing.project_id === projectId
                ? "Open card"
                : "Save project choice"
              : "Save"}
          </button>
        </div>
      )}
    </article>
  );
}
export default function Matches({ data, act, busy, openCard, view, setView }) {
  const [choices, setChoices] = useState({});
  const p = data.profile;
  const mode = view.mode || "explore";
  const setMode = (mode) => setView({ ...view, mode });
  const catalog = mode === "catalog";
  const defaults = mode === "listed" ? filtersFor(p) : anyFilters;
  const filters = { ...defaults, ...view[mode], query: view.query || "" };
  const setFilter = (key, value) =>
    setView({ ...view, [mode]: { ...view[mode], [key]: value } });
  const reset = () => setView({ ...view, [mode]: {}, query: "" });
  const matches = catalog ? [] : shortlistResults(data.pool[mode], filters);
  const catalogItems = data.pool.catalog.filter((m) => inSearch(m, filters));
  const uniqueRoles = new Map();
  for (const m of catalogItems) {
    const key = m.companyId + "/" + m.roleId;
    if (!uniqueRoles.has(key)) uniqueRoles.set(key, m);
  }
  const listings = [...uniqueRoles.values()].sort(
    (a, b) =>
      a.company.localeCompare(b.company) ||
      a.role.title.localeCompare(b.role.title),
  );
  const themes = [
    ...new Set(
      [...data.pool.explore, ...data.pool.catalog].map((m) => m.theme),
    ),
  ].sort();
  const tracks = [...new Set(data.catalogRoles.map((r) => r.track))].sort();
  const touch = useRef(null);
  const current = data.reviews.filter((r) =>
    mode === "listed" ? r.role_id : !r.role_id,
  );
  const last = current.find(
    (r) =>
      !r.application_id ||
      data.cards.some(
        (c) =>
          c.id === r.application_id &&
          c.revision === 1 &&
          !c.body &&
          !c.deliveries.length,
      ),
  );
  const visible = matches.filter(
    (m) =>
      !current.some(
        (r) =>
          r.company_id === m.companyId &&
          r.founder_id === m.founderId &&
          r.role_id === m.roleId,
      ),
  );
  return (
    <div className="detail discovery">
      <p>
        Explore founders and internships using {p.name}’s confirmed résumé
        projects.{" "}
        <a href="/how-it-works#sources" target="_blank" rel="noreferrer">
          Where the data comes from ↗
        </a>
      </p>
      <div className="discovery-tabs">
        {[
          ["explore", "Explore founders"],
          ["listed", "Listed internships"],
          ["catalog", "View all " + data.catalogRoles.length + " listings"],
        ].map(([key, label]) => (
          <button
            key={key}
            aria-pressed={mode === key}
            onClick={() => setMode(key)}
          >
            {label}
          </button>
        ))}
      </div>
      <div
        role="search"
        aria-label="Opportunity search"
        className="discovery-search"
      >
        <label className="query">
          Search opportunities
          <input
            type="search"
            maxLength={200}
            value={filters.query}
            onChange={(e) => setView({ ...view, query: e.target.value })}
            placeholder="Search company, founder, role or keyword"
          />
        </label>
        <div className="filter-row">
          <SelectFilter
            label="Sector"
            value={filters.theme || "any"}
            options={themes}
            any="All sectors"
            onChange={(v) => setFilter("theme", v === "any" ? "" : v)}
          />
          {mode !== "explore" && (
            <>
              <SelectFilter
                label="Track"
                value={filters.track}
                options={tracks}
                any="All tracks"
                onChange={(v) => setFilter("track", v)}
              />
              <SelectFilter
                label="Work mode"
                value={filters.work_mode}
                options={["remote", "hybrid", "onsite", "unknown"]}
                onChange={(v) => setFilter("work_mode", v)}
              />
              <label>
                Location
                <input
                  value={filters.location}
                  maxLength={120}
                  placeholder="Any location"
                  list="discovery-locations"
                  onChange={(e) => setFilter("location", e.target.value)}
                />
              </label>
              <datalist id="discovery-locations">
                {["India", "Bengaluru", "Chennai", "Mumbai"].map((city) => (
                  <option key={city} value={city} />
                ))}
              </datalist>
              <SelectFilter
                label="Pay"
                value={filters.pay}
                options={["paid", "unpaid", "unspecified"]}
                onChange={(v) => setFilter("pay", v)}
              />
              {catalog && (
                <SelectFilter
                  label="Listing status"
                  value={filters.status}
                  options={[
                    ...new Set(data.catalogRoles.map((r) => r.display_status)),
                  ]}
                  onChange={(v) => setFilter("status", v)}
                />
              )}
            </>
          )}
          <button className="reset-search" onClick={reset}>
            {mode === "listed" ? "Reset to profile" : "Clear filters"}
          </button>
        </div>
      </div>
      <header className="results-heading">
        <div>
          <h3>
            {catalog
              ? "All internship listings"
              : mode === "listed"
                ? "Matching internships"
                : "Founder matches"}
          </h3>
          <p>
            {catalog
              ? "Includes closed roles and roles outside your profile preferences."
              : mode === "listed"
                ? "Open roles with documented project or interest overlap."
                : "Founders whose company or work connects to your résumé."}
          </p>
        </div>
        <span role="status">
          {catalog
            ? listings.length + " of " + data.catalogRoles.length
            : visible.length + " to review"}
        </span>
      </header>
      {catalog && (
        <div className="catalog-grid">
          {listings.map((m) => {
            const key = [m.companyId, m.founderId, m.roleId].join("/");
            const existing = data.cards.find(
              (c) =>
                c.company_id === m.companyId &&
                c.founder_id === m.founderId &&
                c.role_id === m.roleId,
            );
            const projectId =
              choices[key] || existing?.project_id || m.projectId;
            return (
              <CatalogCard
                key={m.companyId + "/" + m.roleId}
                match={m}
                projects={data.projects}
                profile={p}
                existing={existing}
                projectId={projectId}
                busy={busy}
                onProjectChange={(id) => setChoices({ ...choices, [key]: id })}
                onOpen={openCard}
                onSave={(pid) =>
                  act({
                    action: "add",
                    companyId: m.companyId,
                    founderId: m.founderId,
                    roleId: m.roleId,
                    projectId: pid,
                    filters: {
                      ...anyFilters,
                      track: m.role.track,
                      work_mode: m.role.work_mode,
                      location: m.role.location || "any",
                    },
                  })
                }
              />
            );
          })}
        </div>
      )}
      {(catalog ? !listings.length : !matches.length) && (
        <p className="empty-search" role="status">
          {catalog
            ? "No listings match this search."
            : mode === "listed"
              ? "No current listing matches your search and project evidence."
              : "No founder matches these terms and your confirmed evidence."}{" "}
          Try another keyword or broaden a filter.
        </p>
      )}
      {!catalog && last && (
        <div className="review-feedback">
          <span role="status">
            {data.pool[mode].find((m) => m.companyId === last.company_id)
              ?.company || last.company_id}{" "}
            · {last.application_id ? "Saved" : "Skipped"}
          </span>
          {last.application_id && (
            <button onClick={() => openCard(last.application_id)}>
              Open card
            </button>
          )}
          <button
            disabled={busy}
            onPointerUp={(e) => {
              if (e.pointerType === "touch")
                act({ action: "undo", reviewId: last.id });
            }}
            onClick={(e) => {
              if (e.nativeEvent.pointerType !== "touch")
                act({ action: "undo", reviewId: last.id });
            }}
          >
            Undo
          </button>
        </div>
      )}
      {!!matches.length && !visible.length && (
        <p>All matches in this view have been reviewed.</p>
      )}
      {!!visible.length && (
        <p className="swipe-hint">
          Swipe right to save or left to skip. You can also use the buttons.
        </p>
      )}
      <div className="match-grid">
        {visible.map((m) => {
          const key = [m.companyId, m.founderId, m.roleId].join("/");
          const existing = data.cards.find(
            (c) =>
              c.company_id === m.companyId &&
              c.founder_id === m.founderId &&
              c.role_id === m.roleId,
          );
          const projectId = choices[key] || existing?.project_id || m.projectId;
          const option = m.options.find((o) => o.projectId === projectId);
          const decide = (action) =>
            act({
              action,
              companyId: m.companyId,
              founderId: m.founderId,
              roleId: m.roleId,
              projectId,
              filters,
            });
          return (
            <section
              className="pick"
              key={key}
              onTouchStart={(e) => {
                touch.current = null;
                if (
                  existing ||
                  busy ||
                  e.touches.length !== 1 ||
                  e.target.closest("button,select,label,a,input")
                )
                  return;
                touch.current = {
                  key,
                  x: e.touches[0].clientX,
                  y: e.touches[0].clientY,
                };
              }}
              onTouchCancel={() => {
                touch.current = null;
              }}
              onTouchEnd={(e) => {
                const start = touch.current;
                touch.current = null;
                if (!start || start.key !== key || busy || e.touches.length)
                  return;
                const dx = e.changedTouches[0].clientX - start.x,
                  dy = e.changedTouches[0].clientY - start.y;
                if (Math.abs(dx) >= 65 && Math.abs(dx) > Math.abs(dy) * 1.7)
                  decide(dx > 0 ? "save" : "skip");
              }}
            >
              <div className="post-top">
                <div>
                  <h3>{m.company}</h3>
                  <div className="post-sub">
                    <span className="pick-subtitle">
                      {m.role?.title || m.theme}
                    </span>
                    <ListingStatus role={m.role} />
                    <span className="fit-score">Fit {option.score}/4</span>
                  </div>
                </div>
                <span className="post-logo" aria-hidden="true">
                  {m.company.slice(0, 1)}
                </span>
              </div>
              <Evidence
                match={m}
                option={option}
                project={data.projects.find((r) => r.id === projectId)}
              >
                <label>
                  Résumé project
                  <select
                    value={projectId}
                    onChange={(e) =>
                      setChoices({ ...choices, [key]: e.target.value })
                    }
                  >
                    {data.projects.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                </label>
              </Evidence>
              <details className="card-details">
                <summary>
                  {m.role
                    ? "Role requirements & source verification"
                    : "Source & verification"}
                </summary>
                {m.role && (
                  <div className="application-route">
                    <RoleFacts role={m.role} />
                    {option.companyFact !== m.role.conditions && (
                      <p>{m.role.conditions}</p>
                    )}
                  </div>
                )}
                <TrustCard match={m} />
              </details>
              <div className="actions">
                <button
                  className="primary"
                  disabled={busy}
                  onClick={() =>
                    existing && existing.project_id === projectId
                      ? openCard(existing.id)
                      : decide(existing ? "add" : "save")
                  }
                >
                  {existing
                    ? existing.project_id === projectId
                      ? "Open card"
                      : "Save project choice"
                    : "Save"}
                </button>
                {!existing && (
                  <button disabled={busy} onClick={() => decide("skip")}>
                    Skip
                  </button>
                )}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
