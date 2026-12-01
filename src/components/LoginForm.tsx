"use client";

import { useState } from "react";

export function LoginForm() {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (res.ok) {
        // Full reload on purpose: the server page needs the new session cookie.
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        window.location.href = "/";
        return;
      }
      const data = await res.json().catch(() => ({}));
      setError(data.error ?? "Couldn't sign in.");
    } catch {
      setError("Couldn't reach PrayBud. Check your connection.");
    }
    setBusy(false);
  }

  return (
    <form onSubmit={submit}>
      {/* eslint-disable-next-line @next/next/no-img-element -- tiny static svg */}
      <img src="/icon.svg" width={56} height={56} alt="" />
      <h1>PrayBud</h1>
      <p>Your prayer list, with scripture for every request.</p>
      <label htmlFor="pw">Password</label>
      <input
        id="pw"
        type="password"
        autoComplete="current-password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        required
        autoFocus
      />
      <button className="btn pri" disabled={busy || !password}>
        {busy ? "Signing in…" : "Open my prayer list"}
      </button>
      <div className="status bad" role="alert">
        {error}
      </div>
    </form>
  );
}
