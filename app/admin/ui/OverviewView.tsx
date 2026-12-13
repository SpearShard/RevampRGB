"use client";

import React from "react";
import {
  Plus,
  Tags,
  ExternalLink,
  HardDrive,
  ArrowUpRight,
  Pencil,
} from "lucide-react";
import type { Category, Project, WorkspaceNav } from "./types";
import { getPublicProjectUrl } from "./types";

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
  const totalProjects = projects.length;
  const publishedCount = projects.filter((p) => p.published).length;
  const draftCount = totalProjects - publishedCount;
  const totalCategories = categories.length;

  const recentProjects = projects.slice(0, 6);

  const stats = [
    {
      label: "Total Projects",
      value: totalProjects,
      detail: "Across all disciplines",
    },
    {
      label: "Published",
      value: publishedCount,
      detail: "Live on portfolio",
    },
    {
      label: "Drafts",
      value: draftCount,
      detail: "Hidden from public",
    },
    {
      label: "Categories",
      value: totalCategories,
      detail: "Active directory groups",
    },
  ];

  return (
    <div className="space-y-10">
      {/* Studio Intro & Quick Actions */}
      <section className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-xl">
          <p className="text-[11px] uppercase tracking-[0.18em] text-zinc-500">
            Studio Overview
          </p>
          <h2 className="mt-1.5 font-chillax text-2xl sm:text-3xl font-medium tracking-tight text-white">
            Publishing Workspace
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-zinc-400">
            Manage portfolio projects, editorial photography, specifications, and
            discipline categories with live website reference mapping.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onCreateProject}
            className="inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2 text-xs font-medium text-black transition-colors hover:bg-zinc-200"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Create Project</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate("categories")}
            className="inline-flex items-center gap-2 rounded-lg border border-white/[0.1] bg-[#121216] px-3.5 py-2 text-xs text-zinc-200 transition-colors hover:border-white/[0.2] hover:text-white"
          >
            <Tags className="h-3.5 w-3.5 text-zinc-400" />
            <span>Manage Categories</span>
          </button>
          <a
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-lg border border-white/[0.1] bg-[#121216] px-3.5 py-2 text-xs text-zinc-200 transition-colors hover:border-white/[0.2] hover:text-white"
          >
            <ExternalLink className="h-3.5 w-3.5 text-zinc-400" />
            <span>Open Live Website</span>
          </a>
          <button
            type="button"
            onClick={() => onNavigate("storage")}
            className="inline-flex items-center gap-2 rounded-lg border border-white/[0.1] bg-[#121216] px-3.5 py-2 text-xs text-zinc-200 transition-colors hover:border-white/[0.2] hover:text-white"
          >
            <HardDrive className="h-3.5 w-3.5 text-zinc-400" />
            <span>Media Storage</span>
          </button>
        </div>
      </section>

      {/* Real Database Metrics */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stats.map((item) => (
          <div
            key={item.label}
            className="rounded-xl border border-white/[0.08] bg-[#0e0e12] p-5 transition-colors hover:border-white/[0.14]"
          >
            <p className="text-xs text-zinc-400">{item.label}</p>
            <p className="mt-2 font-chillax text-3xl font-medium tabular-nums text-white">
              {loading ? "—" : item.value}
            </p>
            <p className="mt-1 text-[11px] text-zinc-500">{item.detail}</p>
          </div>
        ))}
      </section>

      {/* Visual Recent Projects */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-chillax text-lg font-medium text-white">
              Portfolio Projects
            </h3>
            <p className="text-xs text-zinc-500">
              Select a project to edit its content, media, and website mapping.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate("projects")}
            className="text-xs text-zinc-400 transition-colors hover:text-white"
          >
            View all projects →
          </button>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="overflow-hidden rounded-xl border border-white/[0.06] bg-[#0e0e12] animate-pulse"
              >
                <div className="aspect-[16/10] bg-white/[0.04]" />
                <div className="p-4 space-y-2">
                  <div className="h-4 w-2/3 rounded bg-white/[0.06]" />
                  <div className="h-3 w-1/3 rounded bg-white/[0.04]" />
                </div>
              </div>
            ))}
          </div>
        ) : recentProjects.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/[0.1] bg-[#0c0c10] p-10 text-center">
            <p className="text-sm text-zinc-300">No projects in the studio yet.</p>
            <p className="mt-1 text-xs text-zinc-500">
              Create your first project to begin publishing.
            </p>
            <button
              type="button"
              onClick={onCreateProject}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-white px-4 py-2 text-xs font-medium text-black hover:bg-zinc-200"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Create Project</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {recentProjects.map((project) => {
              const liveUrl = getPublicProjectUrl(
                project.category_slug,
                project.dir
              );
              return (
                <div
                  key={project.id}
                  className="group overflow-hidden rounded-xl border border-white/[0.08] bg-[#0e0e12] transition-all duration-200 hover:border-white/[0.18]"
                >
                  <button
                    type="button"
                    onClick={() => onEditProject(project)}
                    className="relative block aspect-[16/10] w-full overflow-hidden bg-zinc-950 text-left"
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

                  <div className="flex items-center justify-between gap-3 p-4">
                    <div className="min-w-0">
                      <h4 className="truncate text-sm font-medium text-zinc-100">
                        {project.title}
                      </h4>
                      <p className="mt-0.5 truncate text-xs text-zinc-500">
                        {project.categories?.title || project.category_slug}
                      </p>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onEditProject(project)}
                        title="Edit project"
                        className="rounded-lg border border-white/[0.08] p-2 text-zinc-400 transition-colors hover:border-white/[0.2] hover:text-white"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      {project.published && (
                        <a
                          href={liveUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="View live page"
                          className="rounded-lg border border-white/[0.08] p-2 text-zinc-400 transition-colors hover:border-white/[0.2] hover:text-white"
                        >
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
