"use client";

import Image from "next/image";
import Link from "next/link";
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
    <main className="flex min-h-screen items-center justify-center bg-transparent px-6 py-12 text-[#f4f4f5]">
      <section className="w-full max-w-[420px] rounded-3xl border border-white/[0.09] bg-[#111114]/90 p-8 shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_32px_90px_rgba(0,0,0,0.6)] backdrop-blur-2xl transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] sm:p-10">
        <Link href="/project" className="inline-flex items-center gap-3">
          <Image src="/logo.svg" alt="RGB Design Studio" width={88} height={24} priority className="h-6 w-auto object-contain object-left" />
          <span className="border-l border-white/15 pl-3 text-[10px] font-medium uppercase tracking-[0.22em] text-zinc-400">
            CMS
          </span>
        </Link>

        <div className="mt-10">
          <p className="text-[10px] font-medium uppercase tracking-[0.26em] text-zinc-500">Studio workspace</p>
          <h1 className="mt-2.5 font-[family-name:var(--font-chillax)] text-3xl font-semibold tracking-[-0.03em] text-zinc-100">
            Sign in
          </h1>
          <p className="mt-2 text-xs leading-5 text-zinc-400">Sign in with your CMS Supabase account.</p>
        </div>

        <form onSubmit={submit} className="mt-8 space-y-5">
          <label className="block text-[11px] font-medium uppercase tracking-[0.16em] text-zinc-400">
            Email
            <input
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-2 h-11 w-full rounded-xl border border-white/10 bg-[#09090b] px-3.5 text-sm normal-case tracking-normal text-zinc-100 outline-none transition-colors duration-200 placeholder:text-zinc-600 focus:border-white/35"
              placeholder="you@example.com"
            />
          </label>
          <label className="block text-[11px] font-medium uppercase tracking-[0.16em] text-zinc-400">
            Password
            <input
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-2 h-11 w-full rounded-xl border border-white/10 bg-[#09090b] px-3.5 text-sm normal-case tracking-normal text-zinc-100 outline-none transition-colors duration-200 placeholder:text-zinc-600 focus:border-white/35"
              placeholder="Your Supabase password"
            />
          </label>
          {error && <p role="alert" className="text-xs text-rose-300">{error}</p>}
          <button
            disabled={busy}
            className="flex h-11 w-full items-center justify-center rounded-full bg-zinc-100 px-5 text-xs font-semibold uppercase tracking-[0.14em] text-[#09090b] transition-all duration-200 ease-out hover:bg-white disabled:opacity-60"
          >
            {busy ? "Signing in…" : "Continue"}
          </button>
        </form>

        <Link href="/project" className="mt-8 inline-block text-xs text-zinc-500 transition-colors duration-200 hover:text-zinc-200">
          ← Back to website
        </Link>
      </section>
    </main>
  );
}
