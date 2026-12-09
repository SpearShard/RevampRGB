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
    <section className="mt-10 rounded-lg border border-[#30332e] bg-[#171916] p-5 md:p-7">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-[#85887f]">Media storage</p>
          <h2 className="mt-2 text-xl font-medium tracking-[-0.04em]">Google Drive originals</h2>
          <p className="mt-1 max-w-xl text-xs leading-5 text-[#92958d]">Store original project assets in your private Drive folder. Public website delivery remains on ImageKit.</p>
        </div>
        <span className={`rounded-full px-3 py-1.5 text-[10px] ${status?.connected ? "bg-[#263027] text-[#a8c0a0]" : "bg-[#302820] text-[#c5a17b]"}`}>
          {checking ? "Checking…" : status?.connected ? "Connected" : "Not connected"}
        </span>
      </div>

      {status?.connected && status.account && <p className="mt-4 text-xs text-[#b8bab2]">Connected account: {status.account}</p>}
      {!status?.folderConfigured && !checking && <p className="mt-4 text-xs text-[#df8a80]">The Drive destination folder is not configured in this deployment.</p>}

      <div className="mt-5 flex flex-wrap gap-3">
        {!status?.connected ? (
          <a href="/api/admin/drive/connect" className="inline-flex h-10 items-center rounded-md bg-[#e8e7df] px-4 text-xs font-medium text-[#20211d] transition hover:bg-white">Connect Google Drive</a>
        ) : (
          <button onClick={() => inputRef.current?.click()} disabled={uploading || !status.folderConfigured} className="inline-flex h-10 items-center rounded-md bg-[#e8e7df] px-4 text-xs font-medium text-[#20211d] transition hover:bg-white disabled:opacity-50">
            {uploading ? "Uploading…" : "Upload original"}
          </button>
        )}
        <button onClick={refreshStatus} disabled={checking} className="inline-flex h-10 items-center rounded-md border border-[#3a3d36] px-4 text-xs text-[#b8bab2] transition hover:border-[#666960] disabled:opacity-50">Refresh status</button>
        <input ref={inputRef} type="file" className="hidden" onChange={uploadFile} />
      </div>

      {uploaded && (
        <div className="mt-5 rounded-md border border-[#344235] bg-[#1b241c] p-4">
          <p className="text-xs font-medium text-[#b8d0ae]">Upload complete</p>
          <p className="mt-1 break-all text-xs text-[#e5e6df]">{uploaded.name}</p>
          <p className="mt-1 text-[10px] text-[#929d8d]">{(Number(uploaded.size) / (1024 * 1024)).toFixed(2)} MB · Stored in Google Drive</p>
          {uploaded.webViewLink && <a href={uploaded.webViewLink} target="_blank" rel="noreferrer" className="mt-3 inline-block text-xs text-[#c5a17b] underline underline-offset-4">Open in Drive ↗</a>}
        </div>
      )}
      {error && <p role="alert" className="mt-4 text-xs text-[#df8a80]">{error}</p>}
      <p className="mt-5 border-t border-[#30332e] pt-4 text-[10px] leading-5 text-[#696d64]">Maximum file size: 25 MB. This stores the original privately; it does not yet attach the asset to a project or publish it through ImageKit.</p>
    </section>
  );
}
