"use client";

import React, { useMemo, useState } from "react";
import { Search, Copy, Check, Pencil } from "lucide-react";
import type { Category, Project } from "./types";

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

export default function MediaLibraryView({
  projects,
  categories,
  onEditProject,
}: Props) {
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);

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

  const handleCopy = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedUrl(url);
      setTimeout(() => setCopiedUrl((curr) => (curr === url ? null : curr)), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter by project or filename..."
              className="w-full rounded-lg border border-white/[0.08] bg-[#111115] pl-9 pr-3 py-2 text-xs text-white placeholder-zinc-500 focus:border-white/[0.25] focus:outline-none"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-lg border border-white/[0.08] bg-[#111115] px-3 py-2 text-xs text-zinc-200 focus:border-white/[0.25] focus:outline-none"
          >
            <option value="all">All categories</option>
            {categories.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.title}
              </option>
            ))}
          </select>
        </div>

        <span className="text-xs text-zinc-500 tabular-nums">
          {assets.length} {assets.length === 1 ? "asset" : "assets"}
        </span>
      </div>

      {assets.length === 0 ? (
        <div className="rounded-xl border border-dashed border-white/[0.1] bg-[#0c0c10] p-12 text-center text-xs text-zinc-500">
          No media assets match your filter.
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {assets.map((asset, idx) => (
            <div
              key={`${asset.project.id}-${asset.url}-${idx}`}
              className="group overflow-hidden rounded-xl border border-white/[0.08] bg-[#0e0e12] transition-colors hover:border-white/[0.18]"
            >
              <div className="relative aspect-[4/3] overflow-hidden bg-zinc-950">
                <img
                  src={asset.url}
                  alt={asset.project.title}
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                />
                <span className="absolute left-2 top-2 rounded bg-black/75 px-1.5 py-0.5 text-[10px] text-zinc-200 backdrop-blur-sm">
                  {asset.role}
                </span>
              </div>

              <div className="p-3 space-y-2">
                <p className="truncate text-xs font-medium text-zinc-200">
                  {asset.project.title}
                </p>
                <div className="flex items-center justify-between gap-1">
                  <button
                    type="button"
                    onClick={() => handleCopy(asset.url)}
                    className="inline-flex items-center gap-1 rounded border border-white/[0.08] px-2 py-1 text-[11px] text-zinc-300 hover:border-white/[0.2] hover:text-white"
                  >
                    {copiedUrl === asset.url ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-400" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        <span>Copy URL</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => onEditProject(asset.project)}
                    title="Open project"
                    className="rounded p-1.5 text-zinc-400 hover:bg-white/[0.06] hover:text-white"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
