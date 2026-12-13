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
    <main className="flex min-h-screen items-center justify-center bg-[#10110f] px-5 py-12 text-[#eeeee9]">
      <section className="w-full max-w-[360px]">
        <a href="/project" className="text-xl font-semibold tracking-[-0.07em]">rgb<span className="text-[#ff777d]">.</span></a>
        <div className="mt-16">
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#777a72]">Admin workspace</p>
          <h1 className="mt-3 text-[32px] font-medium tracking-[-0.055em]">Sign in</h1>
          <p className="mt-2 text-sm text-[#92958d]">Sign in with your CMS Supabase account.</p>
        </div>
        <form onSubmit={submit} className="mt-9 space-y-5">
          <label className="block text-xs font-medium text-[#b8bab2]">Email
            <input type="email" autoComplete="username" required value={email} onChange={e => setEmail(e.target.value)} className="mt-2 h-11 w-full rounded-md border border-[#30332e] bg-[#171916] px-3 text-sm text-[#eeeee9] outline-none transition placeholder:text-[#666960] focus:border-[#8e705f]" placeholder="you@example.com" />
          </label>
          <label className="block text-xs font-medium text-[#b8bab2]">Password
            <input type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} className="mt-2 h-11 w-full rounded-md border border-[#30332e] bg-[#171916] px-3 text-sm text-[#eeeee9] outline-none transition placeholder:text-[#666960] focus:border-[#8e705f]" placeholder="Your Supabase password" />
          </label>
          {error && <p role="alert" className="text-sm text-[#df8a80]">{error}</p>}
          <button disabled={busy} className="flex h-11 w-full items-center justify-center rounded-md bg-[#e8e7df] px-4 text-sm font-medium text-[#20211d] transition hover:bg-white disabled:opacity-60">{busy ? "Signing in…" : "Continue"}</button>
        </form>
        <a href="/project" className="mt-8 inline-block text-xs text-[#777a72] transition hover:text-[#d8d9d1]">← Back to website</a>
      </section>
    </main>
  );
}
