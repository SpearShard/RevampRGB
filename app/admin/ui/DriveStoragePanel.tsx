"use client";

import { useEffect, useRef, useState } from "react";

type DriveStatus = { connected: boolean; folderConfigured: boolean; account?: string; error?: string };
type UploadedFile = { id: string; name: string; mimeType: string; size: string; webViewLink?: string };

export default function DriveStoragePanel() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<DriveStatus | null>(null);
  const [checking, setChecking] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [uploaded, setUploaded] = useState<UploadedFile | null>(null);

  async function refreshStatus() {
    setChecking(true);
    try {
      const response = await fetch("/api/admin/drive/verify", { cache: "no-store" });
      const data = await response.json();
      if (response.status === 401) throw new Error("Your admin session expired. Sign in again.");
      setStatus(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not check Drive connection.");
    } finally {
      setChecking(false);
    }
  }

  useEffect(() => {
    refreshStatus();
    const params = new URLSearchParams(window.location.search);
    if (params.get("drive") === "connected") refreshStatus();
    if (params.get("drive") === "error") setError("Google Drive connection did not complete. Please try again.");
  }, []);

  async function uploadFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setError("");
    setUploaded(null);
    setUploading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const response = await fetch("/api/admin/drive/upload", { method: "POST", body: form });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Upload failed.");
      setUploaded(data.file);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <section className="mt-8 rounded-2xl border border-white/10 bg-[#08090d]/70 p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] backdrop-blur-2xl md:p-7">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[10px] font-medium uppercase tracking-[0.28em] text-white/45">Media storage</p>
          <h2 className="mt-2 font-[family-name:var(--font-chillax)] text-xl font-semibold tracking-[-0.02em] text-white">
            Google Drive originals
          </h2>
          <p className="mt-1.5 max-w-xl text-xs leading-5 text-white/55">
            Store original project assets in your private Drive folder. Public website delivery remains on ImageKit.
          </p>
        </div>
        <span
          className={`rounded-full border px-3.5 py-1.5 text-[10px] uppercase tracking-[0.14em] ${
            status?.connected
              ? "border-emerald-400/25 bg-emerald-400/10 text-emerald-300"
              : "border-amber-300/25 bg-amber-300/10 text-amber-200"
          }`}
        >
          {checking ? "Checking…" : status?.connected ? "Connected" : "Not connected"}
        </span>
      </div>

      {status?.connected && status.account && (
        <p className="mt-4 text-xs text-white/65">Connected account: {status.account}</p>
      )}
      {!status?.folderConfigured && !checking && (
        <p className="mt-4 text-xs text-rose-300">The Drive destination folder is not configured in this deployment.</p>
      )}

      <div className="mt-5 flex flex-wrap gap-3">
        {!status?.connected ? (
          <a
            href="/api/admin/drive/connect"
            className="inline-flex h-10 items-center rounded-full bg-white px-5 text-xs font-medium text-[#050507] transition hover:bg-white/90"
          >
            Connect Google Drive
          </a>
        ) : (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={uploading || !status.folderConfigured}
            className="inline-flex h-10 items-center rounded-full bg-white px-5 text-xs font-medium text-[#050507] transition hover:bg-white/90 disabled:opacity-50"
          >
            {uploading ? "Uploading…" : "Upload original"}
          </button>
        )}
        <button
          type="button"
          onClick={refreshStatus}
          disabled={checking}
          className="inline-flex h-10 items-center rounded-full border border-white/15 bg-white/[0.04] px-5 text-xs text-white/75 transition hover:border-white/35 hover:bg-white/[0.08] hover:text-white disabled:opacity-50"
        >
          Refresh status
        </button>
        <input ref={inputRef} type="file" className="hidden" onChange={uploadFile} />
      </div>

      {uploaded && (
        <div className="mt-5 rounded-xl border border-emerald-300/20 bg-emerald-400/10 p-4">
          <p className="text-xs font-medium text-emerald-300">Upload complete</p>
          <p className="mt-1 break-all text-xs text-white/90">{uploaded.name}</p>
          <p className="mt-1 text-[10px] text-white/50">
            {(Number(uploaded.size) / (1024 * 1024)).toFixed(2)} MB · Stored in Google Drive
          </p>
          {uploaded.webViewLink && (
            <a
              href={uploaded.webViewLink}
              target="_blank"
              rel="noreferrer"
              className="mt-3 inline-block text-xs text-white/85 underline underline-offset-4 hover:text-white"
            >
              Open in Drive ↗
            </a>
          )}
        </div>
      )}
      {error && <p role="alert" className="mt-4 text-xs text-[#ff6b81]">{error}</p>}
      <p className="mt-5 border-t border-white/10 pt-4 text-[10px] leading-5 text-white/40">
        Maximum file size: 4 MB. This stores the original privately; it does not yet attach the asset to a project or publish it through ImageKit.
      </p>
    </section>
  );
}
