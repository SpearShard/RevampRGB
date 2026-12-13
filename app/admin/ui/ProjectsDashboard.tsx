"use client";

import React, { useCallback, useEffect, useState } from "react";
import { X, LayoutGrid, FolderKanban, Tags, Images, HardDrive, LogOut } from "lucide-react";
import type { AdminRole, Category, Project, WorkspaceNav } from "./types";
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

  // Delete confirmation modal
  const [deleteTarget, setDeleteTarget] = useState<Project | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [projRes, catRes] = await Promise.all([
        fetch("/api/admin/projects", { cache: "no-store" }),
        fetch("/api/admin/categories", { cache: "no-store" }),
      ]);

      if (projRes.status === 401 || catRes.status === 401) {
        window.location.href = "/admin";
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
  }, []);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  // Cmd/Ctrl + K command launcher shortcut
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

  const handleCreateProject = () => {
    setActiveNav("projects");
    setEditingProject(null);
  };

  const handleEditProject = (project: Project) => {
    setActiveNav("projects");
    setEditingProject(project);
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

      setProjects((prev) => prev.filter((p) => p.id !== deleteTarget.id));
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

  const sectionMeta: Record<WorkspaceNav, { title: string; crumbs: string[] }> = {
    overview: { title: "Overview", crumbs: ["Studio CMS", "Overview"] },
    projects: { title: "Projects", crumbs: ["Studio CMS", "Projects"] },
    categories: { title: "Categories", crumbs: ["Studio CMS", "Categories"] },
    media: { title: "Media Library", crumbs: ["Studio CMS", "Media Library"] },
    storage: { title: "Storage", crumbs: ["Studio CMS", "Administration", "Storage"] },
  };

  const currentTitle = isEditing
    ? editingProject
      ? editingProject.title
      : "New Project"
    : sectionMeta[activeNav].title;

  const currentBreadcrumbs = isEditing
    ? [
        "Studio CMS",
        "Projects",
        editingProject ? editingProject.title : "New Project",
      ]
    : sectionMeta[activeNav].crumbs;

  return (
    <div className="min-h-screen bg-[#070709] text-zinc-100 flex">
      {/* Persistent Collapsible Sidebar (Desktop) */}
      <Sidebar
        activeNav={activeNav}
        onSelectNav={handleSelectNav}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        email={email}
        role={role}
        projectCount={projects.length}
        categoryCount={categories.length}
      />

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm md:hidden"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-64 flex-col border-r border-white/[0.08] bg-[#09090b] p-4"
          >
            <div className="flex items-center justify-between pb-4 border-b border-white/[0.06]">
              <div className="flex items-center gap-2.5">
                <img src="/logo.svg" alt="RGB" className="h-5 w-auto" />
                <span className="font-chillax text-sm font-medium text-white">
                  Studio CMS
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg p-1 text-zinc-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <nav className="mt-4 flex-1 space-y-1">
              {[
                { id: "overview" as const, label: "Overview", icon: LayoutGrid },
                { id: "projects" as const, label: "Projects", icon: FolderKanban },
                { id: "categories" as const, label: "Categories", icon: Tags },
                { id: "media" as const, label: "Media Library", icon: Images },
                { id: "storage" as const, label: "Storage", icon: HardDrive },
              ].map((item) => {
                const Icon = item.icon;
                const active = activeNav === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectNav(item.id)}
                    className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm ${
                      active
                        ? "bg-white/[0.08] text-white font-medium"
                        : "text-zinc-400 hover:text-white"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>

            <form
              action="/api/admin/logout"
              method="POST"
              className="border-t border-white/[0.06] pt-3"
            >
              <button
                type="submit"
                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-zinc-400 hover:text-white"
              >
                <LogOut className="h-4 w-4" />
                <span>Sign out</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar
          breadcrumbs={currentBreadcrumbs}
          title={currentTitle}
          email={email}
          role={role}
          isEditing={isEditing}
          onOpenCommandPalette={() => setCommandOpen(true)}
          onCreateProject={handleCreateProject}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onSelectNav={handleSelectNav}
        />

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 xl:px-10">
          {loadError && (
            <div className="mb-6 flex items-center justify-between gap-4 rounded-xl border border-red-500/25 bg-red-500/10 px-4 py-3 text-xs text-red-300">
              <span>{loadError}</span>
              <button
                type="button"
                onClick={() => void fetchData()}
                className="rounded border border-red-400/30 px-2.5 py-1 text-[11px] hover:bg-red-500/20"
              >
                Retry
              </button>
            </div>
          )}

          {isEditing ? (
            <ProjectEditor
              key={editingProject ? editingProject.id : "new-project"}
              project={editingProject}
              categories={categories}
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
              onCreateProject={handleCreateProject}
              onEditProject={handleEditProject}
              onNavigate={handleSelectNav}
            />
          ) : activeNav === "projects" ? (
            <ProjectsView
              projects={projects}
              categories={categories}
              loading={loading}
              onCreateProject={handleCreateProject}
              onEditProject={handleEditProject}
              onRequestDelete={(p) => setDeleteTarget(p)}
            />
          ) : activeNav === "categories" ? (
            <CategoriesView
              categories={categories}
              projects={projects}
              onCategoryCreated={handleCategoryCreated}
              onEditProject={handleEditProject}
            />
          ) : activeNav === "media" ? (
            <MediaLibraryView
              projects={projects}
              categories={categories}
              onEditProject={handleEditProject}
            />
          ) : (
            <div className="max-w-4xl">
              <DriveStoragePanel />
            </div>
          )}
        </main>
      </div>

      {/* Command Palette */}
      <CommandPalette
        open={commandOpen}
        onClose={() => setCommandOpen(false)}
        projects={projects}
        onSelectNav={handleSelectNav}
        onCreateProject={handleCreateProject}
        onEditProject={handleEditProject}
      />

      {/* Custom Delete Confirmation Modal */}
      <ConfirmModal
        open={Boolean(deleteTarget)}
        title={`Delete "${deleteTarget?.title || "project"}"?`}
        description="This permanently removes the project from the CMS database and the live portfolio. Media files hosted externally will not be deleted."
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
