"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Search,
  Plus,
  ExternalLink,
  FolderKanban,
  LayoutGrid,
  Tags,
  Images,
  HardDrive,
  X,
} from "lucide-react";
import type { Project, WorkspaceNav } from "./types";

type Props = {
  open: boolean;
  onClose: () => void;
  projects: Project[];
  onSelectNav: (nav: WorkspaceNav) => void;
  onCreateProject: () => void;
  onEditProject: (project: Project) => void;
};

export default function CommandPalette({
  open,
  onClose,
  projects,
  onSelectNav,
  onCreateProject,
  onEditProject,
}: Props) {
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (!open) {
      setQuery("");
      return;
    }
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, onClose]);

  const filteredProjects = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return projects.slice(0, 6);
    return projects
      .filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.subtitle?.toLowerCase().includes(q) ||
          p.dir.toLowerCase().includes(q) ||
          (p.categories?.title || p.category_slug).toLowerCase().includes(q)
      )
      .slice(0, 8);
  }, [projects, query]);

  if (!open) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/75 backdrop-blur-sm pt-[12vh] p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl overflow-hidden rounded-xl border border-white/[0.12] bg-[#111115] shadow-2xl"
      >
        <div className="flex items-center gap-3 border-b border-white/[0.08] px-4 py-3">
          <Search className="h-4 w-4 text-zinc-500 shrink-0" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search projects, categories, or jump to workspace..."
            className="w-full bg-transparent text-sm text-white placeholder-zinc-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-zinc-500 hover:bg-white/[0.06] hover:text-zinc-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-2 space-y-4">
          {/* Quick Actions */}
          <div>
            <p className="px-2.5 py-1 text-[10px] uppercase tracking-[0.16em] text-zinc-500">
              Actions & Navigation
            </p>
            <div className="mt-1 space-y-0.5">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onCreateProject();
                }}
                className="flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left text-sm text-zinc-200 hover:bg-white/[0.06]"
              >
                <Plus className="h-4 w-4 text-zinc-400" />
                <span>Create new project</span>
              </button>
              {[
                { id: "overview" as const, label: "Overview", icon: LayoutGrid },
                { id: "projects" as const, label: "Projects", icon: FolderKanban },
                { id: "categories" as const, label: "Categories", icon: Tags },
                { id: "media" as const, label: "Media Library", icon: Images },
                { id: "storage" as const, label: "Storage", icon: HardDrive },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onClose();
                      onSelectNav(item.id);
                    }}
                    className="flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left text-sm text-zinc-300 hover:bg-white/[0.06]"
                  >
                    <Icon className="h-4 w-4 text-zinc-500" />
                    <span>Go to {item.label}</span>
                  </button>
                );
              })}
              <a
                href="/"
                target="_blank"
                rel="noopener noreferrer"
                onClick={onClose}
                className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-sm text-zinc-300 hover:bg-white/[0.06]"
              >
                <span className="flex items-center gap-3">
                  <ExternalLink className="h-4 w-4 text-zinc-500" />
                  <span>Open Live Website</span>
                </span>
                <span className="text-xs text-zinc-500">New tab</span>
              </a>
            </div>
          </div>

          {/* Matching Projects */}
          <div>
            <p className="px-2.5 py-1 text-[10px] uppercase tracking-[0.16em] text-zinc-500">
              Projects ({filteredProjects.length})
            </p>
            <div className="mt-1 space-y-0.5">
              {filteredProjects.length === 0 ? (
                <p className="px-2.5 py-3 text-xs text-zinc-500">
                  No matching projects found.
                </p>
              ) : (
                filteredProjects.map((proj) => (
                  <button
                    key={proj.id}
                    type="button"
                    onClick={() => {
                      onClose();
                      onEditProject(proj);
                    }}
                    className="flex w-full items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-left hover:bg-white/[0.06]"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="h-8 w-11 shrink-0 overflow-hidden rounded border border-white/[0.08] bg-zinc-900">
                        {proj.cover ? (
                          <img
                            src={proj.cover}
                            alt=""
                            className="h-full w-full object-cover"
                          />
                        ) : null}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm text-zinc-100">
                          {proj.title}
                        </p>
                        <p className="truncate text-xs text-zinc-500">
                          {proj.categories?.title || proj.category_slug}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`shrink-0 text-[11px] ${
                        proj.published ? "text-emerald-400" : "text-zinc-500"
                      }`}
                    >
                      {proj.published ? "Published" : "Draft"}
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
