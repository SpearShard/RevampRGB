"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, X } from "lucide-react";
import DriveStoragePanel from "./DriveStoragePanel";
import ProjectMediaEditor from "./ProjectMediaEditor";

type Project = {
  id: string;
  category_slug: string;
  title: string;
  subtitle: string;
  dir: string;
  cover: string;
  images: string[];
  description: string[];
  video: string | null;
  sort_order: number;
  published: boolean;
  categories?: { title?: string } | null;
};

type Category = { slug: string; title: string };
type ProjectForm = {
  category_slug: string;
  title: string;
  subtitle: string;
  dir: string;
  cover: string;
  images: string;
  description: string;
  video: string;
  sort_order: string;
  published: boolean;
};

function normalizeVideoUrl(value: string) {
  const raw = value.trim();
  if (!raw) return "";
  try {
    const url = new URL(raw);
    const host = url.hostname.replace(/^www\./, "").toLowerCase();
    if (host === "youtu.be") return `https://www.youtube-nocookie.com/embed/${url.pathname.split("/").filter(Boolean)[0] || ""}`;
    if (host.endsWith("youtube.com")) {
      const id = url.searchParams.get("v") || url.pathname.match(/\/(?:shorts|embed|live)\/([^/?]+)/)?.[1];
      return id ? `https://www.youtube-nocookie.com/embed/${id}` : raw;
    }
    if (host.endsWith("vimeo.com")) {
      const id = url.pathname.split("/").filter(Boolean).pop();
      return id && /^\d+$/.test(id) ? `https://player.vimeo.com/video/${id}` : raw;
    }
    return raw;
  } catch { return raw; }
}

const emptyForm: ProjectForm = {
  category_slug: "", title: "", subtitle: "", dir: "", cover: "",
  images: "", description: "", video: "", sort_order: "0", published: true,
};

