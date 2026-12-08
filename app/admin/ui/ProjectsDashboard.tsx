"use client";

import { useEffect, useState } from "react";

type Project = { id: number; title: string; category: string; category_title?: string; published: boolean; year?: number; client?: string };

export default function ProjectsDashboard({ email, role }: { email: string; role: string }) {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/admin/projects", { cache: "no-store" })
      .then(async response => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Could not load projects.");
        if (active) setProjects(data.projects || []);
      })
      .catch(err => { if (active) setError(err.message || "Could not load projects."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  async function logout() {
    await fetch("/api/admin/logout", { method: "POST" });
    window.location.assign("/admin");
  }

  const published = projects.filter(project => project.published).length;
  const drafts = projects.length - published;

  return (
    <main className="min-h-screen bg-[#f7f7f5] text-[#242520]">
      <header className="border-b border-[#e8e8e3] bg-white">
        <div className="mx-auto flex max-w-[1120px] items-center justify-between px-5 py-4 md:px-8">
          <a href="/" className="text-xl font-semibold tracking-[-0.07em]">rgb<span className="text-[#d47b5b]">.</span></a>
          <div className="flex items-center gap-4">
            <span className="hidden text-xs text-[#92928d] sm:inline">{email}</span>
            <button onClick={logout} className="text-xs text-[#777870] transition hover:text-[#242520]">Sign out</button>
          </div>
        </div>
      </header>
      <section className="mx-auto max-w-[1120px] px-5 py-12 md:px-8 md:py-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#92928d]">Workspace / {role}</p>
            <h1 className="mt-3 text-4xl font-medium tracking-[-0.06em]">Overview</h1>
            <p className="mt-2 text-sm text-[#85857f]">A quiet place to manage your work.</p>
          </div>
          <span className="rounded-full border border-[#e5e5df] bg-white px-3 py-1.5 text-[11px] text-[#777870]">Admin</span>
        </div>

        <div className="mt-10 grid grid-cols-3 divide-x divide-[#e8e8e3] rounded-lg border border-[#e8e8e3] bg-white">
          <div className="p-4 md:p-6"><p className="text-xs text-[#92928d]">All projects</p><p className="mt-2 text-3xl font-medium tracking-[-0.05em]">{loading ? "—" : projects.length}</p></div>
          <div className="p-4 md:p-6"><p className="text-xs text-[#92928d]">Published</p><p className="mt-2 text-3xl font-medium tracking-[-0.05em]">{loading ? "—" : published}</p></div>
          <div className="p-4 md:p-6"><p className="text-xs text-[#92928d]">Drafts</p><p className="mt-2 text-3xl font-medium tracking-[-0.05em]">{loading ? "—" : drafts}</p></div>
        </div>

        {error && <p role="alert" className="mt-6 text-sm text-[#b64d43]">{error}</p>}
        <div className="mt-12">
          <div className="flex items-center justify-between border-b border-[#e5e5df] pb-4">
            <h2 className="text-lg font-medium tracking-[-0.03em]">Projects</h2>
            <span className="text-xs text-[#92928d]">{loading ? "Loading…" : `${projects.length} entries`}</span>
          </div>
          {loading ? <p className="py-8 text-sm text-[#92928d]">Loading projects…</p> : projects.length ? (
            <div className="divide-y divide-[#eaeae5]">
              {projects.map(project => (
                <article key={project.id} className="flex items-center justify-between gap-4 py-5">
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-medium">{project.title}</h3>
                    <p className="mt-1 truncate text-xs text-[#92928d]">{project.category_title || project.category}{project.year ? ` · ${project.year}` : ""}{project.client ? ` · ${project.client}` : ""}</p>
                  </div>
                  <span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] ${project.published ? "bg-[#edf2eb] text-[#61775b]" : "bg-[#f3eee7] text-[#98744e]"}`}>{project.published ? "Published" : "Draft"}</span>
                </article>
              ))}
            </div>
          ) : <p className="py-8 text-sm text-[#92928d]">No projects found in the connected database.</p>}
        </div>
        <p className="mt-12 border-t border-[#e8e8e3] pt-5 text-xs leading-6 text-[#a09f98]">Project editing and publishing are not available yet. This overview is currently read-only.</p>
      </section>
    </main>
  );
}
