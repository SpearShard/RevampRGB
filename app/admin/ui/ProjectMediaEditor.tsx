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
        <div><p className="text-xs font-medium text-white/85">Cover image</p><p className="mt-1 text-[10px] text-white/55">Choose from the gallery below or upload a new image.</p></div>
        <button type="button" onClick={() => coverInput.current?.click()} disabled={!!uploading} className="rounded-md border border-white/20 px-3 py-2 text-xs text-white disabled:opacity-50">{uploading === "cover" ? "Uploading…" : cover ? "Replace cover" : "Add cover image"}</button>
        <input ref={coverInput} type="file" accept="image/*" className="hidden" onChange={e => void upload(e.target.files, "cover")} />
      </div>
      {cover ? <div className="relative mt-3 aspect-[16/7] overflow-hidden rounded-lg border border-white/15 bg-[#08090b]">
        <Image src={cover} alt="Project cover" fill unoptimized sizes="(max-width: 768px) 100vw, 900px" className="object-contain" />
        <button type="button" onClick={() => onCoverChange("")} className="absolute right-3 top-3 rounded-md bg-black/75 px-3 py-2 text-xs text-white">Remove cover</button>
      </div> : <button type="button" onClick={() => coverInput.current?.click()} className="mt-3 flex aspect-[16/5] w-full items-center justify-center rounded-lg border border-dashed border-white/20 text-xs text-white/55 hover:border-white/45">＋ Add cover image</button>}
    </div>

    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><p className="text-xs font-medium text-white/85">Project gallery <span className="text-white/55">({images.length})</span></p><p className="mt-1 text-[10px] text-white/55">Drag to reorder, set any image as the cover, or remove it.</p></div>
        <button type="button" onClick={() => galleryInput.current?.click()} disabled={!!uploading} className="rounded-md bg-[#20211d] px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">{uploading === "gallery" ? "Uploading…" : "＋ Add images"}</button>
        <input ref={galleryInput} type="file" accept="image/*" multiple className="hidden" onChange={e => void upload(e.target.files, "gallery")} />
      </div>
      {images.length ? <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {images.map((url, index) => <div key={url + index} draggable onDragStart={() => setDragIndex(index)} onDragOver={e => e.preventDefault()} onDrop={() => { if (dragIndex !== null) reorder(dragIndex, index); setDragIndex(null); }} onDragEnd={() => setDragIndex(null)} className={`group relative overflow-hidden rounded-lg border bg-[#08090b] ${dragIndex === index ? "border-[#c98568] opacity-50" : "border-white/15"}`}>
          <div className="relative aspect-[4/3]"><Image src={url} alt={`Gallery image ${index + 1}`} fill unoptimized sizes="(max-width: 768px) 50vw, 240px" className="object-cover" /></div>
          <span className="absolute bottom-2 left-2 rounded bg-black/65 px-2 py-1 text-[10px] text-white">{index + 1} · Drag to move</span>
          <button type="button" onClick={() => onCoverChange(url)} className={`absolute bottom-2 right-2 rounded-md px-2.5 py-1.5 text-[10px] font-medium shadow-lg transition ${cover === url ? "bg-emerald-300 text-[#10120f]" : "bg-black/75 text-white hover:bg-white hover:text-black"}`}>{cover === url ? "✓ Cover" : "Set as cover"}</button>
          <button type="button" aria-label={`Remove image ${index + 1}`} onClick={() => onImagesChange(images.filter((_, i) => i !== index))} className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-black/75 text-lg text-white hover:bg-[#8f4239]">×</button>
        </div>)}
      </div> : <button type="button" onClick={() => galleryInput.current?.click()} className="mt-3 flex min-h-32 w-full items-center justify-center rounded-lg border border-dashed border-white/20 text-xs text-white/55 hover:border-white/45">＋ Add your first gallery images</button>}
    </div>
    {error && <p role="alert" className="text-xs text-rose-300">{error}</p>}
  </section>;
}
