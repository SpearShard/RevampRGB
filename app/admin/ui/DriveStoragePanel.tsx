"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Upload, RefreshCw, ExternalLink } from "lucide-react";
import { ui } from "./tokens";

type DriveStatus = {
  connected: boolean;
  folderConfigured: boolean;
  account?: string;
  error?: string;
};

type UploadedFile = {
  id: string;
  name: string;
  mimeType: string;
  size: string;
  webViewLink?: string;
};

export default function DriveStoragePanel() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<DriveStatus | null>(null);
  const [checking, setChecking] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [uploaded, setUploaded] = useState<UploadedFile | null>(null);

  const refreshStatus = useCallback(async () => {
    setChecking(true);
    try {
      const response = await fetch("/api/admin/drive/verify", { cache: "no-store" });
      const data = await response.json();
      if (response.status === 401) {
        throw new Error("Your admin session expired. Sign in again.");
      }
      setStatus(data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not check Drive connection."
      );
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    void refreshStatus();
    const params = new URLSearchParams(window.location.search);
    if (params.get("drive") === "error") {
      setError("Google Drive connection did not complete. Please try again.");
    }
  }, [refreshStatus]);

  async function uploadFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setError("");
    setUploaded(null);
    setUploading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const response = await fetch("/api/admin/drive/upload", {
        method: "POST",
        body: form,
      });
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
    <div className="mx-auto max-w-3xl space-y-8">
      <div>
        <h1 className={ui.pageTitle}>Storage</h1>
        <p className="mt-1 text-sm text-[#A1A1AA]">
          Archive original project files in your private Google Drive folder.
        </p>
      </div>

      <section className="rounded-[10px] bg-[#121215] ring-1 ring-inset ring-white/[0.07] p-6 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className={ui.sectionTitle}>Google Drive Originals</h2>
            <p className="mt-1 text-[13px] text-[#A1A1AA]">
              {status?.connected && status.account
                ? `Connected to ${status.account}`
                : "Connect your Google account to archive original assets."}
            </p>
          </div>

          <span className="inline-flex items-center gap-2 text-xs text-[#A1A1AA]">
            <span
              className={`h-2 w-2 rounded-full ${
                checking
                  ? "bg-amber-400"
                  : status?.connected
                    ? "bg-emerald-400"
                    : "bg-[#71717A]"
              }`}
            />
            {checking ? "Checking…" : status?.connected ? "Connected" : "Not connected"}
          </span>
        </div>

        {!status?.folderConfigured && !checking && (
          <p className="text-[13px] text-red-300">
            The Drive destination folder is not configured in this deployment.
          </p>
        )}

        <div className="flex flex-wrap gap-2.5">
          {!status?.connected ? (
            <a href="/api/admin/drive/connect" className={ui.btnPrimary}>
              Connect Google Drive
            </a>
          ) : (
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={uploading || !status.folderConfigured}
              className={ui.btnPrimary}
            >
              <Upload className="h-4 w-4" />
              <span>{uploading ? "Uploading…" : "Upload original"}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => void refreshStatus()}
            disabled={checking}
            className={ui.btnTonal}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${checking ? "animate-spin" : ""}`} />
            <span>Refresh status</span>
          </button>
          <input ref={inputRef} type="file" className="hidden" onChange={uploadFile} />
        </div>

        {uploaded && (
          <div className="rounded-lg bg-[#0E0E11] p-4 space-y-1.5">
            <p className="text-[13px] font-medium text-[#FAFAFA]">Upload complete</p>
            <p className="break-all text-[13px] text-[#D4D4D8]">{uploaded.name}</p>
            <p className="text-xs text-[#71717A]">
              {(Number(uploaded.size) / (1024 * 1024)).toFixed(2)} MB · Stored in Google Drive
            </p>
            {uploaded.webViewLink && (
              <a
                href={uploaded.webViewLink}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 pt-1 text-[13px] text-[#FAFAFA] underline underline-offset-4 hover:text-white"
              >
                <span>Open in Drive</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
        )}

        {error && (
          <p role="alert" className="text-[13px] text-red-300">
            {error}
          </p>
        )}

        <p className="border-t border-white/[0.07] pt-4 text-xs text-[#71717A]">
          Maximum file size: 4 MB. Files uploaded here are archived privately in Google Drive and are not published to the portfolio.
        </p>
      </section>
    </div>
  );
}
