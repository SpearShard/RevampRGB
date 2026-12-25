"use client";

import React from "react";
import { LayoutGrid, FolderKanban, Tags, Images, HardDrive, LogOut, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import type { AdminRole, WorkspaceNav } from "./types";

type Props = {
  activeNav: WorkspaceNav; onSelectNav: (nav: WorkspaceNav) => void;
  collapsed: boolean; onToggleCollapse: () => void; email: string; role: AdminRole;
  projectCount: number; categoryCount: number; onSignOut: () => void;
};

export default function Sidebar({ activeNav, onSelectNav, collapsed, onToggleCollapse, email, role, projectCount, categoryCount, onSignOut }: Props) {
  const workspaceItems = [
    { id: "overview" as WorkspaceNav, label: "Overview", icon: LayoutGrid },
    { id: "projects" as WorkspaceNav, label: "Projects", icon: FolderKanban, count: projectCount },
    { id: "categories" as WorkspaceNav, label: "Categories", icon: Tags, count: categoryCount },
    { id: "media" as WorkspaceNav, label: "Media library", icon: Images },
  ];
  const systemItems = [{ id: "storage" as WorkspaceNav, label: "Storage", icon: HardDrive }];
  const navItem = (item: typeof workspaceItems[number] | typeof systemItems[number]) => {
    const Icon = item.icon, active = activeNav === item.id;
    return <button key={item.id} type="button" title={collapsed ? item.label : undefined} onClick={() => onSelectNav(item.id)}
      className={`group flex w-full items-center rounded-lg px-3 py-2.5 text-[13px] transition-colors ${collapsed ? "justify-center" : "gap-3"} ${active ? "bg-slate-100 text-slate-900 font-semibold" : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"}`}>
      <Icon className={`h-[17px] w-[17px] shrink-0 ${active ? "text-slate-800" : "text-slate-400 group-hover:text-slate-600"}`} />
      {!collapsed && <><span className="flex-1 text-left">{item.label}</span>{("count" in item && typeof item.count === "number") && <span className={`text-xs tabular-nums ${active ? "text-slate-600" : "text-slate-400"}`}>{item.count}</span>}</>}
    </button>;
  };
  return <aside className={`hidden md:flex md:sticky md:top-0 md:h-screen flex-col shrink-0 border-r border-slate-200 bg-white transition-[width] duration-200 ${collapsed ? "w-[68px]" : "w-[240px]"}`}>
    <div className="flex h-[60px] shrink-0 items-center justify-between border-b border-slate-100 px-4">
      <div className={`flex items-center ${collapsed ? "justify-center w-full" : "gap-2.5"}`}>
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-[11px] font-bold tracking-tight text-white">RGB</span>
        {!collapsed && <div><p className="text-[14px] font-semibold tracking-tight text-slate-900">RGB Studio</p><p className="text-[10px] font-medium tracking-[0.08em] text-slate-400">CONTENT WORKSPACE</p></div>}
      </div>
      {!collapsed && <button onClick={onToggleCollapse} title="Collapse sidebar" aria-label="Collapse sidebar" className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"><PanelLeftClose className="h-4 w-4"/></button>}
    </div>
    {collapsed && <div className="flex justify-center border-b border-slate-100 py-2"><button onClick={onToggleCollapse} title="Expand sidebar" aria-label="Expand sidebar" className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100"><PanelLeftOpen className="h-4 w-4"/></button></div>}
    <div className="flex-1 space-y-7 overflow-y-auto px-3 py-5">
      <section><p className={`mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400 ${collapsed ? "sr-only" : ""}`}>Workspace</p><nav className="space-y-1" aria-label="Workspace navigation">{workspaceItems.map(navItem)}</nav></section>
      <section><p className={`mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400 ${collapsed ? "sr-only" : ""}`}>Settings</p><nav className="space-y-1" aria-label="Settings navigation">{systemItems.map(navItem)}</nav></section>
    </div>
    <div className="shrink-0 border-t border-slate-100 p-3">
      {!collapsed && <div className="mb-2 flex items-center gap-2.5 rounded-lg px-2 py-2"><span className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-600">{(email || "S").slice(0,1).toUpperCase()}</span><div className="min-w-0"><p className="truncate text-xs font-medium text-slate-800">{email || "Studio Member"}</p><p className="text-[10px] capitalize text-slate-400">{role} access</p></div></div>}
      <button type="button" onClick={onSignOut} title={collapsed ? "Sign out" : undefined} className={`flex w-full items-center rounded-lg px-3 py-2 text-[13px] text-slate-500 hover:bg-slate-50 hover:text-slate-900 ${collapsed ? "justify-center" : "gap-3"}`}><LogOut className="h-4 w-4"/>{!collapsed && "Sign out"}</button>
    </div>
  </aside>;
}
