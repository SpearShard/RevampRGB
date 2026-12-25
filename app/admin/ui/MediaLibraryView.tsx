"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Search,
  Copy,
  Check,
  Pencil,
  X,
  ChevronLeft,
  ChevronRight,
  Maximize2,
} from "lucide-react";
import type { Category, Project } from "./types";
import { ui } from "./tokens";
import Select from "./Select";

type Props = {
  projects: Project[];
  categories: Category[];
  onEditProject: (project: Project) => void;
};

type MediaAsset = {
  url: string;
  role: "Cover" | "Gallery";
  project: Project;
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

export default function MediaLibraryView({
  projects,
  categories,
  onEditProject,
}: Props) {
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const assets = useMemo<MediaAsset[]>(() => {
    const out: MediaAsset[] = [];
    for (const p of projects) {
      if (categoryFilter !== "all" && p.category_slug !== categoryFilter) {
        continue;
      }
      const seen = new Set<string>();
      if (p.cover) {
        seen.add(p.cover);
        out.push({ url: p.cover, role: "Cover", project: p });
      }
      for (const img of p.images || []) {
        if (!img || seen.has(img)) continue;
        seen.add(img);
        out.push({ url: img, role: "Gallery", project: p });
      }
    }

    const q = search.trim().toLowerCase();
    if (!q) return out;
    return out.filter(
      (a) =>
        a.project.title.toLowerCase().includes(q) ||
        a.url.toLowerCase().includes(q)
    );
  }, [projects, categoryFilter, search]);

  const categoryOptions = useMemo(
    () => [
      { value: "all", label: "All categories" },
      ...categories.map((c) => ({ value: c.slug, label: c.title })),
    ],
    [categories]
  );

  const handleCopy = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedUrl(url);
      setTimeout(() => setCopiedUrl((curr) => (curr === url ? null : curr)), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const showPrev = useCallback(() => {
    setLightboxIndex((curr) =>
      curr === null || assets.length === 0
        ? null
        : (curr - 1 + assets.length) % assets.length
    );
  }, [assets.length]);

  const showNext = useCallback(() => {
    setLightboxIndex((curr) =>
      curr === null || assets.length === 0 ? null : (curr + 1) % assets.length
    );
  }, [assets.length]);

  useEffect(() => {
    if (lightboxIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightboxIndex(null);
      if (e.key === "ArrowLeft") showPrev();
      if (e.key === "ArrowRight") showNext();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [lightboxIndex, showPrev, showNext]);

  const activeAsset =
    lightboxIndex !== null && assets[lightboxIndex] ? assets[lightboxIndex] : null;

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <div>
        <h1 className={ui.pageTitle}>Media Library</h1>
        <p className="mt-1 text-sm text-[#9CA3AF]">
          Browse all project cover and gallery assets across the studio catalog.
        </p>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[220px] max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter by project or filename…"
              className="w-full rounded-lg bg-[#15171B] pl-9 pr-3 py-2 text-[13px] text-[#F2F4F7] placeholder:text-[#6B7280] ring-1 ring-inset ring-white/[0.08] transition-colors duration-150 ease-in focus:outline-none focus:ring-2 focus:ring-white/30"
            />
          </div>

          <Select
            value={categoryFilter}
            onChange={setCategoryFilter}
            options={categoryOptions}
            className="min-w-[170px]"
          />
        </div>

        <span className="text-[13px] text-[#6B7280] tabular-nums">
          {assets.length} {assets.length === 1 ? "asset" : "assets"}
        </span>
      </div>

      {assets.length === 0 ? (
        <div className="rounded-xl bg-[#15171B] p-12 text-center text-[13px] text-[#6B7280]">
          No media assets match your filter.
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {assets.map((asset, idx) => (
            <div
              key={`${asset.project.id}-${asset.url}-${idx}`}
              className="group overflow-hidden rounded-xl bg-[#15171B] transition-colors duration-150 ease-in hover:bg-[#191C21]"
            >
              <button
                type="button"
                onClick={() => setLightboxIndex(idx)}
                className="relative block aspect-[4/3] w-full overflow-hidden bg-[#0B0C0E] text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
                aria-label={`Preview ${asset.project.title} ${asset.role.toLowerCase()} image`}
              >
                <img
                  src={asset.url}
                  alt={asset.project.title}
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-300 ease-in group-hover:scale-[1.03]"
                />
                <span className="absolute left-2.5 top-2.5 rounded-md bg-black/75 px-2 py-0.5 text-[11px] font-medium text-[#E5E7EB]">
                  {asset.role}
                </span>
                <span className="absolute right-2.5 top-2.5 flex h-7 w-7 items-center justify-center rounded-md bg-black/70 text-[#E5E7EB] opacity-0 transition-opacity duration-150 group-hover:opacity-100">
                  <Maximize2 className="h-3.5 w-3.5" />
                </span>
              </button>

              <div className="p-3.5 space-y-2.5">
                <p className="truncate text-[13px] font-medium text-[#F2F4F7]">
                  {asset.project.title}
                </p>
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => handleCopy(asset.url)}
                    className="inline-flex items-center gap-1.5 rounded-md bg-[#1C1F24] px-2.5 py-1 text-xs text-[#D1D5DB] transition-colors duration-150 ease-in hover:bg-[#252930] hover:text-white"
                  >
                    {copiedUrl === asset.url ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>Copy URL</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => onEditProject(asset.project)}
                    title="Open project"
                    aria-label="Open project"
                    className="rounded-md p-1.5 text-[#9CA3AF] transition-colors duration-150 ease-in hover:bg-white/[0.06] hover:text-[#F2F4F7]"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Full-screen Media Lightbox */}
      {activeAsset && lightboxIndex !== null && (
        <div
          onClick={() => setLightboxIndex(null)}
          className="fixed inset-0 z-50 flex flex-col bg-black/92 backdrop-blur-md cms-page-enter"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex items-center justify-between gap-4 border-b border-white/[0.08] px-5 py-3.5"
          >
            <div className="min-w-0 flex items-center gap-3">
              <span className="shrink-0 rounded-md bg-white/[0.08] px-2 py-0.5 text-[11px] font-medium text-[#E5E7EB]">
                {activeAsset.role}
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-[#F2F4F7]">
                  {activeAsset.project.title}
                </p>
                <p className="truncate text-xs text-[#9CA3AF]">
                  {getUrlDisplayName(activeAsset.url)} · {lightboxIndex + 1} /{" "}
                  {assets.length}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => handleCopy(activeAsset.url)}
                className={ui.btnTonal}
              >
                {copiedUrl === activeAsset.url ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copy URL</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = activeAsset.project;
                  setLightboxIndex(null);
                  onEditProject(target);
                }}
                className={ui.btnPrimary}
              >
                <Pencil className="h-3.5 w-3.5" />
                <span>Open project</span>
              </button>
              <button
                type="button"
                onClick={() => setLightboxIndex(null)}
                aria-label="Close lightbox"
                className="rounded-lg p-2 text-[#9CA3AF] hover:bg-white/[0.08] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div
            onClick={(e) => e.stopPropagation()}
            className="relative flex flex-1 items-center justify-center p-4 sm:p-8 min-h-0"
          >
            {assets.length > 1 && (
              <button
                type="button"
                onClick={showPrev}
                aria-label="Previous image"
                className="absolute left-4 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-[#15171B]/85 text-[#F2F4F7] ring-1 ring-white/[0.12] transition-colors hover:bg-[#23272E]"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
            )}

            <img
              src={activeAsset.url}
              alt={activeAsset.project.title}
              className="max-h-full max-w-full rounded-lg object-contain shadow-2xl"
            />

            {assets.length > 1 && (
              <button
                type="button"
                onClick={showNext}
                aria-label="Next image"
                className="absolute right-4 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-[#15171B]/85 text-[#F2F4F7] ring-1 ring-white/[0.12] transition-colors hover:bg-[#23272E]"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
