"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { Link2, Plus, Upload, X } from "lucide-react";

export default function ProjectMediaEditor({
  project,
  cover,
  images,
  onCoverChange,
  onImagesChange,
  onFocusZone,
}: {
  project: string;
  cover: string;
  images: string[];
  onCoverChange: (url: string) => void;
  onImagesChange: (urls: string[]) => void;
  onFocusZone?: (zone: "cover" | "gallery") => void;
}) {
  const coverInput = useRef<HTMLInputElement>(null);
  const galleryInput = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState<"cover" | "gallery" | null>(null);
  const [error, setError] = useState("");
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [galleryUrlInput, setGalleryUrlInput] = useState("");

  async function upload(files: FileList | null, kind: "cover" | "gallery") {
    if (!files?.length) return;
    setError("");
    setUploading(kind);
    try {
      const selected = Array.from(files);
      const urls: string[] = [];
      for (let offset = 0; offset < selected.length; offset += 20) {
        const body = new FormData();
        body.set("project", project || "untitled-project");
        selected.slice(offset, offset + 20).forEach((file) => body.append("files", file));
        const response = await fetch("/api/admin/cloudinary/upload", { method: "POST", body });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Upload failed.");
        urls.push(...(result.uploaded || []).map((item: { url: string }) => item.url));
      }
      if (kind === "cover") {
        onCoverChange(urls[0] || "");
        if (urls.length > 1) onImagesChange([...images, ...urls.slice(1)]);
      } else {
        onImagesChange([...images, ...urls]);
      }
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed.");
    } finally {
      setUploading(null);
      if (coverInput.current) coverInput.current.value = "";
      if (galleryInput.current) galleryInput.current.value = "";
    }
  }

  function reorder(from: number, to: number) {
    if (from === to) return;
    const next = [...images];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    onImagesChange(next);
  }

  function addGalleryUrl() {
    const trimmed = galleryUrlInput.trim();
    if (!trimmed) return;
    onFocusZone?.("gallery");
    onImagesChange([...images, trimmed]);
    setGalleryUrlInput("");
  }

  return (
    <section className="space-y-6">
      {/* Cover Image: Upload OR Paste URL */}
      <div
        onFocus={() => onFocusZone?.("cover")}
        className="rounded-2xl border border-white/[0.08] bg-[#141418]/70 p-4 transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] md:p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-zinc-100">Cover image</p>
            <p className="mt-1 text-[11px] text-zinc-400">
              Upload from desktop, paste an image URL, or pick a frame from your gallery below.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              onFocusZone?.("cover");
              coverInput.current?.click();
            }}
            disabled={!!uploading}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.04] px-4 py-2 text-xs text-zinc-100 transition-all duration-200 hover:border-white/30 hover:bg-white/[0.08] disabled:opacity-50"
          >
            <Upload size={13} />
            <span>{uploading === "cover" ? "Uploading…" : cover ? "Replace file" : "Upload file"}</span>
          </button>
          <input ref={coverInput} type="file" accept="image/*" className="hidden" onChange={(e) => void upload(e.target.files, "cover")} />
        </div>

        <div className="mt-3 relative">
          <Link2 size={14} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-500" />
          <input
            type="url"
            value={cover}
            onFocus={() => onFocusZone?.("cover")}
            onChange={(e) => onCoverChange(e.target.value)}
            placeholder="Paste cover image URL (https://…)"
            className="h-10 w-full rounded-xl border border-white/10 bg-[#09090b] pl-9 pr-3.5 text-xs text-zinc-100 outline-none transition-colors duration-200 placeholder:text-zinc-600 focus:border-white/35"
          />
        </div>

        {cover ? (
          <div className="relative mt-3 aspect-[16/7] overflow-hidden rounded-xl border border-white/10 bg-[#09090b]">
            <Image src={cover} alt="Project cover" fill unoptimized sizes="(max-width: 768px) 100vw, 900px" className="object-contain" />
            <button
              type="button"
              onClick={() => onCoverChange("")}
              className="absolute right-3 top-3 rounded-full border border-white/15 bg-black/75 px-3.5 py-1.5 text-xs text-zinc-100 backdrop-blur-md transition-colors hover:bg-black"
            >
              Remove cover
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              onFocusZone?.("cover");
              coverInput.current?.click();
            }}
            className="mt-3 flex aspect-[16/5] w-full items-center justify-center rounded-xl border border-dashed border-white/15 bg-[#09090b]/60 text-xs text-zinc-400 transition-colors duration-200 hover:border-white/35 hover:text-zinc-200"
          >
            ＋ Upload cover image or paste a URL above
          </button>
        )}
      </div>

      {/* Gallery Images: Upload OR Paste URL */}
      <div
        onFocus={() => onFocusZone?.("gallery")}
        className="rounded-2xl border border-white/[0.08] bg-[#141418]/70 p-4 transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] md:p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-zinc-100">
              Project gallery <span className="text-zinc-500">({images.length})</span>
            </p>
            <p className="mt-1 text-[11px] text-zinc-400">
              Drag cards to reorder, set any image as the cover, or add via URL.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              onFocusZone?.("gallery");
              galleryInput.current?.click();
            }}
            disabled={!!uploading}
            className="inline-flex items-center gap-1.5 rounded-full bg-zinc-100 px-4 py-2 text-xs font-semibold text-[#09090b] transition-all duration-200 hover:bg-white disabled:opacity-50"
          >
            <Upload size={13} />
            <span>{uploading === "gallery" ? "Uploading…" : "Upload images"}</span>
          </button>
          <input ref={galleryInput} type="file" accept="image/*" multiple className="hidden" onChange={(e) => void upload(e.target.files, "gallery")} />
        </div>

        <div className="mt-3 flex gap-2">
          <div className="relative flex-1">
            <Link2 size={14} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-500" />
            <input
              type="url"
              value={galleryUrlInput}
              onFocus={() => onFocusZone?.("gallery")}
              onChange={(e) => setGalleryUrlInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addGalleryUrl();
                }
              }}
              placeholder="Paste image URL and press Enter or Add…"
              className="h-10 w-full rounded-xl border border-white/10 bg-[#09090b] pl-9 pr-3.5 text-xs text-zinc-100 outline-none transition-colors duration-200 placeholder:text-zinc-600 focus:border-white/35"
            />
          </div>
          <button
            type="button"
            onClick={addGalleryUrl}
            className="inline-flex h-10 items-center gap-1 rounded-xl border border-white/12 bg-white/[0.04] px-3.5 text-xs text-zinc-200 transition-colors hover:border-white/30 hover:bg-white/[0.08]"
          >
            <Plus size={13} />
            <span>Add</span>
          </button>
        </div>

        {images.length ? (
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {images.map((url, index) => (
              <div
                key={url + index}
                draggable
                onDragStart={() => setDragIndex(index)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (dragIndex !== null) reorder(dragIndex, index);
                  setDragIndex(null);
                }}
                onDragEnd={() => setDragIndex(null)}
                className={`group relative overflow-hidden rounded-xl border bg-[#09090b] transition-all duration-200 ease-out ${
                  dragIndex === index ? "border-white/60 opacity-50 scale-[0.98]" : "border-white/10 hover:border-white/25"
                }`}
              >
                <div className="relative aspect-[4/3]">
                  <Image src={url} alt={`Gallery image ${index + 1}`} fill unoptimized sizes="(max-width: 768px) 50vw, 240px" className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]" />
                </div>
                <span className="absolute bottom-2 left-2 rounded-full bg-black/70 px-2.5 py-1 text-[10px] text-zinc-200 backdrop-blur-md">
                  {index + 1} · Drag
                </span>
                <button
                  type="button"
                  onClick={() => onCoverChange(url)}
                  className={`absolute bottom-2 right-2 rounded-full px-2.5 py-1 text-[10px] font-medium shadow-lg backdrop-blur-md transition-all duration-200 ${
                    cover === url
                      ? "bg-zinc-100 text-[#09090b]"
                      : "bg-black/75 text-zinc-100 hover:bg-white hover:text-[#09090b]"
                  }`}
                >
                  {cover === url ? "✓ Cover" : "Set cover"}
                </button>
                <button
                  type="button"
                  aria-label={`Remove image ${index + 1}`}
                  onClick={() => onImagesChange(images.filter((_, i) => i !== index))}
                  className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-black/75 text-zinc-200 backdrop-blur-md transition-colors hover:bg-white hover:text-[#09090b]"
                >
                  <X size={13} />
                </button>
              </div>
            ))}
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              onFocusZone?.("gallery");
              galleryInput.current?.click();
            }}
            className="mt-4 flex min-h-28 w-full items-center justify-center rounded-xl border border-dashed border-white/15 bg-[#09090b]/60 text-xs text-zinc-400 transition-colors duration-200 hover:border-white/35 hover:text-zinc-200"
          >
            ＋ Upload gallery images or paste URLs above
          </button>
        )}
      </div>

      {error && <p role="alert" className="text-xs text-rose-300">{error}</p>}
    </section>
  );
}
