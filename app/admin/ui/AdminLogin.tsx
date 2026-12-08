"use client";

import { FormEvent, useState } from "react";

export default function AdminLogin() {
  const [loginId, setLoginId] = useState("");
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
        body: JSON.stringify({ loginId: loginId.trim(), password }),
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
    <main className="flex min-h-screen items-center justify-center bg-[#f7f7f5] px-5 py-12 text-[#20211f]">
      <section className="w-full max-w-[360px]">
        <a href="/" className="text-xl font-semibold tracking-[-0.07em]">rgb<span className="text-[#d47b5b]">.</span></a>
        <div className="mt-16">
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#92928d]">Admin</p>
          <h1 className="mt-3 text-[32px] font-medium tracking-[-0.055em]">Sign in</h1>
          <p className="mt-2 text-sm text-[#85857f]">Manage your projects and site content.</p>
        </div>
        <form onSubmit={submit} className="mt-9 space-y-5">
          <label className="block text-xs font-medium text-[#555650]">Login ID
            <input type="text" autoComplete="username" required value={loginId} onChange={e => setLoginId(e.target.value)} className="mt-2 h-11 w-full rounded-md border border-[#e2e2dd] bg-white px-3 text-sm outline-none transition focus:border-[#a6a69e]" placeholder="Your login ID" />
          </label>
          <label className="block text-xs font-medium text-[#555650]">Password
            <input type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} className="mt-2 h-11 w-full rounded-md border border-[#e2e2dd] bg-white px-3 text-sm outline-none transition focus:border-[#a6a69e]" placeholder="Your password" />
          </label>
          {error && <p role="alert" className="text-sm text-[#b64d43]">{error}</p>}
          <button disabled={busy} className="flex h-11 w-full items-center justify-center rounded-md bg-[#242521] px-4 text-sm font-medium text-white transition hover:bg-[#3a3b35] disabled:opacity-60">{busy ? "Signing in…" : "Continue"}</button>
        </form>
        <a href="/" className="mt-8 inline-block text-xs text-[#92928d] transition hover:text-[#33342f]">← Back to website</a>
      </section>
    </main>
  );
}
