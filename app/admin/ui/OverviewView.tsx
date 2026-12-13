"use client";

import React from "react";
import {
  Plus,
  ArrowUpRight,
  FolderKanban,
  Tags,
  Images,
  HardDrive,
} from "lucide-react";
import type { Category, Project, WorkspaceNav } from "./types";
import { getPublicProjectUrl } from "./types";
import { ui } from "./tokens";

type Props = {
  projects: Project[];
  categories: Category[];
  loading: boolean;
  onCreateProject: () => void;
  onEditProject: (project: Project) => void;
  onNavigate: (nav: WorkspaceNav) => void;
};

export default function OverviewView({
  projects,
  categories,
  loading,
  onCreateProject,
  onEditProject,
  onNavigate,
}: Props) {
  const publishedCount = projects.filter((p) => p.published).length;
  const draftCount = projects.length - publishedCount;
  const recentProjects = projects.slice(0, 6);

  return (
    <div className="mx-auto max-w-6xl space-y-12">
      {/* Studio Header */}
      <section className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className={ui.pageTitle}>Studio Workspace</h1>
          <p className="mt-1.5 text-sm text-[#9CA3AF]">
            {loading
              ? "Loading studio catalog…"
              : `${projects.length} projects (${publishedCount} published, ${draftCount} drafts) across ${categories.length} disciplines.`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onCreateProject}
            className={ui.btnPrimary}
          >
            <Plus className="h-4 w-4" />
            <span>New project</span>
          </button>
          <a
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className={ui.btnTonal}
          >
            <span>Open live website</span>
            <ArrowUpRight className="h-4 w-4 text-[#9CA3AF]" />
          </a>
        </div>
      </section>

      {/* Main Content: Recent Projects + Disciplines */}
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_300px] items-start">
        {/* Recent Projects */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className={ui.sectionTitle}>Recent projects</h2>
            <button
              type="button"
              onClick={() => onNavigate("projects")}
              className="text-[13px] text-[#9CA3AF] transition-colors hover:text-[#F2F4F7]"
            >
              All projects →
            </button>
          </div>

          {loading ? (
            <div className="divide-y divide-white/[0.06] rounded-xl bg-[#15171B] overflow-hidden">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="flex items-center gap-4 px-4 py-3.5 animate-pulse">
                  <div className="h-10 w-14 rounded bg-white/[0.05]" />
                  <div className="flex-1 space-y-2">
                    <div className="h-3.5 w-48 rounded bg-white/[0.06]" />
                    <div className="h-3 w-28 rounded bg-white/[0.04]" />
                  </div>
                </div>
              ))}
            </div>
          ) : recentProjects.length === 0 ? (
            <div className="rounded-xl bg-[#15171B] p-10 text-center">
              <p className="text-sm text-[#E5E7EB]">No projects yet</p>
              <p className="mt-1 text-[13px] text-[#9CA3AF]">
                Create your first project to start publishing.
              </p>
              <button
                type="button"
                onClick={onCreateProject}
                className={`${ui.btnPrimary} mt-5`}
              >
                <Plus className="h-4 w-4" />
                <span>Create project</span>
              </button>
            </div>
          ) : (
            <div className="divide-y divide-white/[0.06] overflow-hidden rounded-xl bg-[#15171B]">
              {recentProjects.map((project) => {
                const liveUrl = getPublicProjectUrl(
                  project.category_slug,
                  project.dir
                );
                return (
                  <div
                    key={project.id}
                    className="group flex items-center justify-between gap-4 px-4 py-3 transition-colors hover:bg-[#1C1F24]"
                  >
                    <button
                      type="button"
                      onClick={() => onEditProject(project)}
                      className="flex min-w-0 flex-1 items-center gap-3.5 text-left"
                    >
                      <div className="h-11 w-16 shrink-0 overflow-hidden rounded-md bg-[#0B0C0E]">
                        {project.cover ? (
                          <img
                            src={project.cover}
                            alt=""
                            className="h-full w-full object-cover"
                          />
                        ) : null}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-[#F2F4F7]">
                          {project.title}
                        </p>
                        <p className="truncate text-[13px] text-[#9CA3AF]">
                          {project.categories?.title || project.category_slug}
                        </p>
                      </div>
                    </button>

                    <div className="flex items-center gap-4 shrink-0">
                      <span className="hidden sm:inline-flex items-center gap-1.5 text-xs text-[#9CA3AF]">
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            project.published ? "bg-emerald-400" : "bg-[#6B7280]"
                          }`}
                        />
                        {project.published ? "Published" : "Draft"}
                      </span>

                      {project.published && (
                        <a
                          href={liveUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="Open live page"
                          className="rounded-md p-1.5 text-[#6B7280] opacity-0 transition-all hover:bg-white/[0.06] hover:text-[#F2F4F7] group-hover:opacity-100 focus:opacity-100"
                        >
                          <ArrowUpRight className="h-4 w-4" />
                        </a>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Right Rail: Disciplines & Workspaces */}
        <aside className="space-y-8">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className={ui.sectionTitle}>Disciplines</h2>
              <button
                type="button"
                onClick={() => onNavigate("categories")}
                className="text-[13px] text-[#9CA3AF] transition-colors hover:text-[#F2F4F7]"
              >
                Manage
              </button>
            </div>

            <div className="divide-y divide-white/[0.06] overflow-hidden rounded-xl bg-[#15171B]">
              {categories.length === 0 ? (
                <p className="px-4 py-4 text-[13px] text-[#6B7280]">
                  No categories defined.
                </p>
              ) : (
                categories.map((cat) => {
                  const count = projects.filter(
                    (p) => p.category_slug === cat.slug
                  ).length;
                  return (
                    <button
                      key={cat.slug}
                      type="button"
                      onClick={() => onNavigate("categories")}
                      className="flex w-full items-center justify-between px-4 py-2.5 text-left text-[13px] transition-colors hover:bg-[#1C1F24]"
                    >
                      <span className="truncate text-[#E5E7EB]">
                        {cat.title}
                      </span>
                      <span className="text-xs tabular-nums text-[#6B7280]">
                        {count}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          <div className="space-y-3">
            <h2 className={ui.sectionTitle}>Workspaces</h2>
            <div className="space-y-1">
              {[
                { id: "projects" as const, label: "All Projects", icon: FolderKanban },
                { id: "categories" as const, label: "Categories", icon: Tags },
                { id: "media" as const, label: "Media Library", icon: Images },
                { id: "storage" as const, label: "Archive Storage", icon: HardDrive },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onNavigate(item.id)}
                    className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-[13px] text-[#9CA3AF] transition-colors hover:bg-[#15171B] hover:text-[#F2F4F7]"
                  >
                    <Icon className="h-4 w-4 text-[#6B7280]" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