export default function ProjectsDashboard({ email, role }: { email: string; role: string }) {
  const [projects, setProjects] = useState<Project[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState<{ title: string; message: string; type: "success" | "error" } | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ProjectForm>(emptyForm);
  const [formOpen, setFormOpen] = useState(false);
  const [categoryOpen, setCategoryOpen] = useState(false);
  const [categoryTitle, setCategoryTitle] = useState("");
  const [categorySlug, setCategorySlug] = useState("");

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [projectResponse, categoryResponse] = await Promise.all([
        fetch("/api/admin/projects", { cache: "no-store" }),
        fetch("/api/admin/categories", { cache: "no-store" }),
      ]);
      const projectData = await projectResponse.json();
      const categoryData = await categoryResponse.json();
      if (!projectResponse.ok) throw new Error(projectData.error || "Could not load projects.");
      if (!categoryResponse.ok) throw new Error(categoryData.error || "Could not load categories.");
      setProjects((projectData.projects || []) as Project[]);
      setCategories((categoryData.categories || []) as Category[]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load the CMS workspace.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadWorkspace(); }, [loadWorkspace]);

  useEffect(() => {
    if (error) setToast({ type: "error", title: "Something went wrong", message: error });
  }, [error]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  function startNewProject() {
    setEditingId(null);
    const defaultCategory = categories[0]?.slug || "";
    const nextOrder = projects.filter((project) => project.category_slug === defaultCategory).reduce((max, project) => Math.max(max, Number(project.sort_order) || 0), -1) + 1;
    setForm({ ...emptyForm, category_slug: defaultCategory, sort_order: String(nextOrder) });
    setFormOpen(true);
    setToast(null);
  }

  function startEditing(project: Project) {
    setEditingId(project.id);
    setForm({
      category_slug: project.category_slug,
      title: project.title,
      subtitle: project.subtitle || "",
      dir: project.dir,
      cover: project.cover,
      images: (project.images || []).join("\n"),
      description: (project.description || []).join("\n\n"),
      video: project.video || "",
      sort_order: String(project.sort_order ?? 0),
      published: project.published,
    });
    setFormOpen(true);
  }

  async function createCategory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/admin/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: categoryTitle.trim(),
          slug: categorySlug.trim().toLowerCase().replace(/\s+/g, "_"),
          sort_order: categories.length,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not create category.");
      setCategoryOpen(false);
      setCategoryTitle("");
      setCategorySlug("");
      setToast({ type: "success", title: "Category created", message: "Your new category has been saved." });
      await loadWorkspace();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create category.");
    } finally {
      setSaving(false);
    }
  }

  function closeEditor() {
    if (editingId && formOpen) {
      const first = window.confirm("Discard this editing session?");
      if (!first) return;
      const second = window.confirm("Are you absolutely sure? Your current form changes will be lost.");
      if (!second) return;
    }
    setFormOpen(false);
    setEditingId(null);
  }

  async function saveProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    if (!form.cover.trim()) { setError("Add a cover image before saving."); setSaving(false); return; }
    const payload = {
      ...form,
      sort_order: Number(form.sort_order) || 0,
      images: form.images.split("\n").map((value) => value.trim()).filter(Boolean),
      description: form.description.split(/\n\s*\n/).map((value) => value.trim()).filter(Boolean),
      video: normalizeVideoUrl(form.video) || null,
    };
    try {
      const response = await fetch("/api/admin/projects", {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editingId ? { id: editingId, ...payload } : payload),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || (editingId ? "Could not save project changes." : "Could not create this project."));
      setFormOpen(false);
      setEditingId(null);
      setToast({
        type: "success",
        title: editingId ? "Changes saved" : "Project created",
        message: editingId ? "Your changes have been saved to the portfolio database." : "The new project is now saved.",
      });
      await loadWorkspace();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not save this project.";
      setError(message);
      setToast({ type: "error", title: "Couldn't save changes", message });
    } finally {
      setSaving(false);
    }
  }

  async function deleteProject(project: Project) {
    if (!window.confirm("Delete “" + project.title + "”? This cannot be undone.")) return;
    setError("");
    try {
      const response = await fetch("/api/admin/projects?id=" + encodeURIComponent(project.id), { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not delete this project.");
      setToast({ type: "success", title: "Project deleted", message: "The project has been removed from the portfolio." });
      await loadWorkspace();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete this project.");
    }
  }

  async function logout() {
    await fetch("/api/admin/logout", { method: "POST" });
    window.location.assign("/admin");
  }

  const published = projects.filter((project) => project.published).length;
  const drafts = projects.length - published;

  return (
    <main className="min-h-screen bg-transparent text-[#f2f2f5]">
      {toast && (
        <div className="fixed bottom-6 right-6 z-[120] w-[min(390px,calc(100vw-2rem))]" role={toast.type === "error" ? "alert" : "status"}>
          <div className="apple-liquid-glass flex items-start gap-3 rounded-2xl border border-white/12 bg-[#0a0b10]/85 p-4 backdrop-blur-2xl">
            <span className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${toast.type === "success" ? "bg-emerald-400/10 text-emerald-300" : "bg-rose-400/10 text-rose-300"}`}>
              {toast.type === "success" ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-white">{toast.title}</p>
              <p className="mt-1 text-xs leading-5 text-white/55">{toast.message}</p>
            </div>
            <button type="button" aria-label="Dismiss notification" onClick={() => setToast(null)} className="rounded-lg p-1 text-white/35 transition hover:bg-white/10 hover:text-white">
              <X size={15} />
            </button>
          </div>
        </div>
      )}

      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#06070a]/70 backdrop-blur-2xl">
        <div className="mx-auto flex max-w-[1320px] items-center justify-between px-5 py-4 md:px-8">
          <a href="/project" className="inline-flex items-baseline gap-3">
            <span className="font-[family-name:var(--font-panchang)] text-lg uppercase tracking-[-0.03em]">
              <span className="text-[#ff2e55]">R</span>
              <span className="text-[#26f270]">G</span>
              <span className="text-[#2f7bff]">B</span>
            </span>
            <span className="border-l border-white/15 pl-3 text-[10px] font-medium uppercase tracking-[0.22em] text-white/45">
              Studio CMS
            </span>
          </a>
          <div className="flex items-center gap-4">
            <a
              href="/project"
              target="_blank"
              rel="noreferrer"
              className="rounded-full border border-white/15 bg-white/[0.04] px-4 py-2 text-[11px] text-white/80 transition hover:border-white/35 hover:bg-white/[0.08] hover:text-white"
            >
              View live projects ↗
            </a>
            <span className="hidden text-xs text-white/40 sm:inline">{email}</span>
            <button onClick={logout} className="text-xs text-white/55 transition hover:text-white">
              Sign out
            </button>
          </div>
        </div>
      </header>

      <section className="mx-auto max-w-[1320px] px-5 py-12 md:px-8 md:py-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[10px] font-medium uppercase tracking-[0.28em] text-white/45">
              RGB Design Studio / {role}
            </p>
            <h1 className="mt-3 font-[family-name:var(--font-panchang)] text-3xl uppercase leading-[1.06] tracking-[-0.02em] text-white sm:text-4xl md:text-5xl">
              Projects, in progress.
            </h1>
            <p className="mt-3 text-sm text-white/55">
              Your portfolio workspace. Curate, refine and publish selected work.
            </p>
          </div>
          <span className="rounded-full border border-white/12 bg-white/[0.04] px-3.5 py-1.5 text-[10px] font-medium uppercase tracking-[0.18em] text-white/70 backdrop-blur-md">
            {role === "admin" ? "Administrator" : "Editor"}
          </span>
        </div>

        <div className="apple-liquid-glass mt-10 grid grid-cols-3 divide-x divide-white/10 overflow-hidden rounded-2xl border border-white/10 bg-[#08090d]/65 backdrop-blur-2xl">
          <div className="p-4 md:p-6">
            <p className="text-[10px] uppercase tracking-[0.2em] text-white/45">
              <span className="font-[family-name:var(--font-panchang)] text-white/30">01</span> · All projects
            </p>
            <p className="mt-2 font-[family-name:var(--font-panchang)] text-2xl tracking-[-0.02em] text-white md:text-3xl">
              {loading ? "—" : projects.length}
            </p>
          </div>
          <div className="p-4 md:p-6">
            <p className="text-[10px] uppercase tracking-[0.2em] text-white/45">
              <span className="font-[family-name:var(--font-panchang)] text-white/30">02</span> · Published
            </p>
            <p className="mt-2 font-[family-name:var(--font-panchang)] text-2xl tracking-[-0.02em] text-white md:text-3xl">
              {loading ? "—" : published}
            </p>
          </div>
          <div className="p-4 md:p-6">
            <p className="text-[10px] uppercase tracking-[0.2em] text-white/45">
              <span className="font-[family-name:var(--font-panchang)] text-white/30">03</span> · Drafts
            </p>
            <p className="mt-2 font-[family-name:var(--font-panchang)] text-2xl tracking-[-0.02em] text-white md:text-3xl">
              {loading ? "—" : drafts}
            </p>
          </div>
        </div>

        <DriveStoragePanel />

        <div className="mt-12">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
            <div>
              <h2 className="font-[family-name:var(--font-panchang)] text-lg uppercase tracking-[-0.02em] text-white">
                Projects
              </h2>
              <p className="mt-1 text-xs text-white/45">
                {loading ? "Loading…" : projects.length + " entries across " + categories.length + " categories"}
              </p>
            </div>
            <div className="flex items-center gap-2.5">
              {role === "admin" && (
                <button
                  type="button"
                  onClick={() => setCategoryOpen((open) => !open)}
                  className="rounded-full border border-white/15 bg-white/[0.04] px-4 py-2 text-xs text-white/75 transition hover:border-white/35 hover:bg-white/[0.08] hover:text-white"
                >
                  Add category
                </button>
              )}
              <button
                type="button"
                onClick={startNewProject}
                className="rounded-full bg-white px-5 py-2 text-xs font-semibold text-[#050507] transition hover:bg-white/90"
              >
                Add project +
              </button>
            </div>
          </div>

          {categoryOpen && role === "admin" && (
            <form onSubmit={createCategory} className="mt-6 grid gap-3 rounded-2xl border border-white/10 bg-[#08090d]/70 p-5 backdrop-blur-2xl md:grid-cols-[1fr_1fr_auto]">
              <input required value={categoryTitle} onChange={(e) => setCategoryTitle(e.target.value)} placeholder="Category title" className="h-11 rounded-xl border border-white/12 bg-black/50 px-3.5 text-sm text-white outline-none transition placeholder:text-white/25 focus:border-white/40" />
              <input required value={categorySlug} onChange={(e) => setCategorySlug(e.target.value)} placeholder="category_slug" className="h-11 rounded-xl border border-white/12 bg-black/50 px-3.5 text-sm text-white outline-none transition placeholder:text-white/25 focus:border-white/40" />
              <button disabled={saving} className="rounded-full bg-white px-5 py-2.5 text-xs font-semibold text-[#050507] transition hover:bg-white/90 disabled:opacity-50">{saving ? "Saving…" : "Create category"}</button>
            </form>
          )}

          {formOpen && (
            <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 p-3 backdrop-blur-xl md:p-6" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) closeEditor(); }}>
              <form onSubmit={saveProject} role="dialog" aria-modal="true" aria-labelledby="project-editor-title" className="apple-liquid-glass relative max-h-[calc(100dvh-1.5rem)] w-full max-w-5xl overflow-y-auto overscroll-contain rounded-3xl border border-white/15 bg-[#090a0e]/90 p-5 backdrop-blur-2xl md:max-h-[calc(100dvh-3rem)] md:p-8">
                <div className="mb-6 flex items-center justify-between gap-4 border-b border-white/10 pb-5">
                  <div>
                    <p className="text-[10px] uppercase tracking-[0.26em] text-white/45">{editingId ? "Edit entry" : "New entry"}</p>
                    <h3 id="project-editor-title" className="mt-1.5 font-[family-name:var(--font-panchang)] text-lg uppercase tracking-[-0.02em] text-white">
                      {editingId ? "Update project" : "Create project"}
                    </h3>
                  </div>
                  <button type="button" onClick={closeEditor} className="rounded-full border border-white/15 px-3.5 py-1.5 text-xs text-white/70 transition hover:border-white/35 hover:text-white">
                    Close
                  </button>
                </div>
                <div className="grid gap-4 md:grid-cols-2">
                  <label className="text-xs text-white/65">Project title
                    <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="mt-2 h-11 w-full rounded-xl border border-white/12 bg-black/50 px-3.5 text-sm text-white outline-none transition focus:border-white/40" />
                  </label>
                  <label className="text-xs text-white/65">Category
                    <select required value={form.category_slug} onChange={(e) => setForm({ ...form, category_slug: e.target.value })} className="mt-2 h-11 w-full rounded-xl border border-white/12 bg-black/50 px-3.5 text-sm text-white outline-none transition focus:border-white/40">
                      {categories.map((category) => <option key={category.slug} value={category.slug} className="bg-[#090a0e]">{category.title}</option>)}
                    </select>
                  </label>
                  <label className="text-xs text-white/65">Subtitle
                    <input value={form.subtitle} onChange={(e) => setForm({ ...form, subtitle: e.target.value })} className="mt-2 h-11 w-full rounded-xl border border-white/12 bg-black/50 px-3.5 text-sm text-white outline-none transition focus:border-white/40" />
                  </label>
                  <label className="text-xs text-white/65">Directory key (keep stable to preserve URL)
                    <input required value={form.dir} onChange={(e) => setForm({ ...form, dir: e.target.value })} className="mt-2 h-11 w-full rounded-xl border border-white/12 bg-black/50 px-3.5 text-sm text-white outline-none transition focus:border-white/40" />
                  </label>
                  <ProjectMediaEditor
                    project={form.dir || form.title || "untitled-project"}
                    cover={form.cover}
                    images={form.images.split("\n").map((url) => url.trim()).filter(Boolean)}
                    onCoverChange={(cover) => setForm((current) => ({ ...current, cover }))}
                    onImagesChange={(images) => setForm((current) => ({ ...current, images: images.join("\n") }))}
                  />
                  <label className="text-xs text-white/65 md:col-span-2">Image URLs (one per line; paste direct image links)
                    <textarea rows={3} value={form.images} onChange={(e) => setForm({ ...form, images: e.target.value })} placeholder="https://…/image.jpg" className="mt-2 w-full rounded-xl border border-white/12 bg-black/50 px-3.5 py-3 text-sm leading-6 text-white outline-none transition placeholder:text-white/25 focus:border-white/40" />
                  </label>
                  <label className="text-xs text-white/65 md:col-span-2">Description paragraphs (separate with a blank line)
                    <textarea rows={5} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="mt-2 w-full rounded-xl border border-white/12 bg-black/50 px-3.5 py-3 text-sm leading-6 text-white outline-none transition focus:border-white/40" />
                  </label>
                  <label className="text-xs text-white/65 md:col-span-2">Optional video URL (YouTube watch, Shorts, youtu.be, Vimeo, or direct MP4)
                    <input type="url" value={form.video} onChange={(e) => setForm({ ...form, video: e.target.value })} placeholder="https://www.youtube.com/watch?v=…" className="mt-2 h-11 w-full rounded-xl border border-white/12 bg-black/50 px-3.5 text-sm text-white outline-none transition placeholder:text-white/25 focus:border-white/40" />
                  </label>
                  <label className="text-xs text-white/65">Sort order
                    <input type="number" value={form.sort_order} onChange={(e) => setForm({ ...form, sort_order: e.target.value })} className="mt-2 h-11 w-full rounded-xl border border-white/12 bg-black/50 px-3.5 text-sm text-white outline-none transition focus:border-white/40" />
                  </label>
                  <label className="flex items-center gap-3 self-end pb-3 text-xs text-white/70">
                    <input type="checkbox" checked={form.published} onChange={(e) => setForm({ ...form, published: e.target.checked })} className="h-4 w-4 accent-white" />
                    Published on portfolio
                  </label>
                </div>
                <div className="mt-7 flex flex-wrap gap-3">
                  <button disabled={saving || categories.length === 0} className="rounded-full bg-white px-6 py-2.5 text-xs font-semibold text-[#050507] transition hover:bg-white/90 disabled:opacity-50">{saving ? "Saving…" : editingId ? "Save changes" : "Create project"}</button>
                  <button type="button" onClick={closeEditor} className="rounded-full border border-white/15 bg-white/[0.04] px-5 py-2.5 text-xs text-white/75 transition hover:border-white/35 hover:text-white">Cancel</button>
                </div>
              </form>
            </div>
          )}

          {loading ? <p className="py-8 text-sm text-white/50">Loading projects…</p> : projects.length ? (
            <div className="apple-liquid-glass mt-4 divide-y divide-white/10 rounded-2xl border border-white/10 bg-[#08090d]/65 px-5 backdrop-blur-2xl md:px-7">
              {projects.map((project) => (
                <article key={project.id} className="group flex flex-wrap items-center justify-between gap-4 py-5 transition-colors hover:bg-white/[0.025]">
                  <div className="flex min-w-0 items-center gap-4">
                    <div className="h-16 w-24 shrink-0 overflow-hidden rounded-xl border border-white/10 bg-white/5">
                      {project.cover ? <img src={project.cover} alt="" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" /> : null}
                    </div>
                    <div className="min-w-0">
                      <h3 className="truncate text-sm font-medium text-white/95">{project.title}</h3>
                      <p className="mt-1 truncate text-xs text-white/50">{project.categories?.title || project.category_slug}{project.subtitle ? " · " + project.subtitle : ""}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className={`shrink-0 rounded-full border px-3 py-1 text-[10px] ${project.published ? "border-emerald-400/25 bg-emerald-400/10 text-emerald-300" : "border-amber-300/25 bg-amber-300/10 text-amber-200"}`}>{project.published ? "Published" : "Draft"}</span>
                    <button type="button" onClick={() => startEditing(project)} className="rounded-full border border-white/12 px-3.5 py-1.5 text-xs text-white/75 transition hover:border-white/35 hover:text-white">Edit</button>
                    <button type="button" onClick={() => void deleteProject(project)} className="rounded-full border border-[#ff2e55]/25 px-3.5 py-1.5 text-xs text-[#ff6b81] transition hover:border-[#ff2e55]/60 hover:bg-[#ff2e55]/10">Delete</button>
                  </div>
                </article>
              ))}
            </div>
          ) : <p className="py-8 text-sm text-white/50">No projects found in the connected database.</p>}
        </div>
        <p className="mt-12 border-t border-white/10 pt-5 text-xs leading-6 text-white/40">Project edits are saved directly to the connected portfolio database. Keep each directory key stable when updating existing portfolio URLs.</p>
      </section>
    </main>
  );
}
