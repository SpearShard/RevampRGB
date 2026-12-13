"use client";

import Image from "next/image";
import Link from "next/link";
import { FormEvent, useState } from "react";
import { ui } from "./tokens";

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
    <main className="flex min-h-screen items-center justify-center bg-[#0B0C0E] px-6 py-12 text-[#F2F4F7]">
      <section className="w-full max-w-[400px] rounded-2xl bg-[#121418] p-8 ring-1 ring-white/[0.08] sm:p-10">
        <Link href="/project" className="inline-flex items-center gap-3">
          <Image
            src="/logo.svg"
            alt="RGB Design Studio"
            width={88}
            height={24}
            priority
            className="h-5 w-auto object-contain object-left"
          />
          <span className="border-l border-white/[0.12] pl-3 text-[11px] font-medium uppercase tracking-[0.12em] text-[#9CA3AF]">
            Studio CMS
          </span>
        </Link>

        <div className="mt-9">
          <h1 className={ui.pageTitle}>Sign in</h1>
          <p className="mt-1.5 text-[13px] leading-5 text-[#9CA3AF]">
            Continue with your studio Supabase account.
          </p>
        </div>

        <form onSubmit={submit} className="mt-7 space-y-5">
          <div className="space-y-1.5">
            <label htmlFor="cms-email" className={ui.label}>
              Email
            </label>
            <input
              id="cms-email"
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={ui.input}
              placeholder="you@example.com"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="cms-password" className={ui.label}>
              Password
            </label>
            <input
              id="cms-password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={ui.input}
              placeholder="Enter password"
            />
          </div>

          {error && (
            <p role="alert" className="text-[13px] text-red-300">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className={`${ui.btnPrimary} w-full py-2.5`}
          >
            {busy ? "Signing in…" : "Continue"}
          </button>
        </form>

        <div className="mt-8 border-t border-white/[0.07] pt-5">
          <Link
            href="/project"
            className="text-[13px] text-[#9CA3AF] transition-colors hover:text-[#F2F4F7]"
          >
            ← Back to website
          </Link>
        </div>
      </section>
    </main>
  );
}
