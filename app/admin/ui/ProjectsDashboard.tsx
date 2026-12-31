"use client";

import React, { useCallback, useState, useEffect } from "react";
import { X, LayoutGrid, FolderKanban, Tags, Images, HardDrive, LogOut } from "lucide-react";
import type { AdminRole, Category, Project, WorkspaceNav } from "./types";
import { slugifyCategory } from "./types";
import Sidebar from "./Sidebar";
import TopBar from "./TopBar";
import CommandPalette from "./CommandPalette";
import OverviewView from "./OverviewView";
import ProjectsView from "./ProjectsView";
import ProjectEditor from "./ProjectEditor";
import CategoriesView from "./CategoriesView";
import MediaLibraryView from "./MediaLibraryView";
import DriveStoragePanel from "./DriveStoragePanel";
import ConfirmModal from "./ConfirmModal";

type Props = {
  email: string;
  role: AdminRole;
};

export default function ProjectsDashboard({ email, role }: Props) {
  const [activeNav, setActiveNav] = useState<WorkspaceNav>("overview");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);

  const [projects, setProjects] = useState<Project[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Editor state: undefined = not editing, null = creating new, Project = editing existing
  const [editingProject, setEditingProject] = useState<Project | null | undefined>(
    undefined
  );
  const [editorSessionKey, setEditorSessionKey] = useState(0);
  const [newProjectCategorySlug, setNewProjectCategorySlug] = useState<string | undefined>(undefined);
  const [categoryChooserOpen, setCategoryChooserOpen] = useState(false);
  const [chosenCategorySlug, setChosenCategorySlug] = useState("");
  const [createCategoryMode, setCreateCategoryMode] = useState(false);
  const [newCategoryTitle, setNewCategoryTitle] = useState("");
  const [newCategorySlug, setNewCategorySlug] = useState("");
  const [categoryChooserError, setCategoryChooserError] = useState<string | null>(null);
  const [categoryChooserBusy, setCategoryChooserBusy] = useState(false);

  // Delete confirmation modal
  const [deleteTarget, setDeleteTarget] = useState<Project | null>(null);
  const [deleting, setDeleting] = useState(false);

  const handleSignOut = useCallback(async () => {
    try {
      await fetch("/api/admin/logout", { method: "POST" });
    } catch {
      // ignore
    }
    window.location.replace("/admin");
  }, []);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [projRes, catRes] = await Promise.all([
        fetch("/api/admin/projects", { cache: "no-store" }),
        fetch("/api/admin/categories", { cache: "no-store" }),
      ]);

      if (projRes.status === 401 || catRes.status === 401) {
        await handleSignOut();
        return;
      }

      const [projData, catData] = await Promise.all([
        projRes.json(),
        catRes.json(),
      ]);

      if (!projRes.ok) {
        throw new Error(projData.error || "Failed to load projects.");
      }
      if (!catRes.ok) {
        throw new Error(catData.error || "Failed to load categories.");
      }

      setProjects(projData.projects || []);
      setCategories(catData.categories || []);
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : "Failed to load studio data."
      );
    } finally {
      setLoading(false);
    }
  }, [handleSignOut]);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const handleSelectNav = (nav: WorkspaceNav) => {
    setEditingProject(undefined);
    setActiveNav(nav);
    setMobileMenuOpen(false);
  };

  const handleCreateProject = (categorySlug?: string) => {
    setActiveNav("projects");
    setNewProjectCategorySlug(categorySlug);
    setEditingProject(null);
    setEditorSessionKey((k) => k + 1);
  };

  const handleOpenGlobalCreate = () => {
    setChosenCategorySlug(categories[0]?.slug || "");
    setCreateCategoryMode(false);
    setNewCategoryTitle("");
    setNewCategorySlug("");
    setCategoryChooserError(null);
    setCategoryChooserOpen(true);
  };

  const handleContinueGlobalCreate = async () => {
    setCategoryChooserError(null);
    setCategoryChooserBusy(true);
    try {
      let categorySlug = chosenCategorySlug;
      if (createCategoryMode) {
        const title = newCategoryTitle.trim();
        const slug = newCategorySlug.trim().toLowerCase();
        if (!title || !/^[a-z0-9]+(?:_[a-z0-9]+)*$/.test(slug)) {
          throw new Error("Enter a category title and a valid lowercase underscore slug.");
        }
        const res = await fetch("/api/admin/categories", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title, slug, sort_order: categories.length + 1 }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to create category.");
        handleCategoryCreated(data.category);
        categorySlug = data.category.slug;
      } else if (!categorySlug) {
        throw new Error("Choose a category first.");
      }
      setCategoryChooserOpen(false);
      handleCreateProject(categorySlug);
    } catch (err) {
      setCategoryChooserError(err instanceof Error ? err.message : "Could not continue.");
    } finally {
      setCategoryChooserBusy(false);
    }
  };

  
  const handleTogglePublished = async (project: Project) => {
    setLoadError(null);
    const nextPublished = !project.published;
    try {
      const res = await fetch("/api/admin/projects", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: project.id,
          category_slug: project.category_slug,
          title: project.title,
          subtitle: project.subtitle || "",
          dir: project.dir,
          cover: project.cover,
          images: project.images || [],
          description: project.description || [],
          video: project.video || "",
          sort_order: project.sort_order,
          published: nextPublished,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Failed to update publication status.");
      }
      if (data.project) {
        setProjects((prev) =>
          prev.map((p) => (p.id === data.project.id ? data.project : p))
        );
      } else {
        setProjects((prev) =>
          prev.map((p) =>
            p.id === project.id ? { ...p, published: nextPublished } : p
          )
        );
      }
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : "Failed to update publication status."
      );
    }
  };

  const handleEditProject = (project: Project) => {
    setActiveNav("projects");
    setEditingProject(project);
    setEditorSessionKey((k) => k + 1);
  };

  const handleProjectSaved = (saved: Project) => {
    setProjects((prev) => {
      const exists = prev.some((p) => p.id === saved.id);
      const catTitle =
        categories.find((c) => c.slug === saved.category_slug)?.title ||
        saved.category_slug;
      const enriched: Project = {
        ...saved,
        categories: saved.categories || { title: catTitle },
      };
      if (exists) {
        return prev.map((p) => (p.id === saved.id ? enriched : p));
      }
      return [enriched, ...prev];
    });
    setEditingProject(saved);
  };

  const handleCategoryUpdated = (cat: Category) => {
    setCategories((prev) => prev.map((item) => item.slug === cat.slug ? cat : item).sort((a, b) => a.sort_order - b.sort_order));
  };

  const handleCategoryDeleted = (slug: string) => {
    setCategories((prev) => prev.filter((item) => item.slug !== slug));
  };

  const handleCategoryCreated = (cat: Category) => {
    setCategories((prev) =>
      [...prev, cat].sort((a, b) => a.sort_order - b.sort_order)
    );
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(
        `/api/admin/projects?id=${encodeURIComponent(deleteTarget.id)}`,
        { method: "DELETE" }
      );
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to delete project.");
      }

      // The project record is gone now. Remove its CMS-managed Cloudinary assets
      // only after the database deletion succeeds; the API also protects assets
      // that remain referenced by another project.
      const projectMedia = Array.from(new Set([deleteTarget.cover, ...(deleteTarget.images || [])]))
        .filter((url) => typeof url === "string" && url.startsWith("https://res.cloudinary.com/") && url.includes("/revamprgb/"));
      const cleanupResults = await Promise.allSettled(projectMedia.map((url) => fetch("/api/admin/cloudinary/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
      })));
      const cleanupFailed = cleanupResults.some((result) => result.status === "rejected" || (result.status === "fulfilled" && !result.value.ok));

      setProjects((prev) => prev.filter((p) => p.id !== deleteTarget.id));
      if (cleanupFailed) {
        setLoadError("Project deleted, but some Cloudinary media could not be cleaned up. Assets still used by other projects are intentionally retained.");
      }
      if (editingProject && editingProject.id === deleteTarget.id) {
        setEditingProject(undefined);
      }
      setDeleteTarget(null);
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : "Failed to delete project."
      );
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const isEditing = editingProject !== undefined;

  const sectionCrumbs: Record<WorkspaceNav, string[]> = {
    overview: ["Overview"],
    projects: ["Projects"],
    categories: ["Categories"],
    media: ["Media"],
    storage: ["Storage"],
  };

  const currentBreadcrumbs = isEditing
    ? [
        "Projects",
        editingProject ? editingProject.title : "New Project",
      ]
    : sectionCrumbs[activeNav];

  return (
    <div className="min-h-screen bg-[#0B0C0E] text-[#F2F4F7] flex">
      <Sidebar
        activeNav={activeNav}
        onSelectNav={handleSelectNav}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        email={email}
        role={role}
        projectCount={projects.length}
        categoryCount={categories.length}
        onSignOut={() => void handleSignOut()}
      />

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 z-50 bg-black/70 md:hidden cms-page-enter"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-64 flex-col border-r border-white/[0.07] bg-[#101215] p-4"
          >
            <div className="flex items-center justify-between pb-4 border-b border-white/[0.07]">
              <img src="/logo.svg" alt="RGB Design Studio" className="h-5 w-auto" />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation"
                className="rounded-md p-1.5 text-[#9CA3AF] transition-colors duration-150 ease-in hover:text-[#F2F4F7]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <nav className="mt-4 flex-1 space-y-1">
              {[
                { id: "overview" as const, label: "Overview", icon: LayoutGrid },
                { id: "projects" as const, label: "Projects", icon: FolderKanban },
                { id: "categories" as const, label: "Categories", icon: Tags },
                { id: "media" as const, label: "Media", icon: Images },
                { id: "storage" as const, label: "Storage", icon: HardDrive },
              ].map((item) => {
                const Icon = item.icon;
                const active = activeNav === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectNav(item.id)}
                    className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-[13px] transition-colors duration-150 ease-in ${
                      active
                        ? "bg-[#1C1F24] text-[#F2F4F7] font-medium"
                        : "text-[#9CA3AF] hover:text-[#F2F4F7]"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>

            <div className="border-t border-white/[0.07] pt-3">
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-[13px] text-[#9CA3AF] transition-colors duration-150 ease-in hover:text-[#F2F4F7]"
              >
                <LogOut className="h-4 w-4" />
                <span>Sign out</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {categoryChooserOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm" onClick={() => setCategoryChooserOpen(false)}>
          <section role="dialog" aria-modal="true" aria-labelledby="new-project-category-title" onClick={(e) => e.stopPropagation()} className="w-full max-w-md rounded-2xl border border-white/[0.08] bg-[#15171B] p-6 shadow-2xl">
            <div className="mb-5 flex items-start justify-between gap-4">
              <div><h2 id="new-project-category-title" className="text-lg font-semibold text-[#F2F4F7]">New project</h2><p className="mt-1 text-sm text-[#9CA3AF]">Choose where this project belongs.</p></div>
              <button type="button" aria-label="Close" onClick={() => setCategoryChooserOpen(false)} className="rounded-lg p-1.5 text-[#9CA3AF] hover:bg-white/[0.06] hover:text-white"><X className="h-4 w-4" /></button>
            </div>
            <div className="space-y-4">
              <label className="block text-xs font-medium uppercase tracking-wide text-[#9CA3AF]">Category
                <select value={createCategoryMode ? "__create__" : chosenCategorySlug} onChange={(e) => { const v=e.target.value; setCreateCategoryMode(v === "__create__"); if(v !== "__create__") setChosenCategorySlug(v); }} className="mt-2 w-full rounded-lg border border-white/[0.08] bg-[#101215] px-3 py-3 text-sm normal-case tracking-normal text-[#F2F4F7] outline-none focus:border-white/30">
                  {categories.map((cat) => <option key={cat.slug} value={cat.slug}>{cat.title}</option>)}
                  <option value="__create__">+ Create a new category…</option>
                </select>
              </label>
              {createCategoryMode && (
                <div className="space-y-3">
                  <label className="block text-xs font-medium uppercase tracking-wide text-[#9CA3AF]">Category title<input value={newCategoryTitle} onChange={(e) => { setNewCategoryTitle(e.target.value); setNewCategorySlug(slugifyCategory(e.target.value)); }} placeholder="e.g. Spatial Design" className="mt-2 w-full rounded-lg border border-white/[0.08] bg-[#101215] px-3 py-3 text-sm normal-case tracking-normal text-[#F2F4F7] outline-none focus:border-white/30" /></label>
                  <label className="block text-xs font-medium uppercase tracking-wide text-[#9CA3AF]">Slug<input value={newCategorySlug} onChange={(e) => setNewCategorySlug(e.target.value)} placeholder="spatial_design" className="mt-2 w-full rounded-lg border border-white/[0.08] bg-[#101215] px-3 py-3 text-sm normal-case tracking-normal text-[#F2F4F7] outline-none focus:border-white/30" /></label>
                </div>
              )}
              {categoryChooserError && <p className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-300">{categoryChooserError}</p>}
              <button type="button" disabled={categoryChooserBusy || (!createCategoryMode && !chosenCategorySlug)} onClick={() => void handleContinueGlobalCreate()} className="w-full rounded-lg bg-[#F2F4F7] px-4 py-3 text-sm font-medium text-[#101215] transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-50">{categoryChooserBusy ? "Creating…" : createCategoryMode ? "Create category & continue" : "Continue to project editor"}</button>
            </div>
          </section>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar
          breadcrumbs={currentBreadcrumbs}
          isEditing={isEditing}
          onOpenCommandPalette={() => setCommandOpen(true)}
          onCreateProject={handleOpenGlobalCreate}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />

        <main className={isEditing ? "flex-1 px-4 py-5 sm:px-6 lg:px-8" : "flex-1 px-4 py-8 sm:px-8 lg:px-12"}>
          {loadError && (
            <div className="mx-auto max-w-6xl mb-6 flex items-center justify-between gap-4 rounded-xl bg-red-500/10 px-4 py-3 text-[13px] text-red-300 ring-1 ring-inset ring-red-500/20">
              <span>{loadError}</span>
              <button
                type="button"
                onClick={() => void fetchData()}
                className="rounded-md bg-red-500/20 px-3 py-1 text-xs font-medium transition-colors duration-150 ease-in hover:bg-red-500/30"
              >
                Retry
              </button>
            </div>
          )}

          <div
            key={isEditing ? `editor-${editorSessionKey}` : `nav-${activeNav}`}
            className="cms-page-enter"
          >
            {isEditing ? (
              <ProjectEditor
                key={editorSessionKey}
                project={editingProject}
                categories={categories}
                initialCategorySlug={newProjectCategorySlug}
                role={role}
                onSaved={handleProjectSaved}
                onCancel={() => setEditingProject(undefined)}
                onRequestDelete={
                  editingProject ? (p) => setDeleteTarget(p) : undefined
                }
              />
            ) : activeNav === "overview" ? (
              <OverviewView
                projects={projects}
                categories={categories}
                loading={loading}
                onEditProject={handleEditProject}
                onNavigate={handleSelectNav}
              />
            ) : activeNav === "projects" ? (
              <ProjectsView
                projects={projects}
                categories={categories}
                loading={loading}
                onEditProject={handleEditProject}
                onRequestDelete={(p) => setDeleteTarget(p)}
                onTogglePublished={handleTogglePublished}
              />
            ) : activeNav === "categories" ? (
              <CategoriesView
                categories={categories}
                projects={projects}
                onCategoryCreated={handleCategoryCreated}
                onEditProject={handleEditProject}
                onCreateProject={handleCreateProject}
              />
            ) : activeNav === "media" ? (
              <MediaLibraryView
                projects={projects}
                categories={categories}
                onEditProject={handleEditProject}
              />
            ) : (
              <DriveStoragePanel />
            )}
          </div>
        </main>
      </div>

      <CommandPalette
        open={commandOpen}
        onClose={() => setCommandOpen(false)}
        projects={projects}
        onSelectNav={handleSelectNav}
        onCreateProject={handleCreateProject}
        onEditProject={handleEditProject}
      />

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title={`Delete "${deleteTarget?.title || "project"}"?`}
        description="This permanently removes the project from the CMS database and live portfolio. Unused CMS-managed Cloudinary media is cleaned up; assets still used by other projects are retained."
        confirmLabel="Delete project"
        cancelLabel="Cancel"
        destructive
        busy={deleting}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => {
          if (!deleting) setDeleteTarget(null);
        }}
      />
    </div>
  );
}
