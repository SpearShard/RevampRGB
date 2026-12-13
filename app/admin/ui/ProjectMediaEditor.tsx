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
      const body = new FormData();
      body.set("project", project || "untitled-project");
      Array.from(files).forEach(file => body.append("files", file));
      const response = await fetch("/api/admin/cloudinary/upload", { method: "POST", body });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Upload failed.");
      const urls = (result.uploaded || []).map((item: {url:string}) => item.url);
      if (kind === "cover") onCoverChange(urls[0] || "");
      else onImagesChange([...images, ...urls]);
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
        <div><p className="text-xs font-medium text-[#b8bab2]">Cover image</p><p className="mt-1 text-[10px] text-[#777a72]">Choose an image from your device. It uploads directly to Cloudinary.</p></div>
        <button type="button" onClick={() => coverInput.current?.click()} disabled={!!uploading} className="rounded-md border border-[#3a3d35] px-3 py-2 text-xs text-[#e5e6df] disabled:opacity-50">{uploading === "cover" ? "Uploading…" : cover ? "Replace cover" : "Add cover image"}</button>
        <input ref={coverInput} type="file" accept="image/*" className="hidden" onChange={e => void upload(e.target.files, "cover")} />
      </div>
      {cover ? <div className="relative mt-3 aspect-[16/7] overflow-hidden rounded-lg border border-[#34372f] bg-[#10110f]">
        <Image src={cover} alt="Project cover" fill unoptimized sizes="(max-width: 768px) 100vw, 900px" className="object-contain" />
        <button type="button" onClick={() => onCoverChange("")} className="absolute right-3 top-3 rounded-md bg-black/75 px-3 py-2 text-xs text-white">Remove cover</button>
      </div> : <button type="button" onClick={() => coverInput.current?.click()} className="mt-3 flex aspect-[16/5] w-full items-center justify-center rounded-lg border border-dashed border-[#45483f] text-xs text-[#92958d] hover:border-[#85887f]">＋ Add cover image</button>}
    </div>

    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><p className="text-xs font-medium text-[#b8bab2]">Project gallery <span className="text-[#777a72]">({images.length})</span></p><p className="mt-1 text-[10px] text-[#777a72]">Drag images to reorder. Remove any image with its × button.</p></div>
        <button type="button" onClick={() => galleryInput.current?.click()} disabled={!!uploading} className="rounded-md bg-[#e8e7df] px-3 py-2 text-xs font-semibold text-[#20211d] disabled:opacity-50">{uploading === "gallery" ? "Uploading…" : "＋ Add images"}</button>
        <input ref={galleryInput} type="file" accept="image/*" multiple className="hidden" onChange={e => void upload(e.target.files, "gallery")} />
      </div>
      {images.length ? <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {images.map((url, index) => <div key={url + index} draggable onDragStart={() => setDragIndex(index)} onDragOver={e => e.preventDefault()} onDrop={() => { if (dragIndex !== null) reorder(dragIndex, index); setDragIndex(null); }} onDragEnd={() => setDragIndex(null)} className={`group relative overflow-hidden rounded-lg border bg-[#10110f] ${dragIndex === index ? "border-[#c98568] opacity-50" : "border-[#34372f]"}`}>
          <div className="relative aspect-[4/3]"><Image src={url} alt={`Gallery image ${index + 1}`} fill unoptimized sizes="(max-width: 768px) 50vw, 240px" className="object-cover" /></div>
          <span className="absolute bottom-2 left-2 rounded bg-black/65 px-2 py-1 text-[10px] text-white">{index + 1} · Drag to move</span>
          <button type="button" aria-label={`Remove image ${index + 1}`} onClick={() => onImagesChange(images.filter((_, i) => i !== index))} className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-black/75 text-lg text-white hover:bg-[#8f4239]">×</button>
        </div>)}
      </div> : <button type="button" onClick={() => galleryInput.current?.click()} className="mt-3 flex min-h-32 w-full items-center justify-center rounded-lg border border-dashed border-[#45483f] text-xs text-[#92958d] hover:border-[#85887f]">＋ Add your first gallery images</button>}
    </div>
    {error && <p role="alert" className="text-xs text-[#df8a80]">{error}</p>}
  </section>;
}
