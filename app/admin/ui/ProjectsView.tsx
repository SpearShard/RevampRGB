"use client";

import React, { useMemo, useState } from "react";
import {
  Search,
  LayoutGrid,
  List,
  Pencil,
  Trash2,
  ArrowUpRight,
} from "lucide-react";
import type { Category, Project } from "./types";
import { getPublicProjectUrl } from "./types";
import { ui } from "./tokens";
import Select from "./Select";

type SortKey = "order" | "title" | "status" | "category";

type Props = {
  projects: Project[];
  categories: Category[];
  loading: boolean;
  onEditProject: (project: Project) => void;
  onRequestDelete: (project: Project) => void;
  onTogglePublished?: (project: Project) => Promise<void>;
};

export default function ProjectsView({
  projects,
  categories,
  loading,
  onEditProject,
  onRequestDelete,
  onTogglePublished,
}: Props) {
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const handleToggle = async (project: Project) => {
    if (!onTogglePublished || togglingId === project.id) return;
    setTogglingId(project.id);
    try {
      await onTogglePublished(project);
    } finally {
      setTogglingId((curr) => (curr === project.id ? null : curr));
    }
  };
  const [viewMode, setViewMode] = useState<"grid" | "list">("list");
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "published" | "draft">(
    "all"
  );
  const [sortBy, setSortBy] = useState<SortKey>("order");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = projects.filter((p) => {
      if (categoryFilter !== "all" && p.category_slug !== categoryFilter) {
        return false;
      }
      if (statusFilter === "published" && !p.published) return false;
      if (statusFilter === "draft" && p.published) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.subtitle?.toLowerCase().includes(q) ||
        p.dir.toLowerCase().includes(q) ||
        (p.categories?.title || p.category_slug).toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === "title") return a.title.localeCompare(b.title);
      if (sortBy === "status") {
        return Number(b.published) - Number(a.published) || a.sort_order - b.sort_order;
      }
      if (sortBy === "category") {
        return (
          (a.categories?.title || a.category_slug).localeCompare(
            b.categories?.title || b.category_slug
          ) || a.sort_order - b.sort_order
        );
      }
      return a.sort_order - b.sort_order || a.title.localeCompare(b.title);
    });
  }, [projects, search, categoryFilter, statusFilter, sortBy]);

  const categoryOptions = useMemo(
    () => [
      { value: "all", label: "All categories" },
      ...categories.map((c) => ({ value: c.slug, label: c.title })),
    ],
    [categories]
  );

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className={ui.pageTitle}>Projects</h1>
          <p className="mt-1 text-sm text-[#A1A1AA]">
            Manage portfolio entries, media sequences, and publication status.
          </p>
        </div>
      </div>

      {/* Filter & View Toolbar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[220px] max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#71717A]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search projects…"
              className="w-full rounded-lg bg-[#121215] pl-9 pr-3 py-2 text-[13px] text-[#FAFAFA] placeholder:text-[#71717A] ring-1 ring-inset ring-white/[0.08] transition-colors duration-150 ease-in focus:outline-none focus:ring-2 focus:ring-white/30"
            />
          </div>

          <Select
            value={categoryFilter}
            onChange={setCategoryFilter}
            options={categoryOptions}
            className="min-w-[165px]"
          />

          <Select
            value={statusFilter}
            onChange={(v) => setStatusFilter(v as "all" | "published" | "draft")}
            options={[
              { value: "all", label: "All statuses" },
              { value: "published", label: "Published" },
              { value: "draft", label: "Drafts" },
            ]}
            className="min-w-[135px]"
          />

          <Select
            value={sortBy}
            onChange={(v) => setSortBy(v as SortKey)}
            options={[
              { value: "order", label: "Sort: Display order" },
              { value: "title", label: "Sort: Title (A–Z)" },
              { value: "category", label: "Sort: Category" },
              { value: "status", label: "Sort: Status" },
            ]}
            className="min-w-[170px]"
          />
        </div>

        <div className="flex items-center justify-between gap-3">
          <span className="text-[13px] text-[#71717A] tabular-nums">
            {filtered.length} {filtered.length === 1 ? "project" : "projects"}
          </span>

          <div className="flex items-center rounded-lg bg-[#121215] p-0.5 ring-1 ring-inset ring-white/[0.08]">
            <button
              type="button"
              onClick={() => setViewMode("list")}
              title="List view"
              aria-label="List view"
              className={`rounded-md p-1.5 transition-colors duration-150 ease-in ${
                viewMode === "list"
                  ? "bg-[#202024] text-[#FAFAFA]"
                  : "text-[#71717A] hover:text-[#D4D4D8]"
              }`}
            >
              <List className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              title="Grid view"
              aria-label="Grid view"
              className={`rounded-md p-1.5 transition-colors duration-150 ease-in ${
                viewMode === "grid"
                  ? "bg-[#202024] text-[#FAFAFA]"
                  : "text-[#71717A] hover:text-[#D4D4D8]"
              }`}
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Content */}
      {loading ? (
        <div className="divide-y divide-white/[0.06] overflow-hidden rounded-[10px] bg-[#121215] ring-1 ring-inset ring-white/[0.07]">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="flex items-center gap-4 px-4 py-3.5 animate-pulse">
              <div className="h-11 w-16 rounded bg-white/[0.05]" />
              <div className="flex-1 space-y-2">
                <div className="h-4 w-48 rounded bg-white/[0.06]" />
                <div className="h-3 w-32 rounded bg-white/[0.04]" />
              </div>
            </div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-[10px] bg-[#121215] ring-1 ring-inset ring-white/[0.07] p-12 text-center">
          <p className="text-sm font-medium text-[#E4E4E7]">
            No projects match your filters
          </p>
          <p className="mt-1 text-[13px] text-[#A1A1AA]">
            Adjust your search or filter criteria, or create a new project.
          </p>
          <div className="mt-5 flex items-center justify-center gap-2.5">
            {(search || categoryFilter !== "all" || statusFilter !== "all") && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setCategoryFilter("all");
                  setStatusFilter("all");
                }}
                className={ui.btnTonal}
              >
                Reset filters
              </button>
            )}

          </div>
        </div>
      ) : viewMode === "list" ? (
        <div className="divide-y divide-white/[0.06] overflow-hidden rounded-[10px] bg-[#121215] ring-1 ring-inset ring-white/[0.07]">
          {filtered.map((project) => {
            const liveUrl = getPublicProjectUrl(
              project.category_slug,
              project.dir
            );
            return (
              <div
                key={project.id}
                className="group flex items-center justify-between gap-4 px-4 py-3 transition-colors duration-150 ease-in hover:bg-[#18181B]"
              >
                <button
                  type="button"
                  onClick={() => onEditProject(project)}
                  className="flex min-w-0 flex-1 items-center gap-4 text-left"
                >
                  <div className="h-11 w-16 shrink-0 overflow-hidden rounded-md bg-[#09090B]">
                    {project.cover ? (
                      <img
                        src={project.cover}
                        alt=""
                        className="h-full w-full object-cover"
                      />
                    ) : null}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-[#FAFAFA]">
                      {project.title}
                    </p>
                    <p className="truncate text-[13px] text-[#A1A1AA]">
                      {project.categories?.title || project.category_slug}
                      {project.subtitle ? ` · ${project.subtitle}` : ""}
                    </p>
                  </div>
                </button>

                <div className="flex items-center gap-5 shrink-0">
                  <span className="hidden md:inline text-xs tabular-nums text-[#71717A]">
                    #{project.sort_order}
                  </span>
                  <button
                    type="button"
                    disabled={!onTogglePublished || togglingId === project.id}
                    onClick={(e) => {
                      e.stopPropagation();
                      void handleToggle(project);
                    }}
                    title={project.published ? "Switch to draft" : "Publish project"}
                    className="hidden sm:inline-flex items-center gap-1.5 rounded-[6px] bg-white/[0.03] px-2 py-0.5 text-[11.5px] font-medium text-[#D4D4D8] ring-1 ring-inset ring-white/[0.08] transition-colors duration-150 hover:bg-white/[0.09] hover:text-white disabled:opacity-50"
                  >
                    <span
                      className={"h-1.5 w-1.5 rounded-full " + (
                        togglingId === project.id
                          ? "bg-amber-400 animate-pulse"
                          : project.published
                            ? "bg-emerald-400"
                            : "bg-[#71717A]"
                      )}
                    />
                    <span>
                      {togglingId === project.id
                        ? "Updating…"
                        : project.published
                          ? "Published"
                          : "Draft"}
                    </span>
                  </button>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onEditProject(project)}
                      title="Edit project"
                      className="rounded-md p-1.5 text-[#A1A1AA] transition-colors duration-150 ease-in hover:bg-white/[0.08] hover:text-[#FAFAFA]"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    {project.published && (
                      <a
                        href={liveUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="View live"
                        className="rounded-md p-1.5 text-[#A1A1AA] transition-colors duration-150 ease-in hover:bg-white/[0.08] hover:text-[#FAFAFA]"
                      >
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => onRequestDelete(project)}
                      title="Delete project"
                      className="rounded-md p-1.5 text-[#71717A] transition-colors duration-150 ease-in hover:bg-red-500/15 hover:text-red-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((project) => {
            const liveUrl = getPublicProjectUrl(
              project.category_slug,
              project.dir
            );
            return (
              <div
                key={project.id}
                className="group overflow-hidden rounded-[10px] bg-[#121215] ring-1 ring-inset ring-white/[0.07] transition-colors duration-150 ease-in hover:bg-[#16161A]"
              >
                <button
                  type="button"
                  onClick={() => onEditProject(project)}
                  className="relative block aspect-[16/10] w-full overflow-hidden bg-[#09090B] text-left"
                >
                  {project.cover ? (
                    <img
                      src={project.cover}
                      alt={project.title}
                      className="h-full w-full object-cover transition-transform duration-300 ease-in group-hover:scale-[1.02]"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-xs text-[#71717A]">
                      No cover image
                    </div>
                  )}
                </button>

                <div className="p-4 flex items-start justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onEditProject(project)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <p className="truncate text-sm font-medium text-[#FAFAFA]">
                      {project.title}
                    </p>
                    <p className="mt-0.5 truncate text-[13px] text-[#A1A1AA]">
                      {project.categories?.title || project.category_slug}
                    </p></button>
                    
                    <div className="mt-2.5 flex items-center gap-2">
                      <button
                        type="button"
                        disabled={!onTogglePublished || togglingId === project.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleToggle(project);
                        }}
                        title={project.published ? "Switch to draft" : "Publish project"}
                        className="inline-flex items-center gap-1.5 rounded-[6px] bg-white/[0.03] px-2 py-0.5 text-[11.5px] font-medium text-[#D4D4D8] ring-1 ring-inset ring-white/[0.08] transition-colors duration-150 hover:bg-white/[0.09] hover:text-white disabled:opacity-50"
                      >
                        <span
                          className={"h-1.5 w-1.5 rounded-full " + (
                            togglingId === project.id
                              ? "bg-amber-400 animate-pulse"
                              : project.published
                                ? "bg-emerald-400"
                                : "bg-[#71717A]"
                          )}
                        />
                        <span>
                          {togglingId === project.id
                            ? "Updating…"
                            : project.published
                              ? "Published"
                              : "Draft"}
                        </span>
                      </button>
                      <span className="text-xs tabular-nums text-[#71717A]">
                        #{project.sort_order}
                      </span>
                    </div>
                  

                  <div className="flex items-center gap-1 shrink-0">
                    {project.published && (
                      <a
                        href={liveUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="View live"
                        className="rounded-md p-1.5 text-[#71717A] transition-colors duration-150 ease-in hover:bg-white/[0.06] hover:text-[#FAFAFA]"
                      >
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => onRequestDelete(project)}
                      title="Delete project"
                      className="rounded-md p-1.5 text-[#71717A] transition-colors duration-150 ease-in hover:bg-red-500/15 hover:text-red-300"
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
  );
}
