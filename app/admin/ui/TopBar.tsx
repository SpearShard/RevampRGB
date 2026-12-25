"use client";
import React from "react";
import { Search, ExternalLink, Plus, Menu, ChevronRight } from "lucide-react";
import { ui } from "./tokens";
type Props = { breadcrumbs: string[]; isEditing: boolean; onOpenCommandPalette: () => void; onCreateProject: () => void; onOpenMobileMenu: () => void; };
export default function TopBar({ breadcrumbs, isEditing, onOpenCommandPalette, onCreateProject, onOpenMobileMenu }: Props) {
  return <header className="sticky top-0 z-30 flex h-[60px] items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-sm sm:px-6 lg:px-8">
    <div className="flex min-w-0 items-center gap-3">
      <button type="button" onClick={onOpenMobileMenu} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 md:hidden" aria-label="Open navigation"><Menu className="h-4 w-4"/></button>
      <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-2 truncate text-[13px]">
        <span className="hidden sm:inline text-slate-400">RGB Studio</span>
        {breadcrumbs.map((crumb,idx)=><React.Fragment key={`${crumb}-${idx}`}>{idx===0&&<ChevronRight className="hidden sm:block h-3.5 w-3.5 shrink-0 text-slate-300"/>}{idx>0&&<ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-300"/>}<span className={idx===breadcrumbs.length-1?"truncate font-semibold text-slate-900":"hidden sm:inline truncate text-slate-500"}>{crumb}</span></React.Fragment>)}
      </nav>
    </div>
    <div className="flex shrink-0 items-center gap-2">
      <button type="button" onClick={onOpenCommandPalette} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-[13px] text-slate-500 transition hover:bg-slate-50 hover:text-slate-800"><Search className="h-3.5 w-3.5"/><span className="hidden sm:inline">Search</span><kbd className="hidden md:inline-flex rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] text-slate-400">Ctrl K</kbd></button>
      <a href="/" target="_blank" rel="noopener noreferrer" className={`hidden sm:inline-flex ${ui.btnGhost}`}>Live site <ExternalLink className="h-3.5 w-3.5"/></a>
      {!isEditing&&<button type="button" onClick={onCreateProject} className={ui.btnPrimary}><Plus className="h-3.5 w-3.5"/><span>New project</span></button>}
    </div>
  </header>;
}
