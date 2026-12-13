"use client";

import React from "react";
import {
  Search,
  ExternalLink,
  Plus,
  Menu,
  ChevronRight,
  LogOut,
} from "lucide-react";
import type { AdminRole, WorkspaceNav } from "./types";

type Props = {
  breadcrumbs: string[];
  title: string;
  email: string;
  role: AdminRole;
  isEditing: boolean;
  onOpenCommandPalette: () => void;
  onCreateProject: () => void;
  onOpenMobileMenu: () => void;
  onSelectNav: (nav: WorkspaceNav) => void;
};

export default function TopBar({
  breadcrumbs,
  title,
  email,
  role,
  isEditing,
  onOpenCommandPalette,
  onCreateProject,
  onOpenMobileMenu,
}: Props) {
  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-white/[0.07] bg-[#09090b]/90 backdrop-blur-md px-4 sm:px-6 lg:px-8">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="rounded-lg border border-white/[0.08] p-2 text-zinc-400 hover:text-white md:hidden"
          aria-label="Open navigation"
        >
          <Menu className="h-4 w-4" />
        </button>

        <div className="min-w-0">
          <div className="hidden sm:flex items-center gap-1.5 text-[11px] text-zinc-500">
            {breadcrumbs.map((crumb, idx) => (
              <React.Fragment key={`${crumb}-${idx}`}>
                {idx > 0 && <ChevronRight className="h-3 w-3 text-zinc-600" />}
                <span
                  className={
                    idx === breadcrumbs.length - 1
                      ? "text-zinc-300"
                      : "text-zinc-500"
                  }
                >
                  {crumb}
                </span>
              </React.Fragment>
            ))}
          </div>
          <h1 className="font-chillax truncate text-base sm:text-lg font-medium tracking-tight text-white">
            {title}
          </h1>
        </div>
      </div>

      <div className="flex items-center gap-2.5 shrink-0">
        <button
          type="button"
          onClick={onOpenCommandPalette}
          className="flex items-center gap-2.5 rounded-lg border border-white/[0.08] bg-[#121216] px-3 py-1.5 text-xs text-zinc-400 transition-colors hover:border-white/[0.16] hover:text-zinc-200"
        >
          <Search className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Search</span>
          <kbd className="hidden md:inline-flex items-center rounded border border-white/[0.1] bg-white/[0.04] px-1.5 py-0.5 text-[10px] font-mono text-zinc-400">
            ⌘K
          </kbd>
        </button>

        <a
          href="/"
          target="_blank"
          rel="noopener noreferrer"
          className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#121216] px-3 py-1.5 text-xs text-zinc-300 transition-colors hover:border-white/[0.18] hover:text-white"
        >
          <span>Live Website</span>
          <ExternalLink className="h-3 w-3 text-zinc-400" />
        </a>

        {!isEditing && (
          <button
            type="button"
            onClick={onCreateProject}
            className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3.5 py-1.5 text-xs font-medium text-black transition-colors hover:bg-zinc-200"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>New Project</span>
          </button>
        )}

        <div className="hidden xl:flex items-center gap-2 border-l border-white/[0.08] pl-2.5">
          <div className="text-right">
            <p className="text-xs text-zinc-300 leading-tight max-w-[140px] truncate">
              {email || "Studio"}
            </p>
            <p className="text-[10px] uppercase tracking-[0.12em] text-zinc-500">
              {role}
            </p>
          </div>
          <form action="/api/admin/logout" method="POST">
            <button
              type="submit"
              title="Sign out"
              className="rounded-lg p-1.5 text-zinc-500 transition-colors hover:bg-white/[0.05] hover:text-white"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>
      </div>
    </header>
  );
}
