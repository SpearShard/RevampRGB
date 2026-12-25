"use client";

import React, { useRef, useState } from "react";
import {
  Upload,
  Star,
  GripVertical,
  Trash2,
  ImagePlus,
  AlertCircle,
  Loader2,
} from "lucide-react";
import type { AdminRole, EditableFieldKey } from "./types";
import { ui } from "./tokens";
import ConfirmModal from "./ConfirmModal";

type Props = {
  mode: "cover" | "gallery";
  projectDir: string;
  role: AdminRole;
  cover: string;
  images: string[];
  onChangeCover: (url: string) => void;
  onChangeImages: (urls: string[]) => void;
  onFocusField: (field: EditableFieldKey) => void;
};

function getUrlDisplayName(url: string): string {
  try {
    const parsed = new URL(url);
    const parts = parsed.pathname.split("/").filter(Boolean);
    return parts[parts.length - 1] || parsed.hostname;
  } catch {
    const parts = url.split("/").filter(Boolean);
    return parts[parts.length - 1] || url;
  }
}

export default function ProjectMediaEditor({
  mode,
  projectDir,
  role,
  cover,
  images,
  onChangeCover,
  onChangeImages,
  onFocusField,
}: Props) {
  const canUploadLocal = role === "admin";
  const fileInputRef = useRef<HTMLInputElement>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);

  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{
    done: number;
    total: number;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [draggedIdx, setDraggedIdx] = useState<number | null>(null);
  const [pendingRemoveIndex, setPendingRemoveIndex] = useState<number | null>(null);

  const uploadFiles = async (
    fileList: FileList | File[],
    target: "gallery" | "cover"
  ) => {
    if (!canUploadLocal) {
      setError("Only Admin accounts can upload files directly.");
      return;
    }

    const files = Array.from(fileList).filter((f) => f.type.startsWith("image/"));
    if (!files.length) {
      setError("Please select valid image files.");
      return;
    }

    const maxBytes = 20 * 1024 * 1024;
    const oversized = files.find((f) => f.size > maxBytes);
    if (oversized) {
      setError(`"${oversized.name}" exceeds the 20MB per-file upload limit.`);
      return;
    }

    setError(null);
    setUploading(true);
    setUploadProgress({ done: 0, total: files.length });

    const uploadedUrls: string[] = [];
    try {
      let nextIndex = 0;
      let completed = 0;
      const worker = async () => {
        while (nextIndex < files.length) {
          const index = nextIndex++;
          const file = files[index];
          const signRes = await fetch("/api/admin/cloudinary/sign-upload", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              project: projectDir.trim() || "studio-project",
              filename: file.name,
            }),
          });
          const signData = await signRes.json().catch(() => ({}));
          if (!signRes.ok) {
            throw new Error(signData.error || `Could not prepare upload for ${file.name}.`);
          }

          const cloudinaryForm = new FormData();
          cloudinaryForm.append("file", file);
          cloudinaryForm.append("api_key", signData.apiKey);
          cloudinaryForm.append("timestamp", signData.timestamp);
          cloudinaryForm.append("folder", signData.folder);
          cloudinaryForm.append("public_id", signData.publicId);
          cloudinaryForm.append("overwrite", "false");
          cloudinaryForm.append("signature", signData.signature);

          const uploadRes = await fetch(
            `https://api.cloudinary.com/v1_1/${signData.cloudName}/image/upload`,
            { method: "POST", body: cloudinaryForm }
          );
          const uploadData = await uploadRes.json().catch(() => ({}));
          if (!uploadRes.ok || typeof uploadData.secure_url !== "string") {
            throw new Error(
              uploadData.error?.message || `Cloudinary upload failed for ${file.name}.`
            );
          }
          uploadedUrls[index] = uploadData.secure_url;
          completed++;
          setUploadProgress({ done: completed, total: files.length });
        }
      };

      // Keep a small concurrency cap to avoid flooding the browser/network.
      await Promise.all(Array.from({ length: Math.min(3, files.length) }, () => worker()));

      if (target === "cover" && uploadedUrls[0]) {
        onChangeCover(uploadedUrls[0]);
        onFocusField("cover");
      } else if (uploadedUrls.length > 0) {
        const nextImages = [...images, ...uploadedUrls];
        onChangeImages(nextImages);
        if (!cover) onChangeCover(uploadedUrls[0]);
        onFocusField("images");
      }
    } catch (err) {
      // Clean up any assets that succeeded before another file in the batch failed.
      const completedUrls = uploadedUrls.filter(Boolean);
      await Promise.allSettled(
        completedUrls.map((url) =>
          fetch("/api/admin/cloudinary/delete", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ url }),
          })
        )
      );
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
      setUploadProgress(null);
    }
  };

  const handleRemoveImage = (index: number) => {
    if (!images[index]) return;
    setPendingRemoveIndex(index);
  };

  const confirmRemoveImage = async () => {
    if (pendingRemoveIndex === null) return;
    const index = pendingRemoveIndex;
    setPendingRemoveIndex(null);
    const removed = images[index];
    if (!removed) return;

    const next = images.filter((_, idx) => idx !== index);
    // Update local editor state first so a deleted asset is not retained as the cover.
    onChangeImages(next);
    if (cover === removed) onChangeCover(next[0] || "");
    onFocusField("images");

    if (!removed.includes("res.cloudinary.com")) return;
    try {
      const res = await fetch("/api/admin/cloudinary/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: removed }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Image was removed from the editor, but Cloudinary deletion failed.");
      } else {
        setError(null);
      }
    } catch {
      setError("Image was removed from the editor, but Cloudinary deletion could not be confirmed.");
    }
  };

  const handleDropReorder = (targetIndex: number) => {
    if (draggedIdx === null || draggedIdx === targetIndex) {
      setDraggedIdx(null);
      return;
    }
    const next = [...images];
    const [moved] = next.splice(draggedIdx, 1);
    next.splice(targetIndex, 0, moved);
    onChangeImages(next);
    setDraggedIdx(null);
    onFocusField("images");
  };

  return (
    <div className="space-y-6">
      {error && (
        <div className="flex items-start gap-2.5 rounded-lg bg-red-500/10 px-4 py-3 text-[13px] text-red-300 ring-1 ring-inset ring-red-500/20">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {mode === "cover" ? (
        <div
          onClick={() => onFocusField("cover")}
          className="space-y-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className={ui.sectionTitle}>Cover Image</h3>
              <p className="mt-1 text-[13px] text-[#A1A1AA]">
                Primary thumbnail displayed in the Projects directory hover card.
              </p>
            </div>
            {canUploadLocal && (
              <>
                <input
                  ref={coverInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files?.length) {
                      void uploadFiles(e.target.files, "cover");
                      e.target.value = "";
                    }
                  }}
                />
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => coverInputRef.current?.click()}
                  className={ui.btnTonal}
                >
                  {uploading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Upload className="h-4 w-4" />
                  )}
                  <span>{uploading ? "Uploading…" : "Upload cover"}</span>
                </button>
              </>
            )}
          </div>

          <div className="aspect-[16/10] w-full max-w-md overflow-hidden rounded-[10px] bg-[#121215] ring-1 ring-inset ring-white/[0.07] ring-1 ring-white/[0.08]">
            {cover ? (
              <img
                src={cover}
                alt="Cover preview"
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full flex-col items-center justify-center gap-2 text-[#71717A]">
                <ImagePlus className="h-6 w-6" />
                <span className="text-[13px]">No cover image set</span>
              </div>
            )}
          </div>

        </div>
      ) : (
        <div
          onClick={() => onFocusField("images")}
          className="space-y-6"
        >
          <div>
            <h3 className={ui.sectionTitle}>
              Gallery Images ({images.length})
            </h3>
            <p className="mt-1 text-[13px] text-[#A1A1AA]">
              Drag images to reorder the editorial sequence, or click the star to set a cover image.
            </p>
          </div>

          {canUploadLocal && (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                if (e.dataTransfer.files?.length) {
                  void uploadFiles(e.dataTransfer.files, "gallery");
                }
              }}
              onClick={() => fileInputRef.current?.click()}
              className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed px-6 py-8 text-center transition-colors ${
                dragOver
                  ? "border-white/40 bg-[#18181B]"
                  : "border-white/[0.12] bg-[#121215] hover:border-white/[0.24] hover:bg-[#16161A]"
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => {
                  if (e.target.files?.length) {
                    void uploadFiles(e.target.files, "gallery");
                    e.target.value = "";
                  }
                }}
              />
              {uploading && uploadProgress ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin text-[#FAFAFA]" />
                  <p className="text-[13px] font-medium text-[#FAFAFA]">
                    Uploading {uploadProgress.done} of {uploadProgress.total}…
                  </p>
                </>
              ) : (
                <>
                  <Upload className="h-5 w-5 text-[#A1A1AA]" />
                  <p className="text-[13px] text-[#E4E4E7]">
                    Drop images here or click to upload
                  </p>
                  <p className="text-xs text-[#71717A]">
                    Batch upload up to 20 images at once (max 20 MB each)
                  </p>
                </>
              )}
            </div>
          )}

          {/* Gallery Grid */}
          {images.length === 0 ? (
            <div className="rounded-[10px] bg-[#121215] ring-1 ring-inset ring-white/[0.07] py-10 text-center text-[13px] text-[#71717A]">
              No gallery images added yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {images.map((url, idx) => {
                const isCover = cover === url;
                return (
                  <div
                    key={`${url}-${idx}`}
                    draggable
                    onDragStart={() => setDraggedIdx(idx)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => handleDropReorder(idx)}
                    onDragEnd={() => setDraggedIdx(null)}
                    className={`group overflow-hidden rounded-[10px] bg-[#121215] ring-1 ring-inset ring-white/[0.07] transition-all ${
                      draggedIdx === idx ? "opacity-40" : ""
                    } ${
                      isCover
                        ? "ring-2 ring-white/40"
                        : "ring-1 ring-white/[0.07] hover:ring-white/[0.16]"
                    }`}
                  >
                    <div className="relative aspect-[16/10] bg-[#09090B]">
                      <img
                        src={url}
                        alt={`Gallery item ${idx + 1}`}
                        className="h-full w-full object-cover"
                      />
                      <div className="absolute left-2.5 top-2.5 flex items-center gap-1.5">
                        <span className="inline-flex items-center gap-1 rounded-md bg-black/75 px-2 py-0.5 text-[11px] font-medium text-[#E4E4E7]">
                          <GripVertical className="h-3 w-3 text-[#A1A1AA]" />
                          {idx + 1}
                        </span>
                        {isCover && (
                          <span className="rounded-md bg-[#FAFAFA] px-2 py-0.5 text-[11px] font-medium text-[#09090B]">
                            Cover
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 px-3 py-2.5">
                      <span className="truncate text-xs text-[#A1A1AA]">
                        {getUrlDisplayName(url)}
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            onChangeCover(url);
                            onFocusField("cover");
                          }}
                          title="Use as cover image"
                          aria-label="Use as cover image"
                          className={`rounded-md p-1.5 transition-colors ${
                            isCover
                              ? "text-amber-300"
                              : "text-[#71717A] hover:bg-white/[0.06] hover:text-[#FAFAFA]"
                          }`}
                        >
                          <Star
                            className="h-3.5 w-3.5"
                            fill={isCover ? "currentColor" : "none"}
                          />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveImage(idx)}
                          title="Remove from gallery"
                          aria-label="Remove from gallery"
                          className="rounded-md p-1.5 text-[#71717A] transition-colors hover:bg-red-500/15 hover:text-red-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
      <ConfirmModal
        open={pendingRemoveIndex !== null}
        title="Remove image?"
        description="Remove this image from the gallery and permanently delete its Cloudinary asset? This cannot be undone."
        confirmLabel="Remove image"
        cancelLabel="Keep image"
        destructive
        onConfirm={() => void confirmRemoveImage()}
        onCancel={() => setPendingRemoveIndex(null)}
      />
    </div>
  );
}