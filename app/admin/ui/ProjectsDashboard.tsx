"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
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
  const [notice, setNotice] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ProjectForm>(emptyForm);
  const [staged, setStaged] = useState<Record<string, { payload: Record<string, unknown>; title: string }>>({});
  const [publishing, setPublishing] = useState(false);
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

  function startNewProject() {
    setEditingId(null);
    setForm({ ...emptyForm, category_slug: categories[0]?.slug || "", sort_order: String(projects.length) });
    setFormOpen(true);
    setNotice("");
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
    setNotice("");
  }

  async function createCategory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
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
      setNotice("Category created.");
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
    setNotice("");
    if (!form.cover.trim()) { setError("Add a cover image before saving."); setSaving(false); return; }
    const payload = {
      ...form,
      sort_order: Number(form.sort_order) || 0,
      images: form.images.split("\n").map((value) => value.trim()).filter(Boolean),
      description: form.description.split(/\n\s*\n/).map((value) => value.trim()).filter(Boolean),
      video: normalizeVideoUrl(form.video) || null,
    };
    try {
      if (editingId) {
        setStaged((current) => ({ ...current, [editingId]: { payload, title: form.title.trim() } }));
        setFormOpen(false);
        setEditingId(null);
        setNotice("Changes staged for “" + form.title.trim() + "”. Publish all staged projects when ready.");
      } else {
        const response = await fetch("/api/admin/projects", {
          method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Could not create this project.");
        setFormOpen(false);
        setNotice("Project created and saved.");
        await loadWorkspace();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save this project.");
    } finally {
      setSaving(false);
    }
  }

  async function publishStaged() {
    const entries = Object.entries(staged);
    if (!entries.length || publishing) return;
    const names = entries.map(([, item]) => item.title).join(", ");
    if (!window.confirm("Publish changes to " + entries.length + " project(s)?\\n\\n" + names + "\\n\\nThis saves the staged content to the live portfolio.")) return;
    setPublishing(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/admin/projects", {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ updates: entries.map(([id, item]) => ({ id, ...item.payload })) }),
      });
      const data = await response.json();
      if (!response.ok || data.failed?.length) throw new Error((data.error || "Some changes could not be published.") + (data.failed?.length ? " Failed: " + data.failed.map((x: { title?: string; error?: string }) => (x.title || "Project") + " — " + x.error).join("; ") : ""));
      setStaged({});
      setNotice("Published " + entries.length + " project(s) successfully.");
      await loadWorkspace();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not publish staged projects.");
      await loadWorkspace();
    } finally { setPublishing(false); }
  }

  async function deleteProject(project: Project) {
    if (!window.confirm("Delete “" + project.title + "”? This cannot be undone.")) return;
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/admin/projects?id=" + encodeURIComponent(project.id), { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not delete this project.");
      setNotice("Project deleted.");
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
    <main className="min-h-screen bg-[#08090b] text-[#f2f2ef]">
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#08090b]/85 backdrop-blur-2xl">
        <div className="mx-auto flex max-w-[1320px] items-center justify-between px-5 py-4 md:px-8">
          <a href="/project" className="text-xl font-semibold tracking-[-0.07em]">rgb<span className="text-[#ff777d]">.</span><span className="ml-3 border-l border-white/15 pl-3 text-[10px] font-normal tracking-[0.18em] text-white/40">STUDIO CMS</span></a>
          <div className="flex items-center gap-4">
            <a href="/project" target="_blank" rel="noreferrer" className="rounded-full border border-white/15 px-4 py-2 text-[11px] text-white/75 transition hover:border-white/40 hover:text-white">View live projects ↗</a>
            <span className="hidden text-xs text-white/40 sm:inline">{email}</span>
            <button onClick={logout} className="text-xs text-white/50 transition hover:text-[#f2f2ef]">Sign out</button>
          </div>
        </div>
      </header>

      <section className="mx-auto max-w-[1320px] px-5 py-12 md:px-8 md:py-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[10px] font-medium uppercase tracking-[0.22em] text-[#ff777d]">RGB DESIGN STUDIO / {role}</p>
            <h1 className="mt-3 text-5xl font-medium tracking-[-0.075em] md:text-6xl">Projects, in progress.</h1>
            <p className="mt-2 text-sm text-white/50">Your portfolio workspace. Curate, refine and publish selected work.</p>
          </div>
          <span className="rounded-full border border-white/10 bg-[#111316] px-3 py-1.5 text-[11px] text-[#aeb0a8]">{role === "admin" ? "Administrator" : "Editor"}</span>
        </div>

        <div className="mt-12 grid grid-cols-3 divide-x divide-white/10 overflow-hidden rounded-2xl border border-white/10 bg-[#111316]/80">
          <div className="p-4 md:p-6"><p className="text-xs text-white/50">All projects</p><p className="mt-2 text-3xl font-medium tracking-[-0.05em]">{loading ? "—" : projects.length}</p></div>
          <div className="p-4 md:p-6"><p className="text-xs text-white/50">Published</p><p className="mt-2 text-3xl font-medium tracking-[-0.05em]">{loading ? "—" : published}</p></div>
          <div className="p-4 md:p-6"><p className="text-xs text-white/50">Drafts</p><p className="mt-2 text-3xl font-medium tracking-[-0.05em]">{loading ? "—" : drafts}</p></div>
        </div>

        <DriveStoragePanel />

        {error && <p role="alert" className="mt-6 rounded-md border border-rose-300/20 bg-rose-400/10 px-4 py-3 text-sm text-rose-300">{error}</p>}
        {notice && <p role="status" className="mt-6 text-sm text-emerald-300">{notice}</p>}
        {Object.keys(staged).length > 0 && <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-amber-300/20 bg-amber-300/[0.06] px-5 py-4"><div><p className="text-sm font-medium text-amber-100">{Object.keys(staged).length} project(s) have unpublished changes</p><p className="mt-1 text-xs text-white/50">{Object.values(staged).map((item) => item.title).join(" · ")}</p></div><button type="button" disabled={publishing} onClick={() => void publishStaged()} className="rounded-md bg-white px-5 py-2.5 text-xs font-semibold text-[#090a0c] disabled:opacity-50">{publishing ? "Publishing…" : "Review & publish all"}</button></div>}

        <div className="mt-12">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
            <div>
              <h2 className="text-lg font-medium tracking-[-0.03em]">Projects</h2>
              <p className="mt-1 text-xs text-white/40">{loading ? "Loading…" : projects.length + " entries across " + categories.length + " categories"}</p>
            </div>
            <div className="flex items-center gap-2">
              {role === "admin" && <button type="button" onClick={() => setCategoryOpen((open) => !open)} className="rounded-md border border-white/15 px-3 py-2.5 text-xs text-white/65 hover:text-[#f2f2ef]">Add category</button>}
              <button type="button" onClick={startNewProject} className="rounded-md bg-white px-4 py-2.5 text-xs font-semibold text-[#090a0c] transition hover:bg-white/85">Add project +</button>
            </div>
          </div>

          {categoryOpen && role === "admin" && (
            <form onSubmit={createCategory} className="mt-6 grid gap-3 rounded-xl border border-white/10 bg-[#111316] p-5 md:grid-cols-[1fr_1fr_auto]">
              <input required value={categoryTitle} onChange={(e) => setCategoryTitle(e.target.value)} placeholder="Category title" className="h-11 rounded-md border border-white/10 bg-[#08090b] px-3 text-sm outline-none focus:border-[#b78a73]" />
              <input required value={categorySlug} onChange={(e) => setCategorySlug(e.target.value)} placeholder="category_slug" className="h-11 rounded-md border border-white/10 bg-[#08090b] px-3 text-sm outline-none focus:border-[#b78a73]" />
              <button disabled={saving} className="rounded-md bg-white px-4 py-2.5 text-xs font-semibold text-[#090a0c] disabled:opacity-50">{saving ? "Saving…" : "Create category"}</button>
            </form>
          )}

          {formOpen && (
            <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/80 p-3 backdrop-blur-md md:p-6" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) closeEditor(); }}>
            <form onSubmit={saveProject} role="dialog" aria-modal="true" aria-labelledby="project-editor-title" className="relative max-h-[calc(100dvh-1.5rem)] w-full max-w-5xl overflow-y-auto overscroll-contain rounded-2xl border border-white/15 bg-[#111316] p-5 shadow-2xl shadow-black/60 md:max-h-[calc(100dvh-3rem)] md:p-8">
              <div className="mb-6 flex items-center justify-between gap-4">
                <div>
                  <p className="text-[10px] uppercase tracking-[0.18em] text-[#8c8f85]">{editingId ? "Edit entry" : "New entry"}</p>
                  <h3 id="project-editor-title" className="mt-1 text-xl font-medium text-white">{editingId ? "Update project" : "Create project"}</h3>
                </div>
                <button type="button" onClick={closeEditor} className="text-xs text-[#9b9e94] hover:text-[#f2f2ef]">Close</button>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <label className="text-xs text-white/65">Project title
                  <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="mt-2 h-11 w-full rounded-md border border-white/10 bg-[#08090b] px-3 text-sm outline-none focus:border-[#b78a73]" />
                </label>
                <label className="text-xs text-white/65">Category
                  <select required value={form.category_slug} onChange={(e) => setForm({ ...form, category_slug: e.target.value })} className="mt-2 h-11 w-full rounded-md border border-white/10 bg-[#08090b] px-3 text-sm outline-none focus:border-[#b78a73]">
                    {categories.map((category) => <option key={category.slug} value={category.slug}>{category.title}</option>)}
                  </select>
                </label>
                <label className="text-xs text-white/65">Subtitle
                  <input value={form.subtitle} onChange={(e) => setForm({ ...form, subtitle: e.target.value })} className="mt-2 h-11 w-full rounded-md border border-white/10 bg-[#08090b] px-3 text-sm outline-none focus:border-[#b78a73]" />
                </label>
                <label className="text-xs text-white/65">Directory key (keep stable to preserve URL)
                  <input required value={form.dir} onChange={(e) => setForm({ ...form, dir: e.target.value })} className="mt-2 h-11 w-full rounded-md border border-white/10 bg-[#08090b] px-3 text-sm outline-none focus:border-[#b78a73]" />
                </label>
                <ProjectMediaEditor
                  project={form.dir || form.title || "untitled-project"}
                  cover={form.cover}
                  images={form.images.split("\n").map((url) => url.trim()).filter(Boolean)}
                  onCoverChange={(cover) => setForm((current) => ({ ...current, cover }))}
                  onImagesChange={(images) => setForm((current) => ({ ...current, images: images.join("\n") }))}
                />
                <label className="text-xs text-white/65 md:col-span-2">Image URLs (one per line; paste direct image links)
                  <textarea rows={3} value={form.images} onChange={(e) => setForm({ ...form, images: e.target.value })} placeholder="https://…/image.jpg" className="mt-2 w-full rounded-md border border-white/10 bg-[#08090b] px-3 py-3 text-sm leading-6 outline-none focus:border-[#b78a73]" />
                </label>
                <label className="text-xs text-white/65 md:col-span-2">Description paragraphs (separate with a blank line)
                  <textarea rows={5} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="mt-2 w-full rounded-md border border-white/10 bg-[#08090b] px-3 py-3 text-sm leading-6 outline-none focus:border-[#b78a73]" />
                </label>
                <label className="text-xs text-white/65 md:col-span-2">Optional video URL (YouTube watch, Shorts, youtu.be, Vimeo, or direct MP4)
                  <input type="url" value={form.video} onChange={(e) => setForm({ ...form, video: e.target.value })} placeholder="https://www.youtube.com/watch?v=…" className="mt-2 h-11 w-full rounded-md border border-white/10 bg-[#08090b] px-3 text-sm outline-none focus:border-[#b78a73]" />
                </label>
                <label className="text-xs text-white/65">Sort order
                  <input type="number" value={form.sort_order} onChange={(e) => setForm({ ...form, sort_order: e.target.value })} className="mt-2 h-11 w-full rounded-md border border-white/10 bg-[#08090b] px-3 text-sm outline-none focus:border-[#b78a73]" />
                </label>
                <label className="flex items-center gap-3 self-end pb-3 text-xs text-white/65">
                  <input type="checkbox" checked={form.published} onChange={(e) => setForm({ ...form, published: e.target.checked })} className="h-4 w-4 accent-[#c98568]" />
                  Published on portfolio
                </label>
              </div>
              <div className="mt-7 flex flex-wrap gap-3">
                <button disabled={saving || categories.length === 0} className="rounded-md bg-white px-5 py-2.5 text-xs font-semibold text-[#090a0c] transition hover:bg-white/85 disabled:opacity-50">{saving ? "Saving…" : editingId ? "Save changes" : "Create project"}</button>
                <button type="button" onClick={closeEditor} className="rounded-md border border-white/15 px-5 py-2.5 text-xs text-white/65">Cancel</button>
              </div>
            </form>
            </div>
          )}

          {loading ? <p className="py-8 text-sm text-white/50">Loading projects…</p> : projects.length ? (
            <div className="mt-3 divide-y divide-white/10 rounded-2xl border border-white/10 bg-[#111316]/55 px-5 md:px-7">
              {projects.map((project) => (
                <article key={project.id} className="group flex flex-wrap items-center justify-between gap-4 py-5 transition-colors hover:bg-white/[0.025]">
                  <div className="flex min-w-0 items-center gap-4">
                    <div className="h-16 w-24 shrink-0 overflow-hidden rounded-lg border border-white/10 bg-white/5">
                      {project.cover ? <img src={project.cover} alt="" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" /> : null}
                    </div>
                    <div className="min-w-0">
                      <h3 className="truncate text-sm font-medium text-white/90">{project.title}</h3>
                      <p className="mt-1 truncate text-xs text-white/50">{project.categories?.title || project.category_slug}{project.subtitle ? " · " + project.subtitle : ""}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] ${project.published ? "bg-emerald-400/10 text-emerald-300" : "bg-amber-300/10 text-amber-200"}`}>{project.published ? "Published" : "Draft"}</span>
                    <button type="button" onClick={() => startEditing(project)} className="text-xs text-white/65 hover:text-[#f2f2ef]">Edit</button>
                    <button type="button" onClick={() => void deleteProject(project)} className="text-xs text-[#ff777d] hover:text-[#f0a69a]">Delete</button>
                  </div>
                </article>
              ))}
            </div>
          ) : <p className="py-8 text-sm text-white/50">No projects found in the connected database.</p>}
        </div>
        <p className="mt-12 border-t border-white/10 pt-5 text-xs leading-6 text-white/40">Project edits and publishing are protected by Supabase row-level security. Keep each directory key stable when updating existing portfolio URLs.</p>
      </section>
    </main>
  );
}
