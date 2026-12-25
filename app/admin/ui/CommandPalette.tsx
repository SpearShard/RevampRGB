"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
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

type CommandEntry = {
  id: string;
  run: () => void;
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
  const [activeIndex, setActiveIndex] = useState(0);
  const itemRefs = useRef<Array<HTMLElement | null>>([]);

  const navItems = useMemo(
    () => [
      { id: "overview" as const, label: "Overview", icon: LayoutGrid },
      { id: "projects" as const, label: "Projects", icon: FolderKanban },
      { id: "categories" as const, label: "Categories", icon: Tags },
      { id: "media" as const, label: "Media", icon: Images },
      { id: "storage" as const, label: "Storage", icon: HardDrive },
    ],
    []
  );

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

  const entries = useMemo<CommandEntry[]>(() => {
    const list: CommandEntry[] = [
      {
        id: "create-project",
        run: () => {
          onClose();
          onCreateProject();
        },
      },
      ...navItems.map((item) => ({
        id: `nav-${item.id}`,
        run: () => {
          onClose();
          onSelectNav(item.id);
        },
      })),
      {
        id: "open-live",
        run: () => {
          onClose();
          window.open("/", "_blank", "noopener,noreferrer");
        },
      },
      ...filteredProjects.map((proj) => ({
        id: `proj-${proj.id}`,
        run: () => {
          onClose();
          onEditProject(proj);
        },
      })),
    ];
    return list;
  }, [navItems, filteredProjects, onClose, onCreateProject, onSelectNav, onEditProject]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, open]);

  useEffect(() => {
    if (!open) {
      setQuery("");
      return;
    }
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
        return;
      }
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveIndex((prev) =>
          entries.length === 0 ? 0 : (prev + 1) % entries.length
        );
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveIndex((prev) =>
          entries.length === 0 ? 0 : (prev - 1 + entries.length) % entries.length
        );
        return;
      }
      if (e.key === "Enter" && entries[activeIndex]) {
        e.preventDefault();
        entries[activeIndex].run();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, onClose, entries, activeIndex]);

  useEffect(() => {
    itemRefs.current[activeIndex]?.scrollIntoView({ block: "nearest" });
  }, [activeIndex]);

  if (!open) return null;

  const projectStartIndex = 1 + navItems.length + 1;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/70 pt-[12vh] p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg overflow-hidden rounded-2xl bg-[#15171B] ring-1 ring-white/[0.1] shadow-2xl"
      >
        <div className="flex items-center gap-3 border-b border-white/[0.07] px-4 py-3">
          <Search className="h-4 w-4 text-[#6B7280] shrink-0" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search projects or jump to a workspace…"
            className="w-full bg-transparent text-sm text-[#F2F4F7] placeholder:text-[#6B7280] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="rounded-md p-1 text-[#6B7280] hover:bg-white/[0.06] hover:text-[#F2F4F7]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[58vh] overflow-y-auto p-2 space-y-4">
          <div>
            <p className="px-2.5 py-1 text-[11px] font-medium uppercase tracking-[0.08em] text-[#6B7280]">
              Navigation
            </p>
            <div className="mt-0.5 space-y-0.5">
              <button
                ref={(el) => {
                  itemRefs.current[0] = el;
                }}
                type="button"
                onMouseEnter={() => setActiveIndex(0)}
                onClick={() => entries[0]?.run()}
                className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] transition-colors ${
                  activeIndex === 0
                    ? "bg-white/[0.1] text-white"
                    : "text-[#F2F4F7] hover:bg-white/[0.06]"
                }`}
              >
                <Plus className="h-4 w-4 text-[#9CA3AF]" />
                <span>Create new project</span>
              </button>

              {navItems.map((item, idx) => {
                const Icon = item.icon;
                const entryIdx = 1 + idx;
                const isActive = activeIndex === entryIdx;
                return (
                  <button
                    key={item.id}
                    ref={(el) => {
                      itemRefs.current[entryIdx] = el;
                    }}
                    type="button"
                    onMouseEnter={() => setActiveIndex(entryIdx)}
                    onClick={() => entries[entryIdx]?.run()}
                    className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] transition-colors ${
                      isActive
                        ? "bg-white/[0.1] text-white"
                        : "text-[#D1D5DB] hover:bg-white/[0.06]"
                    }`}
                  >
                    <Icon className="h-4 w-4 text-[#6B7280]" />
                    <span>{item.label}</span>
                  </button>
                );
              })}

              <button
                ref={(el) => {
                  itemRefs.current[1 + navItems.length] = el;
                }}
                type="button"
                onMouseEnter={() => setActiveIndex(1 + navItems.length)}
                onClick={() => entries[1 + navItems.length]?.run()}
                className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-[13px] transition-colors ${
                  activeIndex === 1 + navItems.length
                    ? "bg-white/[0.1] text-white"
                    : "text-[#D1D5DB] hover:bg-white/[0.06]"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <ExternalLink className="h-4 w-4 text-[#6B7280]" />
                  <span>Open live website</span>
                </span>
                <span className="text-xs text-[#6B7280]">New tab</span>
              </button>
            </div>
          </div>

          <div>
            <p className="px-2.5 py-1 text-[11px] font-medium uppercase tracking-[0.08em] text-[#6B7280]">
              Projects
            </p>
            <div className="mt-0.5 space-y-0.5">
              {filteredProjects.length === 0 ? (
                <p className="px-2.5 py-3 text-[13px] text-[#6B7280]">
                  No matching projects.
                </p>
              ) : (
                filteredProjects.map((proj, idx) => {
                  const entryIdx = projectStartIndex + idx;
                  const isActive = activeIndex === entryIdx;
                  return (
                    <button
                      key={proj.id}
                      ref={(el) => {
                        itemRefs.current[entryIdx] = el;
                      }}
                      type="button"
                      onMouseEnter={() => setActiveIndex(entryIdx)}
                      onClick={() => entries[entryIdx]?.run()}
                      className={`flex w-full items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-left transition-colors ${
                        isActive ? "bg-white/[0.1]" : "hover:bg-white/[0.06]"
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="h-8 w-11 shrink-0 overflow-hidden rounded bg-[#0B0C0E]">
                          {proj.cover ? (
                            <img
                              src={proj.cover}
                              alt=""
                              className="h-full w-full object-cover"
                            />
                          ) : null}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-[13px] font-medium text-[#F2F4F7]">
                            {proj.title}
                          </p>
                          <p className="truncate text-xs text-[#6B7280]">
                            {proj.categories?.title || proj.category_slug}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`shrink-0 text-xs ${
                          proj.published ? "text-emerald-400" : "text-[#6B7280]"
                        }`}
                      >
                        {proj.published ? "Published" : "Draft"}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-white/[0.07] px-4 py-2 text-[11px] text-[#6B7280]">
          <span>↑↓ navigate · ↵ open · esc close</span>
          <span className="tabular-nums">{filteredProjects.length} shown</span>
        </div>
      </div>
    </div>
  );
}
