"use client";

import React, { useState } from "react";
import { Plus, ChevronDown, ChevronRight, Pencil, AlertCircle, Check } from "lucide-react";
import type { Category, Project } from "./types";
import { slugifyCategory } from "./types";
import { ui } from "./tokens";

type Props = {
  categories: Category[];
  projects: Project[];
  onCategoryCreated: (category: Category) => void;\n  onCategoryUpdated: (category: Category) => void;\n  onCategoryDeleted: (slug: string) => void;
  onEditProject: (project: Project) => void;
  onCreateProject: (categorySlug: string) => void;
};

export default function CategoriesView({
  categories,
  projects,
  onCategoryCreated,
  onEditProject,
  onCreateProject,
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

  const updateCategory = async (cat: Category, changes: { title?: string; sort_order?: number }) => {
    setError(null); setSuccess(null);
    try {
      const res = await fetch("/api/admin/categories", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ slug: cat.slug, ...changes }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not update category.");
      onCategoryUpdated(data.category);
      setSuccess(`Updated "${data.category.title}".`);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not update category."); }
  };

  const reorderCategory = async (cat: Category, neighbor: Category) => {
    setError(null); setSuccess(null);
    const temporaryOrder = Math.max(0, ...categories.map((item) => item.sort_order)) + categories.length + 100;
    const patch = async (slug: string, sort_order: number) => {
      const res = await fetch("/api/admin/categories", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ slug, sort_order }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not reorder categories.");
      return data.category as Category;
    };
    try {
      await patch(cat.slug, temporaryOrder);
      const updatedNeighbor = await patch(neighbor.slug, cat.sort_order);
      const updatedCat = await patch(cat.slug, neighbor.sort_order);
      onCategoryUpdated(updatedNeighbor); onCategoryUpdated(updatedCat);
      setSuccess("Category order updated.");
    } catch (e) { setError(e instanceof Error ? e.message : "Could not reorder categories."); }
  };

  const renameCategory = async (cat: Category) => {
    const next = window.prompt("Rename category", cat.title);
    if (next === null || next.trim() === cat.title) return;
    await updateCategory(cat, { title: next.trim() });
  };

  const deleteCategory = async (cat: Category, count: number) => {
    if (count > 0) { setError("Move or delete the projects in this category before deleting it."); return; }
    if (!window.confirm(`Delete category "${cat.title}"? This cannot be undone.`)) return;
    try {
      const res = await fetch("/api/admin/categories?slug=" + encodeURIComponent(cat.slug), { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not delete category.");
      onCategoryDeleted(cat.slug); setSuccess(`Deleted "${cat.title}".`);
      if (expandedSlug === cat.slug) setExpandedSlug(null);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not delete category."); }
  };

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
    <div className="mx-auto max-w-6xl space-y-8">
      <div>
        <h1 className={ui.pageTitle}>Categories</h1>
        <p className="mt-1 text-sm text-[#9CA3AF]">
          Organize portfolio projects into discipline groups for the public directory.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_340px] items-start">
        {/* Category List */}
        <div className="divide-y divide-white/[0.06] overflow-hidden rounded-xl bg-[#15171B]">
          {categories.length === 0 ? (
            <div className="p-10 text-center text-[13px] text-[#6B7280]">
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
                    className="flex w-full items-center justify-between gap-4 px-4 py-3.5 text-left transition-colors hover:bg-[#1C1F24]"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {isExpanded ? (
                        <ChevronDown className="h-4 w-4 text-[#6B7280] shrink-0" />
                      ) : (
                        <ChevronRight className="h-4 w-4 text-[#6B7280] shrink-0" />
                      )}
                      <span className="text-xs tabular-nums text-[#6B7280] shrink-0 w-5">
                        {String(idx + 1).padStart(2, "0")}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-[#F2F4F7]">
                          {cat.title}
                        </p>
                        <p className="truncate text-xs text-[#6B7280]">
                          {cat.slug}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-4 shrink-0 text-xs text-[#9CA3AF]">
                      <span className="tabular-nums">
                        {catProjects.length}{" "}
                        {catProjects.length === 1 ? "project" : "projects"}
                      </span>
                      <span className="tabular-nums text-[#6B7280]">
                        #{cat.sort_order}
                      </span>
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="border-t border-white/[0.06] bg-[#101215] px-4 py-3 space-y-3">
                      <div className="flex items-center justify-between gap-3">
                        <p className="text-[13px] text-[#9CA3AF]">Projects in {cat.title}</p>
                        <button type="button" onClick={() => onCreateProject(cat.slug)} className="inline-flex items-center gap-1.5 rounded-lg bg-[#F2F4F7] px-3 py-1.5 text-xs font-medium text-[#101215] transition-colors hover:bg-white">
                          <Plus className="h-3.5 w-3.5" /> Add project
                        </button>
                      </div>
                      {catProjects.length === 0 ? (
                        <p className="py-1 text-[13px] text-[#6B7280]">No projects assigned to this category yet.</p>
                      ) : (
                        <div className="divide-y divide-white/[0.05]">
                          {catProjects.map((proj) => (
                            <button
                              key={proj.id}
                              type="button"
                              onClick={() => onEditProject(proj)}
                              className="flex w-full items-center justify-between gap-3 py-2.5 px-2 rounded-lg text-left transition-colors hover:bg-[#15171B]"
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <div className="h-8 w-12 shrink-0 overflow-hidden rounded bg-[#0B0C0E]">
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
                                  <p className="text-xs text-[#6B7280]">
                                    {proj.published ? "Published" : "Draft"} · #{proj.sort_order}
                                  </p>
                                </div>
                              </div>
                              <Pencil className="h-3.5 w-3.5 text-[#6B7280] shrink-0" />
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

        {/* Create Category Form */}
        <form
          onSubmit={handleCreate}
          className="rounded-xl bg-[#15171B] p-6 space-y-5"
        >
          <div>
            <h2 className={ui.sectionTitle}>Add category</h2>
            <p className="mt-1 text-[13px] text-[#9CA3AF]">
              Create a new discipline group for projects.
            </p>
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-lg bg-red-500/10 px-3 py-2.5 text-[13px] text-red-300 ring-1 ring-inset ring-red-500/20">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="flex items-center gap-2 rounded-lg bg-emerald-500/10 px-3 py-2.5 text-[13px] text-emerald-300 ring-1 ring-inset ring-emerald-500/20">
              <Check className="h-4 w-4 shrink-0" />
              <span>{success}</span>
            </div>
          )}

          <div className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="cat-title" className={ui.label}>
                Title
              </label>
              <input
                id="cat-title"
                type="text"
                value={title}
                onChange={(e) => handleTitleChange(e.target.value)}
                placeholder="e.g. Spatial Design"
                className={ui.input}
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="cat-slug" className={ui.label}>
                Slug
              </label>
              <input
                id="cat-slug"
                type="text"
                value={slug}
                onChange={(e) => {
                  setSlugEdited(true);
                  setSlug(e.target.value);
                }}
                placeholder="spatial_design"
                className={ui.input}
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="cat-order" className={ui.label}>
                Sort Order
              </label>
              <input
                id="cat-order"
                type="number"
                min={0}
                value={sortOrder}
                onChange={(e) => setSortOrder(Number(e.target.value) || 0)}
                className={ui.input}
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className={`${ui.btnPrimary} w-full`}
          >
            <Plus className="h-4 w-4" />
            <span>{submitting ? "Creating…" : "Create category"}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
