"use client";

import React, { useMemo, useState } from "react";
import {
  Search,
  LayoutGrid,
  List,
  Pencil,
  Trash2,
  ArrowUpRight,
  Plus,
} from "lucide-react";
import type { Category, Project } from "./types";
import { getPublicProjectUrl } from "./types";

type SortKey = "order" | "title" | "status" | "category";

type Props = {
  projects: Project[];
  categories: Category[];
  loading: boolean;
  onCreateProject: () => void;
  onEditProject: (project: Project) => void;
  onRequestDelete: (project: Project) => void;
};

export default function ProjectsView({
  projects,
  categories,
  loading,
  onCreateProject,
  onEditProject,
  onRequestDelete,
}: Props) {
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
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

  return (
    <div className="space-y-6">
      {/* Filter & View Toolbar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search projects..."
              className="w-full rounded-lg border border-white/[0.08] bg-[#111115] pl-9 pr-3 py-2 text-xs text-white placeholder-zinc-500 transition-colors focus:border-white/[0.25] focus:outline-none"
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

          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as "all" | "published" | "draft")
            }
            className="rounded-lg border border-white/[0.08] bg-[#111115] px-3 py-2 text-xs text-zinc-200 focus:border-white/[0.25] focus:outline-none"
          >
            <option value="all">All statuses</option>
            <option value="published">Published</option>
            <option value="draft">Drafts</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortKey)}
            className="rounded-lg border border-white/[0.08] bg-[#111115] px-3 py-2 text-xs text-zinc-200 focus:border-white/[0.25] focus:outline-none"
          >
            <option value="order">Sort: Display order</option>
            <option value="title">Sort: Title (A–Z)</option>
            <option value="category">Sort: Category</option>
            <option value="status">Sort: Status</option>
          </select>
        </div>

        <div className="flex items-center justify-between gap-3">
          <span className="text-xs text-zinc-500 tabular-nums">
            {filtered.length} {filtered.length === 1 ? "project" : "projects"}
          </span>

          <div className="flex items-center rounded-lg border border-white/[0.08] bg-[#111115] p-0.5">
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              title="Grid view"
              className={`rounded-md p-1.5 transition-colors ${
                viewMode === "grid"
                  ? "bg-white/[0.1] text-white"
                  : "text-zinc-500 hover:text-zinc-200"
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("list")}
              title="List view"
              className={`rounded-md p-1.5 transition-colors ${
                viewMode === "list"
                  ? "bg-white/[0.1] text-white"
                  : "text-zinc-500 hover:text-zinc-200"
              }`}
            >
              <List className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Loading Skeletons */}
      {loading ? (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="overflow-hidden rounded-xl border border-white/[0.06] bg-[#0e0e12] animate-pulse"
            >
              <div className="aspect-[16/10] bg-white/[0.04]" />
              <div className="p-4 space-y-2.5">
                <div className="h-4 w-2/3 rounded bg-white/[0.06]" />
                <div className="h-3 w-1/2 rounded bg-white/[0.04]" />
              </div>
            </div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        /* Empty State */
        <div className="rounded-xl border border-dashed border-white/[0.1] bg-[#0c0c10] p-12 text-center">
          <p className="font-chillax text-base text-zinc-200">
            No projects match your current filters
          </p>
          <p className="mt-1 text-xs text-zinc-500">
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
                className="rounded-lg border border-white/[0.1] px-3.5 py-2 text-xs text-zinc-300 hover:border-white/[0.2] hover:text-white"
              >
                Reset filters
              </button>
            )}
            <button
              type="button"
              onClick={onCreateProject}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white px-4 py-2 text-xs font-medium text-black hover:bg-zinc-200"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>New Project</span>
            </button>
          </div>
        </div>
      ) : viewMode === "grid" ? (
        /* Grid View */
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((project) => {
            const liveUrl = getPublicProjectUrl(
              project.category_slug,
              project.dir
            );
            return (
              <article
                key={project.id}
                className="group flex flex-col overflow-hidden rounded-xl border border-white/[0.08] bg-[#0e0e12] transition-all duration-200 hover:border-white/[0.18]"
              >
                <button
                  type="button"
                  onClick={() => onEditProject(project)}
                  className="relative aspect-[16/10] w-full overflow-hidden bg-zinc-950 text-left"
                >
                  {project.cover ? (
                    <img
                      src={project.cover}
                      alt={project.title}
                      className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-xs text-zinc-600">
                      No cover image
                    </div>
                  )}

                  <div className="absolute left-3 top-3">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] backdrop-blur-md ${
                        project.published
                          ? "border-emerald-500/25 bg-black/70 text-emerald-300"
                          : "border-white/15 bg-black/70 text-zinc-300"
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          project.published ? "bg-emerald-400" : "bg-zinc-500"
                        }`}
                      />
                      {project.published ? "Published" : "Draft"}
                    </span>
                  </div>
                </button>

                <div className="flex flex-1 flex-col justify-between p-4">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="truncate text-sm font-medium text-white">
                        {project.title}
                      </h3>
                      <span className="shrink-0 text-[11px] tabular-nums text-zinc-500">
                        #{project.sort_order}
                      </span>
                    </div>
                    <p className="mt-1 truncate text-xs text-zinc-400">
                      {project.categories?.title || project.category_slug}
                    </p>
                    <p className="mt-0.5 truncate text-[11px] text-zinc-500">
                      {(project.images?.length || 0)} gallery images
                      {project.video ? " · Video" : ""}
                    </p>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-white/[0.06] pt-3">
                    <button
                      type="button"
                      onClick={() => onEditProject(project)}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-200 transition-colors hover:text-white"
                    >
                      <Pencil className="h-3.5 w-3.5 text-zinc-400" />
                      <span>Edit</span>
                    </button>

                    <div className="flex items-center gap-1.5">
                      {project.published && (
                        <a
                          href={liveUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="View live page"
                          className="rounded-md p-1.5 text-zinc-400 transition-colors hover:bg-white/[0.06] hover:text-white"
                        >
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => onRequestDelete(project)}
                        title="Delete project"
                        className="rounded-md p-1.5 text-zinc-500 transition-colors hover:bg-red-500/10 hover:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        /* List / Table View */
        <div className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#0e0e12]">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-white/[0.06] text-[11px] uppercase tracking-[0.12em] text-zinc-500">
                  <th className="px-4 py-3 font-medium">Project</th>
                  <th className="px-4 py-3 font-medium">Category</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Order</th>
                  <th className="px-4 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {filtered.map((project) => {
                  const liveUrl = getPublicProjectUrl(
                    project.category_slug,
                    project.dir
                  );
                  return (
                    <tr
                      key={project.id}
                      className="transition-colors hover:bg-white/[0.02]"
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="h-10 w-14 shrink-0 overflow-hidden rounded-md border border-white/[0.08] bg-zinc-950">
                            {project.cover ? (
                              <img
                                src={project.cover}
                                alt=""
                                className="h-full w-full object-cover"
                              />
                            ) : null}
                          </div>
                          <div className="min-w-0">
                            <button
                              type="button"
                              onClick={() => onEditProject(project)}
                              className="truncate text-left text-sm font-medium text-zinc-100 hover:text-white"
                            >
                              {project.title}
                            </button>
                            <p className="truncate text-xs text-zinc-500">
                              {project.subtitle || project.dir}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-zinc-300">
                        {project.categories?.title || project.category_slug}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center gap-1.5 text-xs ${
                            project.published
                              ? "text-emerald-400"
                              : "text-zinc-400"
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              project.published
                                ? "bg-emerald-400"
                                : "bg-zinc-500"
                            }`}
                          />
                          {project.published ? "Published" : "Draft"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs tabular-nums text-zinc-400">
                        #{project.sort_order}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => onEditProject(project)}
                            className="rounded-md border border-white/[0.08] px-2.5 py-1 text-xs text-zinc-200 hover:border-white/[0.2] hover:text-white"
                          >
                            Edit
                          </button>
                          {project.published && (
                            <a
                              href={liveUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="View live page"
                              className="rounded-md p-1.5 text-zinc-400 hover:bg-white/[0.06] hover:text-white"
                            >
                              <ArrowUpRight className="h-3.5 w-3.5" />
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => onRequestDelete(project)}
                            title="Delete project"
                            className="rounded-md p-1.5 text-zinc-500 hover:bg-red-500/10 hover:text-red-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
