"use client";

import Image from "next/image";
import Link from "next/link";
import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { projectSlug } from "@/app/utils/projectSlugs";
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
type SpecRow = { label: string; value: string };
type FocusZone = "basics" | "cover" | "gallery" | "overview" | "specs" | "video";

type ProjectForm = {
  category_slug: string;
  title: string;
  subtitle: string;
  dir: string;
  cover: string;
  images: string;
  overview: string;
  specs: SpecRow[];
  video: string;
  sort_order: string;
  published: boolean;
};

type ConfirmDialogState = {
  title: string;
  message: string;
  confirmLabel: string;
  tone: "danger" | "neutral";
  onConfirm: () => void | Promise<void>;
};

const SPEC_PRESETS = [
  "Location",
  "Photography & Videography",
  "Client",
  "Year",
  "Area",
  "Materials",
] as const;

const GUIDE_STEPS = [
  {
    step: "01",
    title: "Pick or create a category",
    body: "Organize work under disciplines like Architecture or Spatial Design. Admins can add new categories anytime.",
  },
  {
    step: "02",
    title: "Set title, URL key & cover",
    body: "New projects auto-generate a URL directory key from the title. Upload a cover file or paste an image URL.",
  },
  {
    step: "03",
    title: "Curate gallery & video",
    body: "Upload multiple images or paste URLs, drag cards to reorder the sequence, and attach an optional video.",
  },
  {
    step: "04",
    title: "Edit right-card story & specs",
    body: "Write overview paragraphs and structured Label / Value rows. Watch the live preview update on the right.",
  },
] as const;

