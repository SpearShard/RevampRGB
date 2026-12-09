"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowDownUp,
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  Clock3,
  FolderKanban,
  Image as ImageIcon,
  Layers3,
  LogOut,
  Plus,
  RefreshCw,
  Search,
  Settings2,
  SlidersHorizontal,
} from "lucide-react";

type Project = {
  id: number;
  title: string;
  category: string;
  category_title?: string;
  published: boolean;
  year?: number;
  client?: string;
};

type StatusFilter = "all" | "published" | "draft";

export default function ProjectsDashboard({
  email,
  role,
}: {
  email: string;
  role: string;
}) {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");

  async function loadProjects(isRefresh = false) {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/admin/projects", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load projects.");
      setProjects(data.projects || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load projects.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  useEffect(() => {
    void loadProjects();
  }, []);

  async function logout() {
    await fetch("/api/admin/logout", { method: "POST" });
    window.location.assign("/admin");
  }

  const categories = useMemo(
    () =>
      Array.from(
        new Set(projects.map((project) => project.category_title || project.category).filter(Boolean)),
      ).sort((a, b) => a.localeCompare(b)),
    [projects],
  );

  const filteredProjects = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return projects.filter((project) => {
      const category = project.category_title || project.category;
      const matchesQuery =
        !normalizedQuery ||
        [project.title, category, project.client || "", String(project.year || "")]
          .join(" ")
          .toLowerCase()
          .includes(normalizedQuery);
      const matchesCategory = categoryFilter === "all" || category === categoryFilter;
      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "published" ? project.published : !project.published);
      return matchesQuery && matchesCategory && matchesStatus;
    });
  }, [projects, query, categoryFilter, statusFilter]);

  const publishedCount = projects.filter((project) => project.published).length;
  const draftCount = projects.length - publishedCount;

  return (
    <main className="min-h-screen bg-[#08090a] text-[#f3f2ee] selection:bg-[#e7e3d9] selection:text-[#101112] lg:grid lg:grid-cols-[250px_minmax(0,1fr)]">
      <aside className="relative flex flex-col border-b border-white/10 bg-[#0d0e10] px-5 py-5 lg:sticky lg:top-0 lg:h-screen lg:border-b-0 lg:border-r lg:px-6 lg:py-7">
        <a href="/" className="group flex items-center gap-3" aria-label="RGB Design home">
          <span className="grid h-9 w-9 place-items-center rounded-full border border-white/20 text-[11px] font-bold tracking-[-0.08em]">
            RGB
          </span>
          <span className="flex flex-col">
            <span className="text-[13px] font-semibold tracking-[0.18em]">RGB DESIGN</span>
            <span className="mt-0.5 text-[9px] uppercase tracking-[0.2em] text-white/35">Studio CMS</span>
          </span>
        </a>

        <div className="mt-12">
          <p className="px-3 text-[9px] font-medium uppercase tracking-[0.24em] text-white/30">
            Workspace
          </p>
          <nav className="mt-3 space-y-1" aria-label="Admin navigation">
            <a
              href="/admin/projects"
              className="flex items-center gap-3 rounded-xl border border-white/[0.09] bg-white/[0.07] px-3.5 py-3 text-[12px] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]"
            >
              <FolderKanban size={15} strokeWidth={1.6} className="text-white/80" />
              <span>Projects</span>
              <span className="ml-auto font-mono text-[10px] text-white/40">{projects.length.toString().padStart(2, "0")}</span>
            </a>
            <div className="flex items-center gap-3 rounded-xl px-3.5 py-3 text-[12px] text-white/35" aria-disabled="true">
              <Layers3 size={15} strokeWidth={1.6} />
              <span>Categories</span>
              <span className="ml-auto text-[9px] uppercase tracking-[0.14em]">Soon</span>
            </div>
            <div className="flex items-center gap-3 rounded-xl px-3.5 py-3 text-[12px] text-white/35" aria-disabled="true">
              <ImageIcon size={15} strokeWidth={1.6} />
              <span>Media library</span>
              <span className="ml-auto text-[9px] uppercase tracking-[0.14em]">Soon</span>
            </div>
          </nav>
        </div>

        <div className="mt-10 border-t border-white/[0.08] pt-6">
          <p className="px-3 text-[9px] font-medium uppercase tracking-[0.24em] text-white/30">System</p>
          <div className="mt-3 flex items-center gap-3 px-3.5 py-3 text-[12px] text-white/35">
            <Settings2 size={15} strokeWidth={1.6} />
            <span>Settings</span>
            <span className="ml-auto text-[9px] uppercase tracking-[0.14em]">Soon</span>
          </div>
        </div>

        <div className="mt-10 hidden flex-1 lg:block" />
        <div className="mt-5 flex items-center gap-3 border-t border-white/[0.08] pt-5">
          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-white/15 bg-white/[0.05] text-[11px] font-medium uppercase text-white/70">
            {(email[0] || "R").toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[11px] text-white/80">{email}</p>
            <p className="mt-1 text-[9px] uppercase tracking-[0.17em] text-white/35">{role}</p>
          </div>
          <button
            onClick={logout}
            title="Sign out"
            aria-label="Sign out"
            className="grid h-8 w-8 place-items-center rounded-lg text-white/35 transition hover:bg-white/[0.07] hover:text-white"
          >
            <LogOut size={14} strokeWidth={1.7} />
          </button>
        </div>
      </aside>

      <section className="min-w-0">
        <header className="flex min-h-[68px] items-center justify-between border-b border-white/[0.08] px-5 sm:px-8 lg:px-12">
          <div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.19em] text-white/35">
            <span>Workspace</span><span className="text-white/15">/</span><span className="text-white/75">Projects</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden items-center gap-2 text-[9px] uppercase tracking-[0.17em] text-white/35 sm:flex">
              <span className="h-1.5 w-1.5 rounded-full bg-[#a7b99a]" /> Connected session
            </span>
            <a href="/" className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.14em] text-white/55 transition hover:text-white">
              View site <ArrowUpRight size={12} />
            </a>
          </div>
        </header>

        <div className="mx-auto w-full max-w-[1480px] px-5 pb-16 pt-9 sm:px-8 sm:pt-12 lg:px-12">
          <div className="flex flex-col justify-between gap-6 border-b border-white/[0.1] pb-8 md:flex-row md:items-end">
            <div>
              <p className="text-[9px] uppercase tracking-[0.25em] text-white/35">Portfolio management / 01</p>
              <h1 className="mt-4 text-[clamp(2.6rem,5vw,4.8rem)] font-medium leading-[0.92] tracking-[-0.075em]">
                Project library<span className="text-white/25">.</span>
              </h1>
              <p className="mt-4 max-w-lg text-[12px] leading-6 text-white/45">
                A considered space to keep your work organised, current and ready to be seen.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void loadProjects(true)}
                disabled={loading || refreshing}
                className="inline-flex h-10 items-center gap-2 rounded-full border border-white/15 px-4 text-[10px] uppercase tracking-[0.14em] text-white/65 transition hover:border-white/35 hover:text-white disabled:opacity-40"
              >
                <RefreshCw size={12} className={refreshing ? "animate-spin" : ""} />
                Refresh
              </button>
              <button
                type="button"
                disabled
                title="Project creation will be enabled when the new CMS data model is connected."
                className="inline-flex h-10 cursor-not-allowed items-center gap-2 rounded-full bg-[#eeece5] px-4 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#151515] opacity-80"
              >
                <Plus size={13} /> New project
              </button>
            </div>
          </div>

          <div className="mt-7 flex flex-wrap items-center gap-2 text-[9px] uppercase tracking-[0.16em] text-white/35">
            <span className="mr-2">Workspace status</span>
            <span className="inline-flex items-center gap-2 rounded-full border border-[#a7b99a]/20 bg-[#a7b99a]/[0.07] px-3 py-1.5 text-[#b8c9ac]">
              <CheckCircle2 size={11} /> Secure session
            </span>
            <span className="rounded-full border border-white/10 px-3 py-1.5">Read-only preview</span>
          </div>

          <div className="mt-8 grid gap-px overflow-hidden rounded-2xl border border-white/[0.09] bg-white/[0.09] sm:grid-cols-3">
            <Metric label="Total projects" value={loading ? "—" : projects.length.toString().padStart(2, "0")} note="In your portfolio" icon={<FolderKanban size={15} />} />
            <Metric label="Published" value={loading ? "—" : publishedCount.toString().padStart(2, "0")} note="Visible on the website" icon={<CheckCircle2 size={15} />} />
            <Metric label="Drafts" value={loading ? "—" : draftCount.toString().padStart(2, "0")} note="Not yet published" icon={<Clock3 size={15} />} />
          </div>

          <div className="mt-12 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="text-[9px] uppercase tracking-[0.22em] text-white/30">Your content</p>
              <h2 className="mt-2 text-2xl font-medium tracking-[-0.045em]">All projects <span className="ml-1 font-mono text-sm text-white/30">{filteredProjects.length}</span></h2>
            </div>
            <div className="flex flex-wrap gap-2">
              <label className="flex h-10 min-w-[220px] flex-1 items-center gap-2 rounded-full border border-white/10 bg-white/[0.025] px-4 sm:flex-none">
                <Search size={13} className="shrink-0 text-white/35" />
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search projects"
                  className="w-full bg-transparent text-[11px] text-white outline-none placeholder:text-white/30 sm:w-36"
                  aria-label="Search projects"
                />
              </label>
              <label className="relative flex h-10 items-center gap-2 rounded-full border border-white/10 bg-white/[0.025] px-4">
                <SlidersHorizontal size={12} className="text-white/35" />
                <select
                  value={categoryFilter}
                  onChange={(event) => setCategoryFilter(event.target.value)}
                  className="max-w-[145px] appearance-none bg-transparent pr-4 text-[10px] text-white/70 outline-none"
                  aria-label="Filter by category"
                >
                  <option value="all" className="bg-[#111214]">All categories</option>
                  {categories.map((category) => <option key={category} value={category} className="bg-[#111214]">{category}</option>)}
                </select>
                <ChevronDown size={11} className="pointer-events-none absolute right-3 text-white/35" />
              </label>
              <label className="relative flex h-10 items-center gap-2 rounded-full border border-white/10 bg-white/[0.025] px-4">
                <select
                  value={statusFilter}
                  onChange={(event) => setStatusFilter(event.target.value as StatusFilter)}
                  className="max-w-[120px] appearance-none bg-transparent pr-4 text-[10px] text-white/70 outline-none"
                  aria-label="Filter by status"
                >
                  <option value="all" className="bg-[#111214]">All status</option>
                  <option value="published" className="bg-[#111214]">Published</option>
                  <option value="draft" className="bg-[#111214]">Drafts</option>
                </select>
                <ChevronDown size={11} className="pointer-events-none absolute right-3 text-white/35" />
              </label>
            </div>
          </div>

          {error && (
            <div role="alert" className="mt-6 rounded-xl border border-[#df8b78]/25 bg-[#df8b78]/[0.07] px-4 py-3 text-[11px] text-[#e7a18f]">
              {error}
            </div>
          )}

          <div className="mt-5 overflow-hidden rounded-2xl border border-white/[0.09]">
            <div className="hidden grid-cols-[minmax(240px,1.8fr)_minmax(120px,1fr)_90px_110px] gap-4 border-b border-white/[0.08] bg-white/[0.025] px-6 py-3 text-[9px] uppercase tracking-[0.18em] text-white/30 md:grid">
              <span>Project</span><span>Category</span><span>Year</span><span className="text-right">Visibility</span>
            </div>
            {loading ? (
              <div className="space-y-0 divide-y divide-white/[0.07]">
                {[1, 2, 3, 4].map((item) => <div key={item} className="h-[76px] animate-pulse bg-white/[0.02]" />)}
              </div>
            ) : filteredProjects.length ? (
              <div className="divide-y divide-white/[0.07]">
                {filteredProjects.map((project, index) => (
                  <article key={project.id} className="grid gap-3 px-5 py-5 transition-colors hover:bg-white/[0.025] sm:px-6 md:grid-cols-[minmax(240px,1.8fr)_minmax(120px,1fr)_90px_110px] md:items-center md:gap-4">
                    <div className="flex min-w-0 items-center gap-4">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-white/[0.09] bg-white/[0.035] font-mono text-[10px] text-white/35">{String(index + 1).padStart(2, "0")}</span>
                      <div className="min-w-0">
                        <h3 className="truncate text-[13px] font-medium tracking-[-0.015em] text-white/90">{project.title}</h3>
                        <p className="mt-1 truncate text-[10px] text-white/35">{project.client || "Independent project"}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 pl-14 text-[11px] text-white/55 md:pl-0">
                      <span className="h-1 w-1 rounded-full bg-white/30" />
                      {project.category_title || project.category}
                    </div>
                    <div className="pl-14 font-mono text-[10px] text-white/40 md:pl-0">{project.year || "—"}</div>
                    <div className="flex items-center pl-14 md:justify-end md:pl-0">
                      <span className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[9px] uppercase tracking-[0.12em] ${project.published ? "border-[#a7b99a]/20 bg-[#a7b99a]/[0.06] text-[#b8c9ac]" : "border-[#d7b17d]/20 bg-[#d7b17d]/[0.06] text-[#d7b17d]"}`}>
                        <span className={`h-1 w-1 rounded-full ${project.published ? "bg-[#a7b99a]" : "bg-[#d7b17d]"}`} />
                        {project.published ? "Published" : "Draft"}
                      </span>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="flex min-h-[220px] flex-col items-center justify-center px-6 text-center">
                <div className="grid h-11 w-11 place-items-center rounded-full border border-white/10 text-white/35"><Search size={16} /></div>
                <p className="mt-4 text-[13px] text-white/75">No projects match this view.</p>
                <p className="mt-1 text-[11px] text-white/35">Try a different search or clear your filters.</p>
                <button onClick={() => { setQuery(""); setCategoryFilter("all"); setStatusFilter("all"); }} className="mt-4 text-[10px] uppercase tracking-[0.15em] text-white/60 underline underline-offset-4 hover:text-white">Clear filters</button>
              </div>
            )}
          </div>

          <div className="mt-6 flex flex-col justify-between gap-2 text-[9px] uppercase tracking-[0.16em] text-white/25 sm:flex-row">
            <span>RGB Design Studio <span className="mx-1 text-white/10">/</span> Content workspace</span>
            <span className="inline-flex items-center gap-1.5"><ArrowDownUp size={10} /> Changes sync when editing is enabled</span>
          </div>
        </div>
      </section>
    </main>
  );
}

function Metric({
  label,
  value,
  note,
  icon,
}: {
  label: string;
  value: string;
  note: string;
  icon: React.ReactNode;
}) {
  return (
    <div className="bg-[#101113] p-5 sm:p-6">
      <div className="flex items-center justify-between text-white/35">
        <span className="text-[9px] uppercase tracking-[0.19em]">{label}</span>
        {icon}
      </div>
      <div className="mt-5 flex items-end justify-between">
        <span className="text-4xl font-medium leading-none tracking-[-0.07em]">{value}</span>
        <span className="pb-1 text-[10px] text-white/30">{note}</span>
      </div>
    </div>
  );
}
