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
  onSignOut: () => void;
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
  onSignOut,
}: Props) {
  const workspaceItems: Array<{
    id: WorkspaceNav;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    count?: number;
  }> = [
    { id: "overview", label: "Overview", icon: LayoutGrid },
    { id: "projects", label: "Projects", icon: FolderKanban, count: projectCount },
    { id: "categories", label: "Categories", icon: Tags, count: categoryCount },
    { id: "media", label: "Media", icon: Images },
  ];

  const systemItems: Array<{
    id: WorkspaceNav;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [{ id: "storage", label: "Storage", icon: HardDrive }];

  return (
    <aside
      className={`hidden md:flex md:sticky md:top-0 md:h-screen flex-col shrink-0 border-r border-white/[0.07] bg-[#0E0E11] transition-[width] duration-200 ease-in ${
        collapsed ? "w-[64px]" : "w-[228px]"
      }`}
    >
      {/* Brand Header */}
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-white/[0.07] px-3.5">
        <div
          className={`flex items-center overflow-hidden ${
            collapsed ? "justify-center w-full" : ""
          }`}
        >
          <img
            src="/logo.svg"
            alt="RGB Design Studio"
            className="h-5 w-auto shrink-0 opacity-95"
          />
        </div>
        {!collapsed && (
          <button
            type="button"
            onClick={onToggleCollapse}
            title="Collapse sidebar"
            aria-label="Collapse sidebar"
            className="rounded-md p-1.5 text-[#71717A] transition-colors duration-150 ease-in hover:bg-white/[0.06] hover:text-[#FAFAFA]"
          >
            <PanelLeftClose className="h-4 w-4" />
          </button>
        )}
      </div>

      {collapsed && (
        <div className="flex shrink-0 justify-center border-b border-white/[0.07] py-2">
          <button
            type="button"
            onClick={onToggleCollapse}
            title="Expand sidebar"
            aria-label="Expand sidebar"
            className="rounded-md p-1.5 text-[#71717A] transition-colors duration-150 ease-in hover:bg-white/[0.06] hover:text-[#FAFAFA]"
          >
            <PanelLeftOpen className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Navigation */}
      <div className="flex-1 overflow-y-auto px-2.5 py-4 space-y-6">
        <div>
          {!collapsed && (
            <p className="mb-1.5 px-2.5 text-[11px] font-medium uppercase tracking-[0.08em] text-[#71717A]">
              Workspace
            </p>
          )}
          <nav className="space-y-0.5" aria-label="Workspace navigation">
            {workspaceItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeNav === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  title={collapsed ? item.label : undefined}
                  onClick={() => onSelectNav(item.id)}
                  className={`group flex w-full items-center rounded-lg px-2.5 py-2 text-[13px] transition-colors duration-150 ease-in ${
                    collapsed ? "justify-center" : "justify-between"
                  } ${
                    isActive
                      ? "bg-[#18181B] text-[#FAFAFA] font-medium"
                      : "text-[#A1A1AA] hover:bg-white/[0.04] hover:text-[#E4E4E7]"
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon
                      className={`h-4 w-4 shrink-0 transition-colors duration-150 ease-in ${
                        isActive
                          ? "text-[#FAFAFA]"
                          : "text-[#71717A] group-hover:text-[#A1A1AA]"
                      }`}
                    />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </span>
                  {!collapsed && typeof item.count === "number" && (
                    <span className="text-xs tabular-nums text-[#71717A]">
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div>
          {!collapsed && (
            <p className="mb-1.5 px-2.5 text-[11px] font-medium uppercase tracking-[0.08em] text-[#71717A]">
              System
            </p>
          )}
          <nav className="space-y-0.5" aria-label="System navigation">
            {systemItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeNav === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  title={collapsed ? item.label : undefined}
                  onClick={() => onSelectNav(item.id)}
                  className={`group flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] transition-colors duration-150 ease-in ${
                    collapsed ? "justify-center" : ""
                  } ${
                    isActive
                      ? "bg-[#18181B] text-[#FAFAFA] font-medium"
                      : "text-[#A1A1AA] hover:bg-white/[0.04] hover:text-[#E4E4E7]"
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 shrink-0 transition-colors duration-150 ease-in ${
                      isActive
                        ? "text-[#FAFAFA]"
                        : "text-[#71717A] group-hover:text-[#A1A1AA]"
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
      <div className="shrink-0 border-t border-white/[0.07] p-2.5 space-y-1">
        {!collapsed && (
          <div className="px-2.5 py-1.5">
            <p className="truncate text-[13px] font-medium text-[#E4E4E7]">
              {email || "Studio Member"}
            </p>
            <p className="text-[11px] capitalize text-[#71717A]">
              {role} access
            </p>
          </div>
        )}
        <button
          type="button"
          onClick={onSignOut}
          title={collapsed ? "Sign out" : undefined}
          className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] text-[#A1A1AA] transition-colors duration-150 ease-in hover:bg-white/[0.04] hover:text-[#FAFAFA] ${
            collapsed ? "justify-center" : ""
          }`}
        >
          <LogOut className="h-4 w-4 shrink-0 text-[#71717A]" />
          {!collapsed && <span>Sign out</span>}
        </button>
      </div>
    </aside>
  );
}