function slugifyDir(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function normalizeVideoUrl(value: string) {
  const raw = value.trim();
  if (!raw) return "";
  try {
    const url = new URL(raw);
    const host = url.hostname.replace(/^www\./, "").toLowerCase();
    if (host === "youtu.be") {
      return `https://www.youtube-nocookie.com/embed/${url.pathname.split("/").filter(Boolean)[0] || ""}`;
    }
    if (host.endsWith("youtube.com")) {
      const id = url.searchParams.get("v") || url.pathname.match(/\/(?:shorts|embed|live)\/([^/?]+)/)?.[1];
      return id ? `https://www.youtube-nocookie.com/embed/${id}` : raw;
    }
    if (host.endsWith("vimeo.com")) {
      const id = url.pathname.split("/").filter(Boolean).pop();
      return id && /^\d+$/.test(id) ? `https://player.vimeo.com/video/${id}` : raw;
    }
    return raw;
  } catch {
    return raw;
  }
}

function splitDescription(items: string[] | undefined): { overview: string; specs: SpecRow[] } {
  const overviewParts: string[] = [];
  const specs: SpecRow[] = [];
  for (const item of items ?? []) {
    const match = item.match(/^\s*([^:\n-]+?)(?:\s*:\s*|\s+-\s+)(.+)$/);
    if (match && match[1].trim().length <= 36) {
      specs.push({ label: match[1].trim(), value: match[2].trim() });
    } else if (item.trim()) {
      overviewParts.push(item.trim());
    }
  }
  return { overview: overviewParts.join("\n\n"), specs };
}

const emptyForm: ProjectForm = {
  category_slug: "",
  title: "",
  subtitle: "",
  dir: "",
  cover: "",
  images: "",
  overview: "",
  specs: [],
  video: "",
  sort_order: "0",
  published: true,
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
  const [initialFormSnapshot, setInitialFormSnapshot] = useState<string>("");
  const [dirEditedManually, setDirEditedManually] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [activeZone, setActiveZone] = useState<FocusZone>("basics");

  const [categoryOpen, setCategoryOpen] = useState(false);
  const [categoryTitle, setCategoryTitle] = useState("");
  const [categorySlug, setCategorySlug] = useState("");

  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "published" | "draft">("all");
  const [guideOpen, setGuideOpen] = useState(false);
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogState | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  useEffect(() => {
    try {
      const dismissed = window.localStorage.getItem("rgb_cms_guide_dismissed");
      if (!dismissed) setGuideOpen(true);
    } catch {
      setGuideOpen(true);
    }
  }, []);

  const toggleGuide = (next?: boolean) => {
    setGuideOpen((prev) => {
      const value = typeof next === "boolean" ? next : !prev;
      try {
        if (!value) window.localStorage.setItem("rgb_cms_guide_dismissed", "1");
      } catch {}
      return value;
    });
  };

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

  useEffect(() => {
    void loadWorkspace();
  }, [loadWorkspace]);

  useEffect(() => {
    if (error) setToast({ type: "error", title: "Something went wrong", message: error });
  }, [error]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (!formOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [formOpen]);

  const isFormDirty = useMemo(() => {
    if (!formOpen) return false;
    return JSON.stringify(form) !== initialFormSnapshot;
  }, [form, formOpen, initialFormSnapshot]);

  const closeEditor = useCallback(() => {
    if (isFormDirty) {
      setConfirmDialog({
        title: "Discard unsaved changes?",
        message: "You have unsaved edits in this project. Closing now will discard them.",
        confirmLabel: "Discard changes",
        tone: "danger",
        onConfirm: () => {
          setConfirmDialog(null);
          setFormOpen(false);
          setEditingId(null);
        },
      });
      return;
    }
    setFormOpen(false);
    setEditingId(null);
  }, [isFormDirty]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (confirmDialog) {
        setConfirmDialog(null);
        return;
      }
      if (formOpen) closeEditor();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [confirmDialog, formOpen, closeEditor]);

  function startNewProject() {
    setEditingId(null);
    setDirEditedManually(false);
    setActiveZone("basics");
    const defaultCategory = categories[0]?.slug || "";
    const nextOrder =
      projects
        .filter((project) => project.category_slug === defaultCategory)
        .reduce((max, project) => Math.max(max, Number(project.sort_order) || 0), -1) + 1;
    const nextForm: ProjectForm = {
      ...emptyForm,
      category_slug: defaultCategory,
      sort_order: String(nextOrder),
    };
    setForm(nextForm);
    setInitialFormSnapshot(JSON.stringify(nextForm));
    setFormOpen(true);
    setToast(null);
  }

  function startEditing(project: Project) {
    setEditingId(project.id);
    setDirEditedManually(true);
    setActiveZone("basics");
    const { overview, specs } = splitDescription(project.description);
    const nextForm: ProjectForm = {
      category_slug: project.category_slug,
      title: project.title,
      subtitle: project.subtitle || "",
      dir: project.dir,
      cover: project.cover,
      images: (project.images || []).join("\n"),
      overview,
      specs,
      video: project.video || "",
      sort_order: String(project.sort_order ?? 0),
      published: project.published,
    };
    setForm(nextForm);
    setInitialFormSnapshot(JSON.stringify(nextForm));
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

  async function saveProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    if (!form.cover.trim()) {
      setError("Add a cover image before saving.");
      setSaving(false);
      return;
    }

    const overviewParagraphs = form.overview
      .split(/\n\s*\n/)
      .map((value) => value.trim())
      .filter(Boolean);

    const specLines = form.specs
      .map((row) => ({ label: row.label.trim(), value: row.value.trim() }))
      .filter((row) => row.label && row.value)
      .map((row) => `${row.label}: ${row.value}`);

    const payload = {
      category_slug: form.category_slug,
      title: form.title.trim(),
      subtitle: form.subtitle.trim(),
      dir: form.dir.trim(),
      cover: form.cover.trim(),
      sort_order: Number(form.sort_order) || 0,
      images: form.images
        .split("\n")
        .map((value) => value.trim())
        .filter(Boolean),
      description: [...overviewParagraphs, ...specLines],
      video: normalizeVideoUrl(form.video) || null,
      published: form.published,
    };

    try {
      const response = await fetch("/api/admin/projects", {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editingId ? { id: editingId, ...payload } : payload),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || (editingId ? "Could not save project changes." : "Could not create this project."));
      }
      setFormOpen(false);
      setEditingId(null);
      setToast({
        type: "success",
        title: editingId ? "Changes saved" : "Project created",
        message: editingId
          ? "Your changes have been saved to the portfolio database."
          : "The new project is now saved.",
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

  function requestDeleteProject(project: Project) {
    setConfirmDialog({
      title: `Delete “${project.title}”?`,
      message: "This permanently removes the project entry from your portfolio database. This action cannot be undone.",
      confirmLabel: "Delete project",
      tone: "danger",
      onConfirm: async () => {
        setError("");
        try {
          const response = await fetch("/api/admin/projects?id=" + encodeURIComponent(project.id), {
            method: "DELETE",
          });
          const data = await response.json();
          if (!response.ok) throw new Error(data.error || "Could not delete this project.");
          setConfirmDialog(null);
          setToast({
            type: "success",
            title: "Project deleted",
            message: "The project has been removed from the portfolio.",
          });
          await loadWorkspace();
        } catch (err) {
          setConfirmDialog(null);
          setError(err instanceof Error ? err.message : "Could not delete this project.");
        }
      },
    });
  }

  async function logout() {
    await fetch("/api/admin/logout", { method: "POST" });
    window.location.assign("/admin");
  }

  function addSpecRow(label = "", value = "") {
    setActiveZone("specs");
    setForm((current) => ({
      ...current,
      specs: [...current.specs, { label, value }],
    }));
  }

  function updateSpecRow(index: number, patch: Partial<SpecRow>) {
    setForm((current) => ({
      ...current,
      specs: current.specs.map((row, idx) => (idx === index ? { ...row, ...patch } : row)),
    }));
  }

  function removeSpecRow(index: number) {
    setForm((current) => ({
      ...current,
      specs: current.specs.filter((_, idx) => idx !== index),
    }));
  }

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return projects.filter((project) => {
      if (categoryFilter !== "all" && project.category_slug !== categoryFilter) return false;
      if (statusFilter === "published" && !project.published) return false;
      if (statusFilter === "draft" && project.published) return false;
      if (!q) return true;
      const hay = `${project.title} ${project.subtitle || ""} ${project.dir} ${project.categories?.title || ""}`.toLowerCase();
      return hay.includes(q);
    });
  }, [projects, searchQuery, categoryFilter, statusFilter]);

  const published = projects.filter((project) => project.published).length;
  const drafts = projects.length - published;

  const activeCategoryTitle =
    categories.find((c) => c.slug === form.category_slug)?.title || form.category_slug || "Category";
  const parsedGallery = form.images.split("\n").map((u) => u.trim()).filter(Boolean);
  const firstOverviewLine = form.overview.split(/\n\s*\n/).map((v) => v.trim()).filter(Boolean)[0] || "";
  const validSpecs = form.specs.filter((r) => r.label.trim() && r.value.trim());

  return (
    <main className="min-h-screen bg-transparent text-[#f4f4f5]">
      {toast && (
        <div className="fixed bottom-6 right-6 z-[130] w-[min(390px,calc(100vw-2rem))] transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]" role={toast.type === "error" ? "alert" : "status"}>
          <div className="flex items-start gap-3 rounded-2xl border border-white/12 bg-[#141418]/95 p-4 shadow-[0_24px_70px_rgba(0,0,0,0.65)] backdrop-blur-2xl">
            <span className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${toast.type === "success" ? "bg-white/10 text-zinc-100" : "bg-rose-500/10 text-rose-300"}`}>
              {toast.type === "success" ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-zinc-100">{toast.title}</p>
              <p className="mt-1 text-xs leading-5 text-zinc-400">{toast.message}</p>
            </div>
            <button type="button" aria-label="Dismiss notification" onClick={() => setToast(null)} className="rounded-lg p-1 text-zinc-500 transition-colors hover:bg-white/10 hover:text-zinc-100">
              <X size={15} />
            </button>
          </div>
        </div>
      )}

      {confirmDialog && (
        <div
          className="fixed inset-0 z-[140] flex items-center justify-center bg-black/75 p-4 backdrop-blur-xl transition-opacity duration-200 ease-out"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !confirmBusy) setConfirmDialog(null);
          }}
        >
          <div role="alertdialog" aria-modal="true" aria-labelledby="confirm-dialog-title" className="w-full max-w-md rounded-3xl border border-white/12 bg-[#141418]/95 p-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_32px_90px_rgba(0,0,0,0.75)] backdrop-blur-2xl md:p-7">
            <p className="text-[10px] font-medium uppercase tracking-[0.26em] text-zinc-500">Confirm action</p>
            <h3 id="confirm-dialog-title" className="mt-2 font-[family-name:var(--font-chillax)] text-lg font-semibold tracking-[-0.02em] text-zinc-100">
              {confirmDialog.title}
            </h3>
            <p className="mt-2.5 text-xs leading-5 text-zinc-400">{confirmDialog.message}</p>
            <div className="mt-6 flex flex-wrap justify-end gap-2.5">
              <button
                type="button"
                disabled={confirmBusy}
                onClick={() => setConfirmDialog(null)}
                className="rounded-full border border-white/12 bg-white/[0.03] px-4 py-2 text-xs text-zinc-300 transition-colors duration-200 hover:border-white/25 hover:text-white disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={confirmBusy}
                onClick={async () => {
                  setConfirmBusy(true);
                  try {
                    await confirmDialog.onConfirm();
                  } finally {
                    setConfirmBusy(false);
                  }
                }}
                className={`rounded-full px-5 py-2 text-xs font-semibold transition-all duration-200 disabled:opacity-50 ${
                  confirmDialog.tone === "danger"
                    ? "bg-rose-500/90 text-white hover:bg-rose-500"
                    : "bg-zinc-100 text-[#09090b] hover:bg-white"
                }`}
              >
                {confirmBusy ? "Working…" : confirmDialog.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Minimal Top Bar: exact website logo on top left, no extra navbar tabs */}
      <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#09090b]/80 backdrop-blur-2xl">
        <div className="mx-auto flex w-full max-w-[1600px] items-center justify-between gap-4 px-6 py-4 md:px-12 lg:px-16">
          <Link href="/" className="inline-flex items-center gap-3.5">
            <Image src="/logo.svg" alt="RGB Design Studio" width={92} height={26} priority className="h-6 w-auto object-contain object-left" />
            <span className="border-l border-white/15 pl-3.5 text-[10px] font-medium uppercase tracking-[0.22em] text-zinc-500">
              Studio CMS
            </span>
          </Link>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => toggleGuide()}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-[11px] transition-all duration-200 ${
                guideOpen
                  ? "border-white/30 bg-white/10 text-white"
                  : "border-white/12 bg-white/[0.03] text-zinc-400 hover:border-white/25 hover:text-zinc-100"
              }`}
            >
              <BookOpen size={13} />
              <span>Guide</span>
            </button>
            <a
              href="/project"
              target="_blank"
              rel="noreferrer"
              className="rounded-full border border-white/12 bg-white/[0.03] px-4 py-2 text-[11px] text-zinc-300 transition-all duration-200 hover:border-white/25 hover:bg-white/[0.07] hover:text-white"
            >
              Live site ↗
            </a>
            <span className="hidden text-xs text-zinc-500 lg:inline">{email}</span>
            <button onClick={logout} className="text-xs text-zinc-500 transition-colors duration-200 hover:text-zinc-100">
              Sign out
            </button>
          </div>
        </div>
      </header>

      <section className="mx-auto w-full max-w-[1600px] px-6 py-10 md:px-12 md:py-14 lg:px-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[10px] font-medium uppercase tracking-[0.28em] text-zinc-500">
              RGB Design Studio · {role}
            </p>
            <h1 className="mt-2.5 font-[family-name:var(--font-chillax)] text-4xl font-semibold leading-[1.06] tracking-[-0.03em] text-zinc-100 sm:text-5xl">
              Projects, in progress.
            </h1>
            <p className="mt-2.5 text-sm text-zinc-400">
              Your portfolio workspace. Curate, refine and publish selected work.
            </p>
          </div>
          <span className="rounded-full border border-white/10 bg-white/[0.03] px-4 py-1.5 text-[10px] font-medium uppercase tracking-[0.18em] text-zinc-400">
            {role === "admin" ? "Administrator" : "Editor"}
          </span>
        </div>

        {/* Collapsible 4-Step Guide with smooth grid-row transition */}
        <div className={`grid transition-[grid-template-rows,opacity,margin] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${guideOpen ? "mt-8 grid-rows-[1fr] opacity-100" : "mt-0 grid-rows-[0fr] opacity-0 pointer-events-none"}`}>
          <div className="overflow-hidden">
            <section className="rounded-2xl border border-white/[0.09] bg-[#111114]/85 p-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] backdrop-blur-xl">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
                <div>
                  <p className="text-[10px] font-medium uppercase tracking-[0.26em] text-zinc-500">Step-by-step guide</p>
                  <h2 className="mt-1 font-[family-name:var(--font-chillax)] text-base font-semibold tracking-[-0.02em] text-zinc-100">
                    How to publish a project
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => toggleGuide(false)}
                  className="rounded-full border border-white/12 px-3.5 py-1.5 text-[11px] text-zinc-400 transition-colors hover:border-white/25 hover:text-zinc-100"
                >
                  Hide guide
                </button>
              </div>
              <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {GUIDE_STEPS.map((item) => (
                  <div key={item.step} className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-4">
                    <span className="font-[family-name:var(--font-chillax)] text-xs font-semibold text-zinc-500">{item.step}</span>
                    <h3 className="mt-2 text-xs font-semibold text-zinc-100">{item.title}</h3>
                    <p className="mt-1.5 text-[11px] leading-5 text-zinc-400">{item.body}</p>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>

        <div className="mt-8 grid grid-cols-3 divide-x divide-white/[0.08] overflow-hidden rounded-2xl border border-white/[0.08] bg-[#111114]/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] backdrop-blur-xl">
          <div className="p-5 md:p-7">
            <p className="text-[10px] uppercase tracking-[0.2em] text-zinc-500">
              <span className="font-[family-name:var(--font-chillax)] font-semibold text-zinc-400">01</span> · All projects
            </p>
            <p className="mt-2 font-[family-name:var(--font-chillax)] text-3xl font-semibold tracking-[-0.03em] text-zinc-100 md:text-4xl">
              {loading ? "—" : projects.length}
            </p>
          </div>
          <div className="p-5 md:p-7">
            <p className="text-[10px] uppercase tracking-[0.2em] text-zinc-500">
              <span className="font-[family-name:var(--font-chillax)] font-semibold text-zinc-400">02</span> · Published
            </p>
            <p className="mt-2 font-[family-name:var(--font-chillax)] text-3xl font-semibold tracking-[-0.03em] text-zinc-100 md:text-4xl">
              {loading ? "—" : published}
            </p>
          </div>
          <div className="p-5 md:p-7">
            <p className="text-[10px] uppercase tracking-[0.2em] text-zinc-500">
              <span className="font-[family-name:var(--font-chillax)] font-semibold text-zinc-400">03</span> · Drafts
            </p>
            <p className="mt-2 font-[family-name:var(--font-chillax)] text-3xl font-semibold tracking-[-0.03em] text-zinc-100 md:text-4xl">
              {loading ? "—" : drafts}
            </p>
          </div>
        </div>

        <DriveStoragePanel />

        <div className="mt-12">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.08] pb-4">
            <div>
              <h2 className="font-[family-name:var(--font-chillax)] text-xl font-semibold tracking-[-0.02em] text-zinc-100">
                Projects
              </h2>
              <p className="mt-1 text-xs text-zinc-500">
                {loading
                  ? "Loading…"
                  : `${filteredProjects.length} of ${projects.length} entries across ${categories.length} categories`}
              </p>
            </div>
            <div className="flex items-center gap-2.5">
              {role === "admin" && (
                <button
                  type="button"
                  onClick={() => setCategoryOpen((open) => !open)}
                  className="rounded-full border border-white/12 bg-white/[0.03] px-4 py-2 text-xs text-zinc-300 transition-all duration-200 hover:border-white/25 hover:bg-white/[0.07] hover:text-white"
                >
                  Add category
                </button>
              )}
              <button
                type="button"
                onClick={startNewProject}
                className="rounded-full bg-zinc-100 px-5 py-2 text-xs font-semibold text-[#09090b] transition-all duration-200 hover:bg-white"
              >
                Add project +
              </button>
            </div>
          </div>

          {categoryOpen && role === "admin" && (
            <form onSubmit={createCategory} className="mt-5 grid gap-3 rounded-2xl border border-white/[0.09] bg-[#111114]/90 p-5 backdrop-blur-xl md:grid-cols-[1fr_1fr_auto]">
              <input
                required
                value={categoryTitle}
                onChange={(e) => {
                  const title = e.target.value;
                  setCategoryTitle(title);
                  if (!categorySlug || categorySlug === slugifyDir(categoryTitle)) {
                    setCategorySlug(slugifyDir(title));
                  }
                }}
                placeholder="Category title (e.g. Spatial Design)"
                className="h-11 rounded-xl border border-white/10 bg-[#09090b] px-3.5 text-sm text-zinc-100 outline-none transition-colors duration-200 placeholder:text-zinc-600 focus:border-white/35"
              />
              <input
                required
                value={categorySlug}
                onChange={(e) => setCategorySlug(e.target.value)}
                placeholder="category_slug"
                className="h-11 rounded-xl border border-white/10 bg-[#09090b] px-3.5 text-sm text-zinc-100 outline-none transition-colors duration-200 placeholder:text-zinc-600 focus:border-white/35"
              />
              <button disabled={saving} className="rounded-full bg-zinc-100 px-5 py-2.5 text-xs font-semibold text-[#09090b] transition-all duration-200 hover:bg-white disabled:opacity-50">
                {saving ? "Saving…" : "Create category"}
              </button>
            </form>
          )}

          {/* Search & filter bar */}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <div className="relative min-w-[240px] flex-1 max-w-md">
              <Search size={14} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-500" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search projects, subtitles, or slugs…"
                className="h-10 w-full rounded-full border border-white/10 bg-[#111114]/80 pl-9 pr-4 text-xs text-zinc-100 outline-none transition-colors duration-200 placeholder:text-zinc-600 focus:border-white/30"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <select
                aria-label="Filter by category"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="h-10 rounded-full border border-white/10 bg-[#111114]/90 px-4 text-xs text-zinc-300 outline-none transition-colors duration-200 focus:border-white/30"
              >
                <option value="all" className="bg-[#111114]">All categories</option>
                {categories.map((category) => (
                  <option key={category.slug} value={category.slug} className="bg-[#111114]">
                    {category.title}
                  </option>
                ))}
              </select>

              <div className="inline-flex rounded-full border border-white/10 bg-[#111114]/80 p-1">
                {(["all", "published", "draft"] as const).map((status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setStatusFilter(status)}
                    className={`rounded-full px-3.5 py-1 text-[11px] capitalize transition-all duration-200 ${
                      statusFilter === status
                        ? "bg-zinc-100 text-[#09090b] font-medium"
                        : "text-zinc-400 hover:text-zinc-100"
                    }`}
                  >
                    {status === "all" ? "All" : status === "published" ? "Published" : "Drafts"}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {loading ? (
            <p className="py-10 text-sm text-zinc-500">Loading projects…</p>
          ) : filteredProjects.length ? (
            <div className="mt-4 divide-y divide-white/[0.07] rounded-2xl border border-white/[0.08] bg-[#111114]/80 px-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] backdrop-blur-xl md:px-8">
              {filteredProjects.map((project) => {
                const liveHref = `/project/${project.category_slug}/${projectSlug(project.dir)}`;
                return (
                  <article key={project.id} className="group flex flex-wrap items-center justify-between gap-4 py-5 transition-colors duration-200 hover:bg-white/[0.02]">
                    <div className="flex min-w-0 items-center gap-5">
                      <div className="h-16 w-28 shrink-0 overflow-hidden rounded-xl border border-white/10 bg-[#09090b]">
                        {project.cover ? (
                          <img src={project.cover} alt="" className="h-full w-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-105" />
                        ) : null}
                      </div>
                      <div className="min-w-0">
                        <h3 className="truncate font-[family-name:var(--font-chillax)] text-sm font-medium text-zinc-100">{project.title}</h3>
                        <p className="mt-1 truncate text-xs text-zinc-500">
                          {project.categories?.title || project.category_slug}
                          {project.subtitle ? " · " + project.subtitle : ""}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span
                        className={`shrink-0 rounded-full border px-3 py-1 text-[10px] ${
                          project.published
                            ? "border-white/20 bg-white/10 text-zinc-100"
                            : "border-white/10 bg-white/[0.03] text-zinc-400"
                        }`}
                      >
                        {project.published ? "Published" : "Draft"}
                      </span>
                      {project.published && (
                        <a
                          href={liveHref}
                          target="_blank"
                          rel="noreferrer"
                          title="Open live project page"
                          className="inline-flex items-center gap-1 rounded-full border border-white/10 px-3 py-1.5 text-xs text-zinc-400 transition-colors duration-200 hover:border-white/25 hover:text-zinc-100"
                        >
                          <ExternalLink size={12} />
                          <span className="hidden sm:inline">Live</span>
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => startEditing(project)}
                        className="inline-flex items-center gap-1.5 rounded-full border border-white/12 px-3.5 py-1.5 text-xs text-zinc-200 transition-colors duration-200 hover:border-white/30 hover:bg-white/[0.05] hover:text-white"
                      >
                        <Pencil size={12} />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => requestDeleteProject(project)}
                        className="inline-flex items-center gap-1.5 rounded-full border border-white/10 px-3.5 py-1.5 text-xs text-zinc-400 transition-colors duration-200 hover:border-rose-400/40 hover:bg-rose-500/10 hover:text-rose-200"
                      >
                        <Trash2 size={12} />
                        <span>Delete</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="mt-4 rounded-2xl border border-white/[0.08] bg-[#111114]/80 p-10 text-center backdrop-blur-xl">
              <p className="text-sm text-zinc-400">
                {projects.length === 0 ? "No projects found in the connected database." : "No projects match your current search or filters."}
              </p>
              {projects.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setCategoryFilter("all");
                    setStatusFilter("all");
                  }}
                  className="mt-4 rounded-full border border-white/12 px-4 py-1.5 text-xs text-zinc-300 transition-colors hover:border-white/25 hover:text-white"
                >
                  Reset filters
                </button>
              )}
            </div>
          )}
        </div>

        <p className="mt-12 border-t border-white/[0.08] pt-5 text-xs leading-6 text-zinc-500">
          Project edits are saved directly to the connected portfolio database. Keep each directory key stable when updating existing portfolio URLs.
        </p>
      </section>

      {/* FULL-VIEWPORT PROJECT EDITOR */}
      {formOpen && (
        <div
          className="fixed inset-0 z-[70] flex flex-col bg-[#09090b] text-[#f4f4f5] transition-opacity duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="project-editor-title"
        >
          {/* Full-viewport sticky header */}
          <form onSubmit={saveProject} className="flex h-full flex-col overflow-hidden">
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-4 border-b border-white/[0.08] bg-[#0e0e11]/95 px-6 py-4 backdrop-blur-2xl md:px-10">
              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={closeEditor}
                  className="inline-flex items-center gap-2 rounded-full border border-white/12 bg-white/[0.03] px-3.5 py-2 text-xs text-zinc-300 transition-colors duration-200 hover:border-white/25 hover:text-white"
                >
                  <ArrowLeft size={14} />
                  <span>Projects</span>
                </button>
                <div className="min-w-0">
                  <p className="text-[10px] uppercase tracking-[0.24em] text-zinc-500">
                    {editingId ? "Editing project" : "New project"}
                  </p>
                  <h3 id="project-editor-title" className="truncate font-[family-name:var(--font-chillax)] text-base font-semibold tracking-[-0.02em] text-zinc-100 md:text-lg">
                    {form.title.trim() || "Untitled project"}
                  </h3>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <label className="inline-flex items-center gap-2.5 rounded-full border border-white/10 bg-white/[0.03] px-4 py-2 text-xs text-zinc-300 transition-colors hover:border-white/25">
                  <input
                    type="checkbox"
                    checked={form.published}
                    onChange={(e) => setForm({ ...form, published: e.target.checked })}
                    className="h-3.5 w-3.5 accent-zinc-100"
                  />
                  <span>{form.published ? "Published" : "Draft"}</span>
                </label>
                <button
                  type="button"
                  onClick={closeEditor}
                  className="rounded-full border border-white/12 px-4 py-2 text-xs text-zinc-400 transition-colors duration-200 hover:border-white/25 hover:text-zinc-100"
                >
                  Cancel
                </button>
                <button
                  disabled={saving || categories.length === 0}
                  className="rounded-full bg-zinc-100 px-6 py-2 text-xs font-semibold text-[#09090b] transition-all duration-200 hover:bg-white disabled:opacity-50"
                >
                  {saving ? "Saving…" : editingId ? "Save changes" : "Create project"}
                </button>
              </div>
            </div>

            {/* Split Full-Viewport Workspace: Left Form + Right Live Website Preview */}
            <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[1.25fr_0.95fr]">
              {/* Left Scrollable Form */}
              <div className="overflow-y-auto overscroll-contain px-6 py-8 md:px-10 lg:border-r lg:border-white/[0.08]">
                <div className="mx-auto max-w-4xl space-y-8">
                  {/* Section 1: Basics */}
                  <div
                    onFocus={() => setActiveZone("basics")}
                    className="rounded-2xl border border-white/[0.08] bg-[#111114]/70 p-5 md:p-6"
                  >
                    <p className="text-[10px] font-medium uppercase tracking-[0.24em] text-zinc-500">01 · Identity &amp; routing</p>
                    <div className="mt-4 grid gap-4 md:grid-cols-2">
                      <label className="text-xs text-zinc-400">
                        Project title
                        <input
                          required
                          value={form.title}
                          onChange={(e) => {
                            const title = e.target.value;
                            setForm((current) => ({
                              ...current,
                              title,
                              dir: !editingId && !dirEditedManually ? slugifyDir(title) : current.dir,
                            }));
                          }}
                          placeholder="e.g. Terra Bites Restocafe"
                          className="mt-2 h-11 w-full rounded-xl border border-white/10 bg-[#09090b] px-3.5 text-sm text-zinc-100 outline-none transition-colors duration-200 placeholder:text-zinc-600 focus:border-white/35"
                        />
                      </label>

                      <label className="text-xs text-zinc-400">
                        Category
                        <select
                          required
                          value={form.category_slug}
                          onChange={(e) => setForm({ ...form, category_slug: e.target.value })}
                          className="mt-2 h-11 w-full rounded-xl border border-white/10 bg-[#09090b] px-3.5 text-sm text-zinc-100 outline-none transition-colors duration-200 focus:border-white/35"
                        >
                          {categories.map((category) => (
                            <option key={category.slug} value={category.slug} className="bg-[#111114]">
                              {category.title}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="text-xs text-zinc-400">
                        Subtitle
                        <input
                          value={form.subtitle}
                          onChange={(e) => setForm({ ...form, subtitle: e.target.value })}
                          placeholder="Short discipline or project tagline"
                          className="mt-2 h-11 w-full rounded-xl border border-white/10 bg-[#09090b] px-3.5 text-sm text-zinc-100 outline-none transition-colors duration-200 placeholder:text-zinc-600 focus:border-white/35"
                        />
                      </label>

                      <label className="text-xs text-zinc-400">
                        <span>URL directory key</span>
                        <span className="ml-2 text-[10px] text-zinc-600">
                          {editingId ? "(keep stable to preserve URL)" : "(auto-filled from title)"}
                        </span>
                        <input
                          required
                          value={form.dir}
                          onChange={(e) => {
                            setDirEditedManually(true);
                            setForm({ ...form, dir: e.target.value });
                          }}
                          placeholder="terra_bites_restocafe"
                          className="mt-2 h-11 w-full rounded-xl border border-white/10 bg-[#09090b] px-3.5 text-sm text-zinc-100 outline-none transition-colors duration-200 placeholder:text-zinc-600 focus:border-white/35"
                        />
                      </label>
                    </div>
                  </div>

                  {/* Section 2: Cover & Gallery (File Upload OR Image URL) */}
                  <ProjectMediaEditor
                    project={form.dir || form.title || "untitled-project"}
                    cover={form.cover}
                    images={parsedGallery}
                    onCoverChange={(cover) => setForm((current) => ({ ...current, cover }))}
                    onImagesChange={(images) => setForm((current) => ({ ...current, images: images.join("\n") }))}
                    onFocusZone={(zone) => setActiveZone(zone)}
                  />

                  {/* Bulk URLs + Video + Order */}
                  <div className="rounded-2xl border border-white/[0.08] bg-[#111114]/70 p-5 md:p-6 space-y-5">
                    <label className="block text-xs text-zinc-400" onFocus={() => setActiveZone("gallery")}>
                      Bulk image URLs <span className="text-[10px] text-zinc-600">(one per line; synced with gallery above)</span>
                      <textarea
                        rows={3}
                        value={form.images}
                        onChange={(e) => setForm({ ...form, images: e.target.value })}
                        placeholder="https://…/image.jpg"
                        className="mt-2 w-full rounded-xl border border-white/10 bg-[#09090b] px-3.5 py-3 text-xs leading-6 text-zinc-100 outline-none transition-colors duration-200 placeholder:text-zinc-600 focus:border-white/35"
                      />
                    </label>

                    <div className="grid gap-4 md:grid-cols-[1fr_160px]">
                      <label className="text-xs text-zinc-400" onFocus={() => setActiveZone("video")}>
                        Optional video URL <span className="text-[10px] text-zinc-600">(YouTube, Vimeo, or MP4)</span>
                        <input
                          type="url"
                          value={form.video}
                          onChange={(e) => setForm({ ...form, video: e.target.value })}
                          placeholder="https://www.youtube.com/watch?v=…"
                          className="mt-2 h-11 w-full rounded-xl border border-white/10 bg-[#09090b] px-3.5 text-sm text-zinc-100 outline-none transition-colors duration-200 placeholder:text-zinc-600 focus:border-white/35"
                        />
                      </label>

                      <label className="text-xs text-zinc-400" onFocus={() => setActiveZone("basics")}>
                        Sort order
                        <input
                          type="number"
                          value={form.sort_order}
                          onChange={(e) => setForm({ ...form, sort_order: e.target.value })}
                          className="mt-2 h-11 w-full rounded-xl border border-white/10 bg-[#09090b] px-3.5 text-sm text-zinc-100 outline-none transition-colors duration-200 focus:border-white/35"
                        />
                      </label>
                    </div>
                  </div>

                  {/* Section 3: Right-side project card */}
                  <div className="space-y-5 rounded-2xl border border-white/[0.08] bg-[#111114]/70 p-5 md:p-6">
                    <div>
                      <p className="text-[10px] font-medium uppercase tracking-[0.24em] text-zinc-500">03 · Right-side project card</p>
                      <h4 className="mt-1 font-[family-name:var(--font-chillax)] text-sm font-semibold text-zinc-100">Overview &amp; details</h4>
                      <p className="mt-1 text-[11px] text-zinc-400">
                        Everything here renders inside the sticky card on the right side of the project page.
                      </p>
                    </div>

                    <label className="block text-xs text-zinc-400" onFocus={() => setActiveZone("overview")}>
                      Project overview <span className="text-[10px] text-zinc-600">(separate paragraphs with a blank line)</span>
                      <textarea
                        rows={5}
                        value={form.overview}
                        onChange={(e) => setForm({ ...form, overview: e.target.value })}
                        placeholder="Describe the concept, material strategy, and spatial experience…"
                        className="mt-2 w-full rounded-xl border border-white/10 bg-[#09090b] px-3.5 py-3 text-sm leading-6 text-zinc-100 outline-none transition-colors duration-200 placeholder:text-zinc-600 focus:border-white/35"
                      />
                    </label>

                    <div onFocus={() => setActiveZone("specs")}>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-xs text-zinc-200">Structured specs &amp; credits</p>
                          <p className="mt-0.5 text-[10px] text-zinc-500">
                            Add labeled rows like Location, Photography &amp; Videography, Client, or Year.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => addSpecRow()}
                          className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.04] px-3.5 py-1.5 text-[11px] text-zinc-200 transition-colors hover:border-white/30 hover:bg-white/[0.08]"
                        >
                          <Plus size={13} />
                          <span>Add detail</span>
                        </button>
                      </div>

                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {SPEC_PRESETS.map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => addSpecRow(preset, "")}
                            className="rounded-full border border-white/10 bg-[#09090b] px-2.5 py-1 text-[10px] text-zinc-400 transition-colors hover:border-white/25 hover:text-zinc-100"
                          >
                            + {preset}
                          </button>
                        ))}
                      </div>

                      {form.specs.length > 0 && (
                        <div className="mt-3 space-y-2.5">
                          {form.specs.map((row, idx) => (
                            <div key={idx} className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_1.4fr_auto]">
                              <input
                                type="text"
                                value={row.label}
                                onChange={(e) => updateSpecRow(idx, { label: e.target.value })}
                                placeholder="Label (e.g. Location)"
                                className="h-10 rounded-xl border border-white/10 bg-[#09090b] px-3 text-xs text-zinc-100 outline-none transition-colors placeholder:text-zinc-600 focus:border-white/35"
                              />
                              <input
                                type="text"
                                value={row.value}
                                onChange={(e) => updateSpecRow(idx, { value: e.target.value })}
                                placeholder="Value (e.g. Bangalore, India)"
                                className="h-10 rounded-xl border border-white/10 bg-[#09090b] px-3 text-xs text-zinc-100 outline-none transition-colors placeholder:text-zinc-600 focus:border-white/35"
                              />
                              <button
                                type="button"
                                aria-label="Remove detail row"
                                onClick={() => removeSpecRow(idx)}
                                className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-[#09090b] text-zinc-500 transition-colors hover:border-white/25 hover:text-zinc-100"
                              >
                                <X size={14} />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Sticky Column: Live Website Placement Preview */}
              <aside className="hidden overflow-y-auto bg-[#0c0c0f] p-8 lg:block">
                <div className="sticky top-0 space-y-6">
                  <div>
                    <p className="text-[10px] font-medium uppercase tracking-[0.26em] text-zinc-500">
                      Where changes reflect
                    </p>
                    <h4 className="mt-1.5 font-[family-name:var(--font-chillax)] text-base font-semibold text-zinc-100">
                      Live website preview
                    </h4>
                    <p className="mt-1 text-xs leading-5 text-zinc-400">
                      The highlighted frame shows where your current field appears on the live portfolio.
                    </p>
                  </div>

                  {/* 1. Projects Directory Hover Card */}
                  <div
                    className={`rounded-2xl border p-4 transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                      activeZone === "basics" || activeZone === "cover"
                        ? "border-white/35 bg-[#141418] shadow-[0_18px_50px_rgba(0,0,0,0.45)]"
                        : "border-white/[0.08] bg-[#111114]/70 opacity-80"
                    }`}
                  >
                    <div className="mb-3 flex items-center justify-between text-[10px] uppercase tracking-[0.2em] text-zinc-500">
                      <span>1 · Projects Page Hover Card</span>
                      <span className="text-zinc-400">/project</span>
                    </div>

                    <div className="relative overflow-hidden rounded-xl border border-white/10 bg-[#09090b] p-3">
                      <div className="flex items-center gap-3.5">
                        <div className="relative h-16 w-24 shrink-0 overflow-hidden rounded-lg border border-white/10 bg-zinc-900">
                          {form.cover ? (
                            <img src={form.cover} alt="" className="h-full w-full object-cover" />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-[10px] text-zinc-600">Cover</div>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-[9px] uppercase tracking-[0.2em] text-zinc-400">{activeCategoryTitle}</p>
                          <p className="mt-1 truncate font-[family-name:var(--font-chillax)] text-sm font-semibold text-zinc-100">
                            {form.title.trim() || "Project title"}
                          </p>
                          <p className="mt-0.5 truncate text-[11px] text-zinc-500">
                            {form.subtitle.trim() || "Subtitle appears here"}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* 2. Project Detail Page Split Layout */}
                  <div
                    className={`rounded-2xl border p-4 transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                      activeZone === "gallery" || activeZone === "video" || activeZone === "overview" || activeZone === "specs"
                        ? "border-white/35 bg-[#141418] shadow-[0_18px_50px_rgba(0,0,0,0.45)]"
                        : "border-white/[0.08] bg-[#111114]/70 opacity-85"
                    }`}
                  >
                    <div className="mb-3 flex items-center justify-between text-[10px] uppercase tracking-[0.2em] text-zinc-500">
                      <span>2 · Project Detail Page</span>
                      <span className="text-zinc-400">/project/{form.category_slug || "category"}/{projectSlug(form.dir || "slug")}</span>
                    </div>

                    <div className="grid grid-cols-[1.15fr_1fr] gap-3 rounded-xl border border-white/10 bg-[#09090b] p-3">
                      {/* Left Media Stack */}
                      <div
                        className={`flex flex-col justify-between rounded-xl border p-3 transition-all duration-300 ${
                          activeZone === "gallery" || activeZone === "video"
                            ? "border-white/35 bg-white/[0.03]"
                            : "border-white/[0.07] bg-white/[0.015]"
                        }`}
                      >
                        <div>
                          <p className="text-[9px] uppercase tracking-[0.18em] text-zinc-500">Left · Gallery &amp; Video</p>
                          <div className="mt-2.5 grid grid-cols-2 gap-1.5">
                            {(parsedGallery.length ? parsedGallery.slice(0, 4) : [form.cover]).filter(Boolean).map((img, i) => (
                              <div key={i} className="aspect-[4/3] overflow-hidden rounded-md border border-white/10 bg-zinc-900">
                                <img src={img} alt="" className="h-full w-full object-cover" />
                              </div>
                            ))}
                            {!form.cover && parsedGallery.length === 0 && (
                              <div className="col-span-2 flex h-16 items-center justify-center rounded-md border border-dashed border-white/10 text-[10px] text-zinc-600">
                                Gallery images
                              </div>
                            )}
                          </div>
                        </div>
                        <p className="mt-2.5 text-[10px] text-zinc-500">
                          {parsedGallery.length} {parsedGallery.length === 1 ? "image" : "images"}
                          {form.video.trim() ? " · Video embedded" : ""}
                        </p>
                      </div>

                      {/* Right Sticky Card */}
                      <div
                        className={`rounded-xl border p-3 transition-all duration-300 ${
                          activeZone === "overview" || activeZone === "specs"
                            ? "border-white/35 bg-[#16161b]"
                            : "border-white/[0.08] bg-[#121216]"
                        }`}
                      >
                        <p className="text-[9px] uppercase tracking-[0.18em] text-zinc-500">Right · Sticky Card</p>
                        <p className="mt-2 line-clamp-4 text-[10px] leading-4 text-zinc-300">
                          {firstOverviewLine || "Your project overview paragraphs appear here."}
                        </p>
                        <div className="mt-3 space-y-2 border-t border-white/[0.08] pt-2.5">
                          {validSpecs.length > 0 ? (
                            validSpecs.slice(0, 4).map((spec, idx) => (
                              <div key={idx}>
                                <p className="text-[8px] uppercase tracking-[0.18em] text-zinc-500">{spec.label}</p>
                                <p className="truncate text-[10px] text-zinc-200">{spec.value}</p>
                              </div>
                            ))
                          ) : (
                            <>
                              <div>
                                <p className="text-[8px] uppercase tracking-[0.18em] text-zinc-600">Location</p>
                                <p className="text-[10px] text-zinc-500">Bangalore, India</p>
                              </div>
                              <div>
                                <p className="text-[8px] uppercase tracking-[0.18em] text-zinc-600">Credits</p>
                                <p className="text-[10px] text-zinc-500">Structured spec rows</p>
                              </div>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </aside>
            </div>
          </form>
        </div>
      )}
    </main>
  );
}
