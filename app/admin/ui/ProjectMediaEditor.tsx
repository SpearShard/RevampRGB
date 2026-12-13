"use client";

import Image from "next/image";
import { useRef, useState } from "react";

export default function ProjectMediaEditor({ project, cover, images, onCoverChange, onImagesChange }: {
  project: string; cover: string; images: string[];
  onCoverChange: (url: string) => void; onImagesChange: (urls: string[]) => void;
}) {
  const coverInput = useRef<HTMLInputElement>(null);
  const galleryInput = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState<"cover" | "gallery" | null>(null);
  const [error, setError] = useState("");
  const [dragIndex, setDragIndex] = useState<number | null>(null);

  async function upload(files: FileList | null, kind: "cover" | "gallery") {
    if (!files?.length) return;
    setError("");
    setUploading(kind);
    try {
      const selected = Array.from(files);
      const urls: string[] = [];
      // Upload in batches of 20 so larger selections work in one operation.
      for (let offset = 0; offset < selected.length; offset += 20) {
        const body = new FormData();
        body.set("project", project || "untitled-project");
        selected.slice(offset, offset + 20).forEach(file => body.append("files", file));
        const response = await fetch("/api/admin/cloudinary/upload", { method: "POST", body });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Upload failed.");
        urls.push(...(result.uploaded || []).map((item: {url:string}) => item.url));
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

  return <section className="md:col-span-2 space-y-5">
    <div>
      <div className="flex items-center justify-between gap-3">
        <div><p className="text-xs font-medium text-white/85">Cover image</p><p className="mt-1 text-[10px] text-white/50">Choose from the gallery below or upload a new image.</p></div>
        <button type="button" onClick={() => coverInput.current?.click()} disabled={!!uploading} className="rounded-full border border-white/20 bg-white/[0.04] px-4 py-2 text-xs text-white transition hover:border-white/40 hover:bg-white/[0.08] disabled:opacity-50">{uploading === "cover" ? "Uploading…" : cover ? "Replace cover" : "Add cover image"}</button>
        <input ref={coverInput} type="file" accept="image/*" className="hidden" onChange={e => void upload(e.target.files, "cover")} />
      </div>
      {cover ? <div className="relative mt-3 aspect-[16/7] overflow-hidden rounded-xl border border-white/12 bg-black/60">
        <Image src={cover} alt="Project cover" fill unoptimized sizes="(max-width: 768px) 100vw, 900px" className="object-contain" />
        <button type="button" onClick={() => onCoverChange("")} className="absolute right-3 top-3 rounded-full border border-white/15 bg-black/75 px-3.5 py-1.5 text-xs text-white backdrop-blur-md transition hover:bg-black">Remove cover</button>
      </div> : <button type="button" onClick={() => coverInput.current?.click()} className="mt-3 flex aspect-[16/5] w-full items-center justify-center rounded-xl border border-dashed border-white/20 bg-black/30 text-xs text-white/55 transition hover:border-white/45 hover:text-white">＋ Add cover image</button>}
    </div>

    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><p className="text-xs font-medium text-white/85">Project gallery <span className="text-white/50">({images.length})</span></p><p className="mt-1 text-[10px] text-white/50">Drag to reorder, set any image as the cover, or remove it.</p></div>
        <button type="button" onClick={() => galleryInput.current?.click()} disabled={!!uploading} className="rounded-full bg-white px-4 py-2 text-xs font-semibold text-[#050507] transition hover:bg-white/90 disabled:opacity-50">{uploading === "gallery" ? "Uploading…" : "＋ Add images"}</button>
        <input ref={galleryInput} type="file" accept="image/*" multiple className="hidden" onChange={e => void upload(e.target.files, "gallery")} />
      </div>
      {images.length ? <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {images.map((url, index) => <div key={url + index} draggable onDragStart={() => setDragIndex(index)} onDragOver={e => e.preventDefault()} onDrop={() => { if (dragIndex !== null) reorder(dragIndex, index); setDragIndex(null); }} onDragEnd={() => setDragIndex(null)} className={`group relative overflow-hidden rounded-xl border bg-black/60 ${dragIndex === index ? "border-white opacity-50" : "border-white/12"}`}>
          <div className="relative aspect-[4/3]"><Image src={url} alt={`Gallery image ${index + 1}`} fill unoptimized sizes="(max-width: 768px) 50vw, 240px" className="object-cover" /></div>
          <span className="absolute bottom-2 left-2 rounded-full bg-black/70 px-2.5 py-1 text-[10px] text-white backdrop-blur-md">{index + 1} · Drag</span>
          <button type="button" onClick={() => onCoverChange(url)} className={`absolute bottom-2 right-2 rounded-full px-2.5 py-1 text-[10px] font-medium shadow-lg backdrop-blur-md transition ${cover === url ? "bg-emerald-400/90 text-[#050507]" : "bg-black/75 text-white hover:bg-white hover:text-[#050507]"}`}>{cover === url ? "✓ Cover" : "Set cover"}</button>
          <button type="button" aria-label={`Remove image ${index + 1}`} onClick={() => onImagesChange(images.filter((_, i) => i !== index))} className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-black/75 text-base text-white backdrop-blur-md transition hover:bg-[#ff2e55]">×</button>
        </div>)}
      </div> : <button type="button" onClick={() => galleryInput.current?.click()} className="mt-3 flex min-h-32 w-full items-center justify-center rounded-xl border border-dashed border-white/20 bg-black/30 text-xs text-white/55 transition hover:border-white/45 hover:text-white">＋ Add your first gallery images</button>}
    </div>
    {error && <p role="alert" className="text-xs text-[#ff6b81]">{error}</p>}
  </section>;
}
