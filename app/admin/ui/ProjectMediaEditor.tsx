"use client";

import React, { useRef, useState } from "react";
import {
  Upload,
  Link2,
  Star,
  GripVertical,
  Trash2,
  ImagePlus,
  AlertCircle,
  Loader2,
} from "lucide-react";
import type { AdminRole, EditableFieldKey } from "./types";

type Props = {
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

  const [urlInput, setUrlInput] = useState("");
  const [coverUrlInput, setCoverUrlInput] = useState("");
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{
    done: number;
    total: number;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [draggedIdx, setDraggedIdx] = useState<number | null>(null);

  const uploadFiles = async (
    fileList: FileList | File[],
    target: "gallery" | "cover"
  ) => {
    if (!canUploadLocal) {
      setError("Only Admin accounts can upload files directly. Paste an image URL instead.");
      return;
    }

    const files = Array.from(fileList).filter((f) =>
      f.type.startsWith("image/")
    );
    if (files.length === 0) {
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

    try {
      const uploadedUrls: string[] = [];
      const batchSize = 20;

      for (let i = 0; i < files.length; i += batchSize) {
        const batch = files.slice(i, i + batchSize);
        const formData = new FormData();
        formData.append("project", projectDir.trim() || "studio-project");
        for (const f of batch) {
          formData.append("files", f);
        }

        const res = await fetch("/api/admin/cloudinary/upload", {
          method: "POST",
          body: formData,
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Upload failed");
        }
        const batchUrls = (data.uploaded || []).map(
          (u: { url: string }) => u.url
        );
        uploadedUrls.push(...batchUrls);
        setUploadProgress({
          done: Math.min(files.length, i + batch.length),
          total: files.length,
        });
      }

      if (target === "cover" && uploadedUrls[0]) {
        onChangeCover(uploadedUrls[0]);
        onFocusField("cover");
      } else if (uploadedUrls.length > 0) {
        const nextImages = [...images, ...uploadedUrls];
        onChangeImages(nextImages);
        if (!cover) {
          onChangeCover(uploadedUrls[0]);
        }
        onFocusField("images");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
      setUploadProgress(null);
    }
  };

  const handleAddGalleryUrl = () => {
    const trimmed = urlInput.trim();
    if (!trimmed) return;
    setError(null);
    onChangeImages([...images, trimmed]);
    if (!cover) {
      onChangeCover(trimmed);
    }
    setUrlInput("");
    onFocusField("images");
  };

  const handleSetCoverUrl = () => {
    const trimmed = coverUrlInput.trim();
    if (!trimmed) return;
    setError(null);
    onChangeCover(trimmed);
    setCoverUrlInput("");
    onFocusField("cover");
  };

  const handleRemoveImage = (index: number) => {
    const removed = images[index];
    const next = images.filter((_, idx) => idx !== index);
    onChangeImages(next);
    if (cover === removed && next.length > 0) {
      onChangeCover(next[0]);
    }
    onFocusField("images");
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
        <div className="flex items-start gap-2.5 rounded-lg border border-red-500/25 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-300">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* E. Cover Image Block */}
      <div
        onClick={() => onFocusField("cover")}
        className="rounded-xl border border-white/[0.08] bg-[#101014] p-4 space-y-4"
      >
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-white">Cover Image</p>
            <p className="text-xs text-zinc-500">
              Primary thumbnail shown in the Projects directory hover card.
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
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.12] bg-[#16161b] px-3 py-1.5 text-xs text-zinc-200 transition-colors hover:border-white/[0.24] hover:text-white disabled:opacity-50"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Upload Cover</span>
              </button>
            </>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-[180px_1fr] items-start">
          <div className="aspect-[16/10] w-full overflow-hidden rounded-lg border border-white/[0.08] bg-zinc-950">
            {cover ? (
              <img
                src={cover}
                alt="Cover preview"
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full flex-col items-center justify-center gap-1 text-zinc-600">
                <ImagePlus className="h-5 w-5" />
                <span className="text-[11px]">No cover set</span>
              </div>
            )}
          </div>

          <div className="space-y-2.5">
            <label className="block text-[11px] uppercase tracking-[0.14em] text-zinc-500">
              Cover Image URL
            </label>
            <input
              type="url"
              value={cover}
              onFocus={() => onFocusField("cover")}
              onChange={(e) => onChangeCover(e.target.value)}
              placeholder="https://res.cloudinary.com/..."
              className="w-full rounded-lg border border-white/[0.08] bg-[#0a0a0d] px-3 py-2 text-xs text-zinc-100 placeholder-zinc-600 focus:border-white/[0.25] focus:outline-none"
            />
            <div className="flex gap-2">
              <input
                type="url"
                value={coverUrlInput}
                onFocus={() => onFocusField("cover")}
                onChange={(e) => setCoverUrlInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleSetCoverUrl();
                  }
                }}
                placeholder="Or paste new cover URL and apply..."
                className="flex-1 rounded-lg border border-white/[0.08] bg-[#0a0a0d] px-3 py-1.5 text-xs text-zinc-200 placeholder-zinc-600 focus:border-white/[0.25] focus:outline-none"
              />
              <button
                type="button"
                onClick={handleSetCoverUrl}
                className="rounded-lg border border-white/[0.1] bg-[#16161b] px-3 py-1.5 text-xs text-zinc-200 hover:border-white/[0.22]"
              >
                Apply
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* F. Gallery Images Block */}
      <div
        onClick={() => onFocusField("images")}
        className="rounded-xl border border-white/[0.08] bg-[#101014] p-4 space-y-4"
      >
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-white">
              Gallery Images ({images.length})
            </p>
            <p className="text-xs text-zinc-500">
              Drag cards to reorder sequence. Click the star to set any image as
              the Cover.
            </p>
          </div>
        </div>

        {/* Drag & Drop Upload Zone */}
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
            className={`cursor-pointer rounded-xl border border-dashed p-6 text-center transition-all duration-200 ${
              dragOver
                ? "border-white/40 bg-white/[0.06]"
                : "border-white/[0.12] bg-[#0a0a0d] hover:border-white/[0.24]"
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
            {uploading ? (
              <div className="flex flex-col items-center gap-2">
                <Loader2 className="h-5 w-5 animate-spin text-zinc-300" />
                <p className="text-xs text-zinc-200">
                  Uploading{" "}
                  {uploadProgress
                    ? `${uploadProgress.done} of ${uploadProgress.total}`
                    : "images"}
                  ...
                </p>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-1.5">
                <Upload className="h-5 w-5 text-zinc-400" />
                <p className="text-xs font-medium text-zinc-200">
                  Drop gallery images here, or click to browse
                </p>
                <p className="text-[11px] text-zinc-500">
                  Batch upload up to 20 images per request (max 20MB each)
                </p>
              </div>
            )}
          </div>
        )}

        {/* Paste Image URL */}
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Link2 className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
            <input
              type="url"
              value={urlInput}
              onFocus={() => onFocusField("images")}
              onChange={(e) => setUrlInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleAddGalleryUrl();
                }
              }}
              placeholder="Paste image URL to append to gallery..."
              className="w-full rounded-lg border border-white/[0.08] bg-[#0a0a0d] pl-9 pr-3 py-2 text-xs text-zinc-100 placeholder-zinc-600 focus:border-white/[0.25] focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={handleAddGalleryUrl}
            className="rounded-lg bg-white px-4 py-2 text-xs font-medium text-black transition-colors hover:bg-zinc-200"
          >
            Add URL
          </button>
        </div>

        {/* Gallery Grid / Empty State */}
        {images.length === 0 ? (
          <div className="rounded-lg border border-white/[0.06] bg-[#0a0a0d] p-8 text-center">
            <p className="text-xs text-zinc-400">
              No gallery images added yet.
            </p>
            <p className="mt-1 text-[11px] text-zinc-500">
              Upload files above or paste image URLs to build the project
              gallery.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {images.map((imgUrl, idx) => {
              const isCover = cover === imgUrl;
              return (
                <div
                  key={`${imgUrl}-${idx}`}
                  draggable
                  onDragStart={() => setDraggedIdx(idx)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => handleDropReorder(idx)}
                  className={`group flex items-center gap-3 rounded-lg border p-2.5 transition-all duration-150 ${
                    draggedIdx === idx
                      ? "border-white/40 bg-white/[0.06] opacity-70"
                      : "border-white/[0.08] bg-[#0a0a0d] hover:border-white/[0.18]"
                  }`}
                >
                  <div className="cursor-grab text-zinc-600 hover:text-zinc-300 active:cursor-grabbing">
                    <GripVertical className="h-4 w-4" />
                  </div>

                  <div className="h-14 w-20 shrink-0 overflow-hidden rounded border border-white/[0.08] bg-zinc-950">
                    <img
                      src={imgUrl}
                      alt={`Gallery ${idx + 1}`}
                      className="h-full w-full object-cover"
                    />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] font-mono text-zinc-500">
                        #{idx + 1}
                      </span>
                      {isCover && (
                        <span className="rounded bg-white/[0.12] px-1.5 py-0.5 text-[10px] font-medium text-white">
                          Cover
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 truncate text-xs text-zinc-300">
                      {getUrlDisplayName(imgUrl)}
                    </p>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      title={isCover ? "Current cover" : "Set as cover"}
                      onClick={() => {
                        onChangeCover(imgUrl);
                        onFocusField("cover");
                      }}
                      className={`rounded-md p-1.5 transition-colors ${
                        isCover
                          ? "text-amber-300 bg-amber-500/10"
                          : "text-zinc-500 hover:bg-white/[0.06] hover:text-zinc-200"
                      }`}
                    >
                      <Star className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      title="Remove image"
                      onClick={() => handleRemoveImage(idx)}
                      className="rounded-md p-1.5 text-zinc-500 transition-colors hover:bg-red-500/10 hover:text-red-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
