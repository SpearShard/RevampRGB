"use client";

import { useEffect, useState } from "react";

type Status = { connected: boolean; folderConfigured: boolean };
type Verification = { ok?: boolean; folder?: { name: string }; error?: string };

export default function DriveConnectionCard() {
  const [status, setStatus] = useState<Status | null>(null);
  const [verification, setVerification] = useState<Verification | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function refresh() {
    setError("");
    const response = await fetch("/api/admin/drive/status", { cache: "no-store" });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Could not read Drive status.");
    setStatus(data);
    if (data.connected && data.folderConfigured) await verify();
  }

  async function verify() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/admin/drive/verify", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Drive verification failed.");
      setVerification(data);
    } catch (err) {
      setVerification(null);
      setError(err instanceof Error ? err.message : "Drive verification failed.");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => { void refresh().catch(err => setError(err.message || "Could not load Drive status.")); }, []);

  return (
    <section className="rounded-2xl border border-white/10 bg-white/[0.025] p-6 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[10px] uppercase tracking-[0.18em] text-white/35">Storage provider</p>
          <h2 className="mt-2 text-xl font-medium">Google Drive connection</h2>
        </div>
        <span className={`rounded-full border px-3 py-1.5 text-[9px] uppercase tracking-[0.14em] ${verification?.ok ? "border-[#a7b99a]/30 text-[#b8c9ac]" : status?.connected ? "border-[#d7b17d]/30 text-[#d7b17d]" : "border-white/15 text-white/45"}`}>
          {verification?.ok ? "Verified" : status?.connected ? "Connected · unverified" : "Not connected"}
        </span>
      </div>
      <div className="mt-6 space-y-3 text-xs text-white/55">
        <p className="flex justify-between gap-4"><span>Google account</span><span>{status?.connected ? "OAuth connected" : "Not connected"}</span></p>
        <p className="flex justify-between gap-4"><span>Destination folder</span><span>{status?.folderConfigured ? "Configured" : "Missing Vercel variable"}</span></p>
        {verification?.folder?.name && <p className="flex justify-between gap-4"><span>Verified folder</span><span className="text-white/85">{verification.folder.name}</span></p>}
      </div>
      {error && <p role="alert" className="mt-5 rounded-lg border border-[#df8b78]/20 bg-[#df8b78]/[0.06] p-3 text-xs text-[#e7a18f]">{error}</p>}
      <div className="mt-7 flex flex-wrap gap-2">
        <a href="/api/admin/drive/connect" className="inline-flex h-10 items-center rounded-full bg-[#eeece5] px-5 text-[10px] font-semibold uppercase tracking-[0.13em] text-[#151515] hover:bg-white">
          {status?.connected ? "Reconnect Google Drive" : "Connect Google Drive"}
        </a>
        <button type="button" onClick={() => void refresh().catch(err => setError(err.message || "Refresh failed."))} disabled={busy} className="h-10 rounded-full border border-white/15 px-5 text-[10px] uppercase tracking-[0.13em] text-white/65 hover:border-white/35 hover:text-white disabled:opacity-40">
          {busy ? "Checking…" : "Verify connection"}
        </button>
      </div>
      <p className="mt-5 text-[10px] leading-5 text-white/30">The refresh token is encrypted before it is stored in a secure, HTTP-only browser cookie. This step verifies folder access; media upload and CMS publishing workflows are separate follow-up work.</p>
    </section>
  );
}
