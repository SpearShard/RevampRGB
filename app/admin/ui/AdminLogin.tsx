"use client";

import { FormEvent, useState } from "react";

export default function AdminLogin() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to sign in.");
      window.location.assign("/admin/projects");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to sign in.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-transparent px-5 py-12 text-[#f2f2f5]">
      <section className="apple-liquid-glass w-full max-w-[400px] rounded-3xl border border-white/12 bg-[#08090d]/75 p-8 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_28px_80px_rgba(0,0,0,0.65)] backdrop-blur-2xl sm:p-10">
        <a href="/project" className="inline-flex items-baseline gap-2.5 font-[family-name:var(--font-chillax)] text-xl font-semibold tracking-[-0.03em]">
          <span>
            <span className="text-[#ff2e55]">R</span>
            <span className="text-[#26f270]">G</span>
            <span className="text-[#2f7bff]">B</span>
          </span>
          <span className="text-xs font-medium uppercase tracking-[0.2em] text-white/55">CMS</span>
        </a>

        <div className="mt-10">
          <p className="text-[10px] font-medium uppercase tracking-[0.28em] text-white/45">Studio workspace</p>
          <h1 className="mt-2.5 font-[family-name:var(--font-chillax)] text-3xl font-semibold tracking-[-0.03em] text-white">Sign in</h1>
          <p className="mt-2 text-xs leading-5 text-white/55">Sign in with your CMS Supabase account.</p>
        </div>

        <form onSubmit={submit} className="mt-8 space-y-5">
          <label className="block text-[11px] font-medium uppercase tracking-[0.16em] text-white/60">
            Email
            <input
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-2 h-11 w-full rounded-xl border border-white/12 bg-black/50 px-3.5 text-sm normal-case tracking-normal text-white outline-none transition placeholder:text-white/25 focus:border-white/40"
              placeholder="you@example.com"
            />
          </label>
          <label className="block text-[11px] font-medium uppercase tracking-[0.16em] text-white/60">
            Password
            <input
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-2 h-11 w-full rounded-xl border border-white/12 bg-black/50 px-3.5 text-sm normal-case tracking-normal text-white outline-none transition placeholder:text-white/25 focus:border-white/40"
              placeholder="Your Supabase password"
            />
          </label>
          {error && <p role="alert" className="text-xs text-[#ff6b81]">{error}</p>}
          <button
            disabled={busy}
            className="flex h-11 w-full items-center justify-center rounded-full bg-white px-5 text-xs font-semibold uppercase tracking-[0.14em] text-[#050507] transition hover:bg-white/90 disabled:opacity-60"
          >
            {busy ? "Signing in…" : "Continue"}
          </button>
        </form>

        <a href="/project" className="mt-8 inline-block text-xs text-white/45 transition hover:text-white">
          ← Back to website
        </a>
      </section>
    </main>
  );
}
