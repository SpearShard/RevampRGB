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
      video: form.video.trim() || null,
    };
    try {
      const response = await fetch("/api/admin/projects", {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editingId ? { ...payload, id: editingId } : payload),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save this project.");
      setFormOpen(false);
      setEditingId(null);
      setNotice(editingId ? "Project updated." : "Project created.");
      await loadWorkspace();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save this project.");
    } finally {
      setSaving(false);
    }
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
    <main className="min-h-screen bg-[#f7f7f5] text-[#171815]">
      <header className="border-b border-[#e9e9e4] bg-white">
        <div className="mx-auto flex max-w-[1120px] items-center justify-between px-5 py-4 md:px-8">
          <a href="/" className="text-xl font-semibold tracking-[-0.07em]">rgb<span className="text-[#c98568]">.</span></a>
          <div className="flex items-center gap-4">
            <span className="hidden text-xs text-[#85877e] sm:inline">{email}</span>
            <button onClick={logout} className="text-xs text-[#77796f] transition hover:text-[#171815]">Sign out</button>
          </div>
        </div>
      </header>

      <section className="mx-auto max-w-[1120px] px-5 py-12 md:px-8 md:py-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#85877e]">Workspace / {role}</p>
            <h1 className="mt-3 text-4xl font-medium tracking-[-0.06em]">Overview</h1>
            <p className="mt-2 text-sm text-[#77796f]">A quiet place to manage your work.</p>
          </div>
          <span className="rounded-full border border-[#e4e4df] bg-white px-3 py-1.5 text-[11px] text-[#aeb0a8]">{role === "admin" ? "Administrator" : "Editor"}</span>
        </div>

        <div className="mt-10 grid grid-cols-3 divide-x divide-[#30332e] rounded-lg border border-[#e4e4df] bg-white">
          <div className="p-4 md:p-6"><p className="text-xs text-[#77796f]">All projects</p><p className="mt-2 text-3xl font-medium tracking-[-0.05em]">{loading ? "—" : projects.length}</p></div>
          <div className="p-4 md:p-6"><p className="text-xs text-[#77796f]">Published</p><p className="mt-2 text-3xl font-medium tracking-[-0.05em]">{loading ? "—" : published}</p></div>
          <div className="p-4 md:p-6"><p className="text-xs text-[#77796f]">Drafts</p><p className="mt-2 text-3xl font-medium tracking-[-0.05em]">{loading ? "—" : drafts}</p></div>
        </div>

        <DriveStoragePanel />

        {error && <p role="alert" className="mt-6 rounded-md border border-[#efc8c0] bg-[#fff1ee] px-4 py-3 text-sm text-[#a74c40]">{error}</p>}
        {notice && <p role="status" className="mt-6 text-sm text-[#53694b]">{notice}</p>}

        <div className="mt-12">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#e4e4df] pb-4">
            <div>
              <h2 className="text-lg font-medium tracking-[-0.03em]">Projects</h2>
              <p className="mt-1 text-xs text-[#85877e]">{loading ? "Loading…" : projects.length + " entries across " + categories.length + " categories"}</p>
            </div>
            <div className="flex items-center gap-2">
              {role === "admin" && <button type="button" onClick={() => setCategoryOpen((open) => !open)} className="rounded-md border border-[#deded8] px-3 py-2.5 text-xs text-[#55574f] hover:text-[#171815]">Add category</button>}
              <button type="button" onClick={startNewProject} className="rounded-md bg-[#20211d] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#33342f]">Add project +</button>
            </div>
          </div>

          {categoryOpen && role === "admin" && (
            <form onSubmit={createCategory} className="mt-6 grid gap-3 rounded-xl border border-[#e4e4df] bg-white p-5 md:grid-cols-[1fr_1fr_auto]">
              <input required value={categoryTitle} onChange={(e) => setCategoryTitle(e.target.value)} placeholder="Category title" className="h-11 rounded-md border border-[#e4e4df] bg-[#f7f7f5] px-3 text-sm outline-none focus:border-[#b78a73]" />
              <input required value={categorySlug} onChange={(e) => setCategorySlug(e.target.value)} placeholder="category_slug" className="h-11 rounded-md border border-[#e4e4df] bg-[#f7f7f5] px-3 text-sm outline-none focus:border-[#b78a73]" />
              <button disabled={saving} className="rounded-md bg-[#20211d] px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-50">{saving ? "Saving…" : "Create category"}</button>
            </form>
          )}

          {formOpen && (
            <form onSubmit={saveProject} className="mt-6 rounded-xl border border-[#e4e4df] bg-white p-5 md:p-7">
              <div className="mb-6 flex items-center justify-between gap-4">
                <div>
                  <p className="text-[10px] uppercase tracking-[0.18em] text-[#8c8f85]">{editingId ? "Edit entry" : "New entry"}</p>
                  <h3 className="mt-1 text-xl font-medium">{editingId ? "Update project" : "Create project"}</h3>
                </div>
                <button type="button" onClick={() => setFormOpen(false)} className="text-xs text-[#9b9e94] hover:text-[#171815]">Close</button>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <label className="text-xs text-[#55574f]">Project title
                  <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="mt-2 h-11 w-full rounded-md border border-[#e4e4df] bg-[#f7f7f5] px-3 text-sm outline-none focus:border-[#b78a73]" />
                </label>
                <label className="text-xs text-[#55574f]">Category
                  <select required value={form.category_slug} onChange={(e) => setForm({ ...form, category_slug: e.target.value })} className="mt-2 h-11 w-full rounded-md border border-[#e4e4df] bg-[#f7f7f5] px-3 text-sm outline-none focus:border-[#b78a73]">
                    {categories.map((category) => <option key={category.slug} value={category.slug}>{category.title}</option>)}
                  </select>
                </label>
                <label className="text-xs text-[#55574f]">Subtitle
                  <input value={form.subtitle} onChange={(e) => setForm({ ...form, subtitle: e.target.value })} className="mt-2 h-11 w-full rounded-md border border-[#e4e4df] bg-[#f7f7f5] px-3 text-sm outline-none focus:border-[#b78a73]" />
                </label>
                <label className="text-xs text-[#55574f]">Directory key (keep stable to preserve URL)
                  <input required value={form.dir} onChange={(e) => setForm({ ...form, dir: e.target.value })} className="mt-2 h-11 w-full rounded-md border border-[#e4e4df] bg-[#f7f7f5] px-3 text-sm outline-none focus:border-[#b78a73]" />
                </label>
                <ProjectMediaEditor
                  project={form.dir || form.title || "untitled-project"}
                  cover={form.cover}
                  images={form.images.split("\n").map((url) => url.trim()).filter(Boolean)}
                  onCoverChange={(cover) => setForm((current) => ({ ...current, cover }))}
                  onImagesChange={(images) => setForm((current) => ({ ...current, images: images.join("\n") }))}
                />
                <label className="text-xs text-[#55574f] md:col-span-2">Description paragraphs (separate with a blank line)
                  <textarea rows={5} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="mt-2 w-full rounded-md border border-[#e4e4df] bg-[#f7f7f5] px-3 py-3 text-sm leading-6 outline-none focus:border-[#b78a73]" />
                </label>
                <label className="text-xs text-[#55574f] md:col-span-2">Optional video URL
                  <input type="url" value={form.video} onChange={(e) => setForm({ ...form, video: e.target.value })} className="mt-2 h-11 w-full rounded-md border border-[#e4e4df] bg-[#f7f7f5] px-3 text-sm outline-none focus:border-[#b78a73]" />
                </label>
                <label className="text-xs text-[#55574f]">Sort order
                  <input type="number" value={form.sort_order} onChange={(e) => setForm({ ...form, sort_order: e.target.value })} className="mt-2 h-11 w-full rounded-md border border-[#e4e4df] bg-[#f7f7f5] px-3 text-sm outline-none focus:border-[#b78a73]" />
                </label>
                <label className="flex items-center gap-3 self-end pb-3 text-xs text-[#55574f]">
                  <input type="checkbox" checked={form.published} onChange={(e) => setForm({ ...form, published: e.target.checked })} className="h-4 w-4 accent-[#c98568]" />
                  Published on portfolio
                </label>
              </div>
              <div className="mt-7 flex flex-wrap gap-3">
                <button disabled={saving || categories.length === 0} className="rounded-md bg-[#20211d] px-5 py-2.5 text-xs font-semibold text-white disabled:opacity-50">{saving ? "Saving…" : editingId ? "Save changes" : "Create project"}</button>
                <button type="button" onClick={() => setFormOpen(false)} className="rounded-md border border-[#deded8] px-5 py-2.5 text-xs text-[#55574f]">Cancel</button>
              </div>
            </form>
          )}

          {loading ? <p className="py-8 text-sm text-[#77796f]">Loading projects…</p> : projects.length ? (
            <div className="divide-y divide-[#292c27]">
              {projects.map((project) => (
                <article key={project.id} className="flex flex-wrap items-center justify-between gap-4 py-5">
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-medium text-[#24251f]">{project.title}</h3>
                    <p className="mt-1 truncate text-xs text-[#77796f]">{project.categories?.title || project.category_slug}{project.subtitle ? " · " + project.subtitle : ""}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] ${project.published ? "bg-[#edf2e9] text-[#53694b]" : "bg-[#f5eee8] text-[#926b4a]"}`}>{project.published ? "Published" : "Draft"}</span>
                    <button type="button" onClick={() => startEditing(project)} className="text-xs text-[#55574f] hover:text-[#171815]">Edit</button>
                    <button type="button" onClick={() => void deleteProject(project)} className="text-xs text-[#c98578] hover:text-[#f0a69a]">Delete</button>
                  </div>
                </article>
              ))}
            </div>
          ) : <p className="py-8 text-sm text-[#77796f]">No projects found in the connected database.</p>}
        </div>
        <p className="mt-12 border-t border-[#e9e9e4] pt-5 text-xs leading-6 text-[#85877e]">Project edits and publishing are protected by Supabase row-level security. Keep each directory key stable when updating existing portfolio URLs.</p>
      </section>
    </main>
  );
}
