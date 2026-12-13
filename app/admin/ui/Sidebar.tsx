"use client";

import React from "react";
import {
  LayoutGrid,
  FolderKanban,
  Tags,
  Images,
  HardDrive,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import type { AdminRole, WorkspaceNav } from "./types";

type Props = {
  activeNav: WorkspaceNav;
  onSelectNav: (nav: WorkspaceNav) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  email: string;
  role: AdminRole;
  projectCount: number;
  categoryCount: number;
};

export default function Sidebar({
  activeNav,
  onSelectNav,
  collapsed,
  onToggleCollapse,
  email,
  role,
  projectCount,
  categoryCount,
}: Props) {
  const workspaceItems: Array<{
    id: WorkspaceNav;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }> = [
    { id: "overview", label: "Overview", icon: LayoutGrid },
    {
      id: "projects",
      label: "Projects",
      icon: FolderKanban,
      badge: projectCount,
    },
    {
      id: "categories",
      label: "Categories",
      icon: Tags,
      badge: categoryCount,
    },
    { id: "media", label: "Media Library", icon: Images },
  ];

  const adminItems: Array<{
    id: WorkspaceNav;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [{ id: "storage", label: "Storage", icon: HardDrive }];

  return (
    <aside
      className={`hidden md:flex flex-col border-r border-white/[0.07] bg-[#09090b] transition-all duration-300 ease-out shrink-0 ${
        collapsed ? "w-[72px]" : "w-[248px]"
      }`}
    >
      {/* Brand Header */}
      <div className="flex h-16 items-center justify-between border-b border-white/[0.06] px-4">
        <div
          className={`flex items-center gap-3 overflow-hidden ${
            collapsed ? "justify-center w-full" : ""
          }`}
        >
          <img
            src="/logo.svg"
            alt="RGB Design Studio"
            className="h-6 w-auto shrink-0 opacity-95"
          />
          {!collapsed && (
            <div className="min-w-0">
              <p className="font-chillax text-sm font-medium tracking-tight text-white truncate">
                Studio CMS
              </p>
              <div className="flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-[#ff2433]" />
                <span className="h-1.5 w-1.5 rounded-full bg-[#1ff261]" />
                <span className="h-1.5 w-1.5 rounded-full bg-[#0056e6]" />
                <span className="ml-1 text-[10px] uppercase tracking-[0.14em] text-zinc-500">
                  {role}
                </span>
              </div>
            </div>
          )}
        </div>
        {!collapsed && (
          <button
            type="button"
            onClick={onToggleCollapse}
            title="Collapse sidebar"
            className="rounded-lg p-1.5 text-zinc-500 transition-colors hover:bg-white/[0.05] hover:text-zinc-200"
          >
            <PanelLeftClose className="h-4 w-4" />
          </button>
        )}
      </div>

      {collapsed && (
        <div className="flex justify-center border-b border-white/[0.06] py-2.5">
          <button
            type="button"
            onClick={onToggleCollapse}
            title="Expand sidebar"
            className="rounded-lg p-1.5 text-zinc-500 transition-colors hover:bg-white/[0.05] hover:text-zinc-200"
          >
            <PanelLeftOpen className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Navigation */}
      <div className="flex-1 overflow-y-auto px-3 py-5 space-y-6">
        <div>
          {!collapsed && (
            <p className="mb-2 px-2.5 text-[10px] font-medium uppercase tracking-[0.16em] text-zinc-500">
              Workspace
            </p>
          )}
          <nav className="space-y-1">
            {workspaceItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeNav === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  title={collapsed ? item.label : undefined}
                  onClick={() => onSelectNav(item.id)}
                  className={`group relative flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-sm transition-all duration-150 ${
                    collapsed ? "justify-center" : "justify-between"
                  } ${
                    isActive
                      ? "bg-white/[0.08] text-white font-medium"
                      : "text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Icon
                      className={`h-4 w-4 shrink-0 transition-colors ${
                        isActive ? "text-white" : "text-zinc-500 group-hover:text-zinc-300"
                      }`}
                    />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </div>
                  {!collapsed && typeof item.badge === "number" && (
                    <span className="rounded-md bg-white/[0.05] px-1.5 py-0.5 text-[11px] tabular-nums text-zinc-400">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div>
          {!collapsed && (
            <p className="mb-2 px-2.5 text-[10px] font-medium uppercase tracking-[0.16em] text-zinc-500">
              Administration
            </p>
          )}
          <nav className="space-y-1">
            {adminItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeNav === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  title={collapsed ? item.label : undefined}
                  onClick={() => onSelectNav(item.id)}
                  className={`group flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-sm transition-all duration-150 ${
                    collapsed ? "justify-center" : ""
                  } ${
                    isActive
                      ? "bg-white/[0.08] text-white font-medium"
                      : "text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200"
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      isActive ? "text-white" : "text-zinc-500 group-hover:text-zinc-300"
                    }`}
                  />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </button>
              );
            })}
          </nav>
        </div>
      </div>

      {/* Account Footer */}
      <div className="border-t border-white/[0.06] p-3">
        {!collapsed && (
          <div className="mb-2.5 rounded-lg border border-white/[0.06] bg-[#101014] px-3 py-2">
            <p className="truncate text-xs font-medium text-zinc-200">
              {email || "Studio Member"}
            </p>
            <p className="text-[11px] capitalize text-zinc-500">
              {role} access
            </p>
          </div>
        )}
        <form action="/api/admin/logout" method="POST">
          <button
            type="submit"
            title={collapsed ? "Sign out" : undefined}
            className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-zinc-400 transition-colors hover:bg-white/[0.05] hover:text-white ${
              collapsed ? "justify-center" : ""
            }`}
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {!collapsed && <span>Sign out</span>}
          </button>
        </form>
      </div>
    </aside>
  );
}
