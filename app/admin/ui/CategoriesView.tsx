"use client";

import React, { useState } from "react";
import { Plus, ChevronDown, ChevronRight, Pencil, AlertCircle, Check } from "lucide-react";
import type { Category, Project } from "./types";
import { slugifyCategory } from "./types";

type Props = {
  categories: Category[];
  projects: Project[];
  onCategoryCreated: (category: Category) => void;
  onEditProject: (project: Project) => void;
};

export default function CategoriesView({
  categories,
  projects,
  onCategoryCreated,
  onEditProject,
}: Props) {
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [slugEdited, setSlugEdited] = useState(false);
  const [sortOrder, setSortOrder] = useState<number>(categories.length + 1);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [expandedSlug, setExpandedSlug] = useState<string | null>(
    categories[0]?.slug || null
  );

  const handleTitleChange = (val: string) => {
    setTitle(val);
    if (!slugEdited) {
      setSlug(slugifyCategory(val));
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    const cleanTitle = title.trim();
    const cleanSlug = slug.trim().toLowerCase();

    if (!cleanTitle) {
      setError("Category title is required.");
      return;
    }
    if (!/^[a-z0-9]+(?:_[a-z0-9]+)*$/.test(cleanSlug)) {
      setError(
        "Slug must be lowercase letters, numbers, and underscores only (e.g. architecture_design)."
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: cleanTitle,
          slug: cleanSlug,
          sort_order: Number.isFinite(sortOrder) ? sortOrder : categories.length + 1,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to create category.");
      }

      onCategoryCreated(data.category);
      setTitle("");
      setSlug("");
      setSlugEdited(false);
      setSortOrder(categories.length + 2);
      setSuccess(`Created "${data.category.title}".`);
      setExpandedSlug(data.category.slug);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create category.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_360px] items-start">
      {/* Category Directory List */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-chillax text-lg font-medium text-white">
              Discipline Categories ({categories.length})
            </h2>
            <p className="text-xs text-zinc-500">
              Categories group projects in the public Projects directory.
            </p>
          </div>
        </div>

        <div className="divide-y divide-white/[0.06] overflow-hidden rounded-xl border border-white/[0.08] bg-[#0e0e12]">
          {categories.length === 0 ? (
            <div className="p-8 text-center text-xs text-zinc-500">
              No categories found.
            </div>
          ) : (
            categories.map((cat, idx) => {
              const catProjects = projects.filter(
                (p) => p.category_slug === cat.slug
              );
              const isExpanded = expandedSlug === cat.slug;
              return (
                <div key={cat.slug}>
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedSlug(isExpanded ? null : cat.slug)
                    }
                    className="flex w-full items-center justify-between gap-4 px-4 py-3.5 text-left transition-colors hover:bg-white/[0.02]"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {isExpanded ? (
                        <ChevronDown className="h-4 w-4 text-zinc-500 shrink-0" />
                      ) : (
                        <ChevronRight className="h-4 w-4 text-zinc-500 shrink-0" />
                      )}
                      <span className="font-mono text-xs text-zinc-500 shrink-0">
                        {String(idx + 1).padStart(2, "0")}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-white">
                          {cat.title}
                        </p>
                        <p className="truncate text-xs font-mono text-zinc-500">
                          {cat.slug}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-4 shrink-0 text-xs text-zinc-400">
                      <span className="tabular-nums">
                        {catProjects.length}{" "}
                        {catProjects.length === 1 ? "project" : "projects"}
                      </span>
                      <span className="rounded border border-white/[0.08] bg-[#141418] px-2 py-0.5 text-[11px] tabular-nums text-zinc-400">
                        Order #{cat.sort_order}
                      </span>
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="border-t border-white/[0.05] bg-[#09090b] px-4 py-3">
                      {catProjects.length === 0 ? (
                        <p className="text-xs text-zinc-500 py-1">
                          No projects assigned to this category yet.
                        </p>
                      ) : (
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          {catProjects.map((proj) => (
                            <button
                              key={proj.id}
                              type="button"
                              onClick={() => onEditProject(proj)}
                              className="flex items-center justify-between gap-3 rounded-lg border border-white/[0.07] bg-[#111115] p-2.5 text-left transition-colors hover:border-white/[0.18]"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <div className="h-8 w-11 shrink-0 overflow-hidden rounded bg-zinc-900">
                                  {proj.cover ? (
                                    <img
                                      src={proj.cover}
                                      alt=""
                                      className="h-full w-full object-cover"
                                    />
                                  ) : null}
                                </div>
                                <div className="min-w-0">
                                  <p className="truncate text-xs font-medium text-zinc-100">
                                    {proj.title}
                                  </p>
                                  <p className="text-[11px] text-zinc-500">
                                    {proj.published ? "Published" : "Draft"} · #
                                    {proj.sort_order}
                                  </p>
                                </div>
                              </div>
                              <Pencil className="h-3.5 w-3.5 text-zinc-500 shrink-0" />
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Create Category Panel */}
      <form
        onSubmit={handleCreate}
        className="rounded-xl border border-white/[0.08] bg-[#0e0e12] p-5 space-y-4"
      >
        <div>
          <p className="text-[11px] uppercase tracking-[0.16em] text-zinc-500">
            New Discipline
          </p>
          <h3 className="mt-1 font-chillax text-lg font-medium text-white">
            Create Category
          </h3>
        </div>

        {error && (
          <div className="flex items-start gap-2 rounded-lg border border-red-500/25 bg-red-500/10 p-3 text-xs text-red-300">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="flex items-center gap-2 rounded-lg border border-emerald-500/25 bg-emerald-500/10 p-3 text-xs text-emerald-300">
            <Check className="h-4 w-4 shrink-0" />
            <span>{success}</span>
          </div>
        )}

        <div className="space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-300">
              Category Title
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => handleTitleChange(e.target.value)}
              placeholder="e.g. Architecture Design"
              className="w-full rounded-lg border border-white/[0.08] bg-[#09090b] px-3 py-2 text-sm text-white placeholder-zinc-600 focus:border-white/[0.25] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-300">
              Slug (snake_case)
            </label>
            <input
              type="text"
              value={slug}
              onChange={(e) => {
                setSlugEdited(true);
                setSlug(e.target.value);
              }}
              placeholder="architecture_design"
              className="w-full rounded-lg border border-white/[0.08] bg-[#09090b] px-3 py-2 text-sm font-mono text-zinc-100 placeholder-zinc-600 focus:border-white/[0.25] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-300">
              Sort Order
            </label>
            <input
              type="number"
              min={0}
              value={sortOrder}
              onChange={(e) =>
                setSortOrder(Math.max(0, Number(e.target.value) || 0))
              }
              className="w-full rounded-lg border border-white/[0.08] bg-[#09090b] px-3 py-2 text-sm tabular-nums text-white focus:border-white/[0.25] focus:outline-none"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-white px-4 py-2.5 text-xs font-medium text-black transition-colors hover:bg-zinc-200 disabled:opacity-50"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>{submitting ? "Creating..." : "Create Category"}</span>
        </button>
      </form>
    </div>
  );
}
