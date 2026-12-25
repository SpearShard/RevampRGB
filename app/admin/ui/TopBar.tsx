"use client";

import React from "react";
import {
  Search,
  ExternalLink,
  Plus,
  Menu,
  ChevronRight,
} from "lucide-react";
import { ui } from "./tokens";

type Props = {
  breadcrumbs: string[];
  isEditing: boolean;
  onOpenCommandPalette: () => void;
  onCreateProject: () => void;
  onOpenMobileMenu: () => void;
};

export default function TopBar({
  breadcrumbs,
  isEditing,
  onOpenCommandPalette,
  onCreateProject,
  onOpenMobileMenu,
}: Props) {
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-white/[0.07] bg-[#09090B]/90 backdrop-blur-md px-4 sm:px-6 lg:px-8">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="rounded-lg p-2 text-[#A1A1AA] hover:bg-white/[0.06] hover:text-[#FAFAFA] md:hidden"
          aria-label="Open navigation"
        >
          <Menu className="h-4 w-4" />
        </button>

        <nav
          aria-label="Breadcrumb"
          className="flex items-center gap-1.5 text-[13px] min-w-0 truncate"
        >
          {breadcrumbs.map((crumb, idx) => {
            const isLast = idx === breadcrumbs.length - 1;
            return (
              <React.Fragment key={`${crumb}-${idx}`}>
                {idx > 0 && (
                  <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#52525B]" />
                )}
                <span
                  className={
                    isLast
                      ? "truncate font-medium text-[#FAFAFA]"
                      : "hidden sm:inline truncate text-[#71717A]"
                  }
                >
                  {crumb}
                </span>
              </React.Fragment>
            );
          })}
        </nav>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onOpenCommandPalette}
          className="inline-flex items-center gap-2 rounded-lg bg-[#121215] px-3 py-1.5 text-[13px] text-[#A1A1AA] ring-1 ring-inset ring-white/[0.08] transition-colors hover:bg-[#18181B] hover:text-[#FAFAFA]"
        >
          <Search className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Search</span>
          <kbd className="hidden md:inline-flex items-center rounded bg-white/[0.06] px-1.5 py-0.5 text-[11px] text-[#A1A1AA]">
            ⌘K
          </kbd>
        </button>

        <a
          href="/"
          target="_blank"
          rel="noopener noreferrer"
          className={`hidden sm:inline-flex ${ui.btnGhost}`}
        >
          <span>Live site</span>
          <ExternalLink className="h-3.5 w-3.5" />
        </a>

        {!isEditing && (
          <button
            type="button"
            onClick={onCreateProject}
            className={ui.btnPrimary}
          >
            <Plus className="h-3.5 w-3.5" />
            <span>New project</span>
          </button>
        )}
      </div>
    </header>
  );
}
