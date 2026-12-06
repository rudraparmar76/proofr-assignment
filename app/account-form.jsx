"use client";
import { useState } from "react";
import Wordmark from "./wordmark.jsx";

export default function AccountForm({ signup = false }) {
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const fields = new FormData(event.currentTarget);
    setError("");
    setBusy(true);
    try {
      const res = await fetch("/api/auth/" + (signup ? "signup" : "login"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(fields)),
      });
      const result = await res.json();
      if (!res.ok) throw Error(result.error);
      localStorage.setItem("introfolio-session", crypto.randomUUID());
      window.location.replace("/board");
    } catch (err) {
      setError(err.message || "Please try again.");
      setBusy(false);
    }
  }
  return (
    <div className="account-page">
      <nav className="public-nav">
        <Wordmark />
        <a className="quiet-link" href="/">
          Back to home
        </a>
      </nav>
      <main className="account-main">
        <section className="auth-card">
          <p className="folio-label">Student workspace</p>
          <h1>{signup ? "Create your board." : "Welcome back."}</h1>
          <p>
            {signup
              ? "Add your résumé and find founders whose work connects to your projects."
              : "Log in to pick up your shortlist, drafts and founder conversations."}
          </p>
          <form onSubmit={submit}>
            <label>
              Email
              <input
                autoComplete="username"
                name="email"
                type="email"
                maxLength={254}
                required
              />
            </label>
            <label>
              Password
              <input
                autoComplete={signup ? "new-password" : "current-password"}
                name="password"
                type="password"
                minLength={signup ? 12 : 1}
                maxLength={256}
                required
                aria-describedby={signup ? "password-help" : undefined}
              />
            </label>
            {signup && (
              <small id="password-help">Use at least 12 characters.</small>
            )}
            {error && (
              <p role="alert" className="notice">
                {error}
              </p>
            )}
            <button className="ink-link" disabled={busy}>
              {busy
                ? "Opening your board…"
                : signup
                  ? "Create account"
                  : "Log in"}
            </button>
          </form>
          <p className="alternate">
            {signup ? "Already have an account?" : "New to Introfolio?"}{" "}
            <a href={signup ? "/login" : "/signup"}>
              {signup ? "Log in" : "Create an account"}
            </a>
          </p>
        </section>
        <p className="account-note">
          Your account and board are stored on this computer.
        </p>
      </main>
    </div>
  );
}
