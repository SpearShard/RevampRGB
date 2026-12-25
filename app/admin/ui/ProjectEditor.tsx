"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Check,
  ExternalLink,
  Eye,
  EyeOff,
  Plus,
  Save,
  Trash2,
  AlertCircle,
} from "lucide-react";
import type {
  AdminRole,
  Category,
  EditableFieldKey,
  EditorSectionId,
  Project,
  SpecRow,
} from "./types";
import {
  DEFAULT_SPEC_LABELS,
  getPublicProjectUrl,
  normalizeVideoUrl,
  serializeDescription,
  slugifyDir,
  splitDescription,
} from "./types";
import { ui } from "./tokens";
import Select from "./Select";
import ProjectMediaEditor from "./ProjectMediaEditor";
import WebsiteReferencePanel from "./WebsiteReferencePanel";
import ConfirmModal from "./ConfirmModal";

type Props = {
  project: Project | null;
  categories: Category[];
  initialCategorySlug?: string;
  role: AdminRole;
  onSaved: (saved: Project) => void;
  onCancel: () => void;
  onRequestDelete?: (project: Project) => void;
};

const SECTIONS: Array<{
  id: EditorSectionId;
  label: string;
  defaultField: EditableFieldKey;
}> = [
  { id: "details", label: "Details", defaultField: "title" },
  { id: "cover", label: "Cover", defaultField: "cover" },
  { id: "gallery", label: "Gallery", defaultField: "images" },
  { id: "overview", label: "Overview", defaultField: "overview" },
  { id: "specs", label: "Specifications", defaultField: "specs" },
  { id: "video", label: "Video", defaultField: "video" },
  { id: "publishing", label: "Publishing", defaultField: "published" },
];

export default function ProjectEditor({
  project,
  categories,
  initialCategorySlug,
  role,
  onSaved,
  onCancel,
  onRequestDelete,
}: Props) {
  const isNew = !project;

  const initialParsed = useMemo(
    () => splitDescription(project?.description || []),
    [project]
  );

  const [title, setTitle] = useState(project?.title || "");
  const [subtitle, setSubtitle] = useState(project?.subtitle || "");
  const [categorySlug, setCategorySlug] = useState(
    project?.category_slug || initialCategorySlug || categories[0]?.slug || ""
  );
  const [dir, setDir] = useState(project?.dir || "");
  const [dirManuallyEdited, setDirManuallyEdited] = useState(Boolean(project?.dir));
  const [cover, setCover] = useState(project?.cover || "");
  const [images, setImages] = useState<string[]>(project?.images || []);
  const [overview, setOverview] = useState(initialParsed.overview);
  const [specs, setSpecs] = useState<SpecRow[]>(initialParsed.specs);
  const [video, setVideo] = useState(project?.video || "");
  const [published, setPublished] = useState<boolean>(
    project ? project.published : true
  );
  const [sortOrder, setSortOrder] = useState<number>(project?.sort_order ?? 1);

  const [activeSection, setActiveSection] = useState<EditorSectionId>("details");
  const [activeField, setActiveField] = useState<EditableFieldKey>("title");
  const [previewOpen, setPreviewOpen] = useState(true);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [discardModalOpen, setDiscardModalOpen] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  const initialSnapshot = useMemo(() => {
    return JSON.stringify({
      title: project?.title || "",
      subtitle: project?.subtitle || "",
      category_slug: project?.category_slug || categories[0]?.slug || "",
      dir: project?.dir || "",
      cover: project?.cover || "",
      images: project?.images || [],
      overview: initialParsed.overview,
      specs: initialParsed.specs.map((s) => `${s.label}:${s.value}`),
      video: project?.video || "",
      published: project ? project.published : true,
      sort_order: project?.sort_order ?? 1,
    });
  }, [project, categories, initialParsed]);

  const currentSnapshot = JSON.stringify({
    title,
    subtitle,
    category_slug: categorySlug,
    dir,
    cover,
    images,
    overview,
    specs: specs.map((s) => `${s.label}:${s.value}`),
    video,
    published,
    sort_order: sortOrder,
  });

  const isDirty = initialSnapshot !== currentSnapshot;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        if (!saving && formRef.current) {
          formRef.current.requestSubmit();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [saving]);

  const validSpecsCount = useMemo(
    () => specs.filter((row) => row.label.trim() && row.value.trim()).length,
    [specs]
  );

  const getSectionIndicator = (id: EditorSectionId): React.ReactNode => {
    if (id === "details") {
      return !title.trim() ? <span className="h-1.5 w-1.5 rounded-full bg-amber-400" title="Title required" /> : null;
    }
    if (id === "cover") {
      return !cover.trim() ? <span className="h-1.5 w-1.5 rounded-full bg-amber-400" title="Cover required" /> : <span className="h-1.5 w-1.5 rounded-full bg-emerald-400/80" />;
    }
    if (id === "gallery") {
      return images.length > 0 ? <span className="text-[11px] tabular-nums text-[#71717A]">{images.length}</span> : null;
    }
    if (id === "overview") {
      return overview.trim() ? <span className="h-1.5 w-1.5 rounded-full bg-emerald-400/80" /> : null;
    }
    if (id === "specs") {
      return validSpecsCount > 0 ? <span className="text-[11px] tabular-nums text-[#71717A]">{validSpecsCount}</span> : null;
    }
    if (id === "video") {
      return video.trim() ? <span className="h-1.5 w-1.5 rounded-full bg-emerald-400/80" /> : null;
    }
    if (id === "publishing") {
      return <span className={"h-1.5 w-1.5 rounded-full " + (published ? "bg-emerald-400" : "bg-[#71717A]")} title={published ? "Published" : "Draft"} />;
    }
    return null;
  };

  const selectedCategoryTitle =
    categories.find((c) => c.slug === categorySlug)?.title || categorySlug;

  const categoryOptions = useMemo(
    () => categories.map((c) => ({ value: c.slug, label: c.title })),
    [categories]
  );

  const handleSelectSection = (sec: (typeof SECTIONS)[number]) => {
    setActiveSection(sec.id);
    setActiveField(sec.defaultField);
  };

  const handleTitleChange = (val: string) => {
    setTitle(val);
    if (!dirManuallyEdited && isNew) {
      setDir(slugifyDir(val));
    }
  };

  const handleAddSpecRow = (presetLabel = "") => {
    setSpecs((prev) => [
      ...prev,
      {
        id: `spec_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        label: presetLabel,
        value: "",
      },
    ]);
    setActiveField("specs");
  };

  const handleUpdateSpec = (
    id: string,
    key: "label" | "value",
    val: string
  ) => {
    setSpecs((prev) =>
      prev.map((row) => (row.id === id ? { ...row, [key]: val } : row))
    );
  };

  const handleRemoveSpec = (id: string) => {
    setSpecs((prev) => prev.filter((row) => row.id !== id));
  };

  const handleBack = () => {
    if (isDirty) {
      setDiscardModalOpen(true);
    } else {
      onCancel();
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaveNotice(null);

    if (!title.trim()) {
      setError("Project title is required.");
      setActiveSection("details");
      setActiveField("title");
      return;
    }
    if (!categorySlug) {
      setError("Please select a category.");
      setActiveSection("details");
      setActiveField("category_slug");
      return;
    }
    const cleanDir = dir.trim() || slugifyDir(title);
    if (!cleanDir) {
      setError("URL key is required.");
      setActiveSection("details");
      setActiveField("dir");
      return;
    }
    if (!cover.trim()) {
      setError("A cover image is required before saving.");
      setActiveSection("cover");
      setActiveField("cover");
      return;
    }

    const description = serializeDescription(overview, specs);
    const normalizedVideo = normalizeVideoUrl(video);

    setSaving(true);
    try {
      const payload = {
        ...(project ? { id: project.id } : {}),
        category_slug: categorySlug,
        title: title.trim(),
        subtitle: subtitle.trim(),
        dir: cleanDir,
        cover: cover.trim(),
        images: images.length > 0 ? images : [cover.trim()],
        description,
        video: normalizedVideo,
        sort_order: Number.isFinite(sortOrder) ? sortOrder : 1,
        published,
      };

      const res = await fetch("/api/admin/projects", {
        method: project ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to save project.");
      }

      setSaveNotice("Changes saved.");
      onSaved(data.project);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save project.");
    } finally {
      setSaving(false);
    }
  };

  const liveUrl = getPublicProjectUrl(categorySlug, dir || title);
  const normalizedVideoPreview = normalizeVideoUrl(video);

  return (
    <form ref={formRef} onSubmit={handleSave} className="w-full space-y-5 pb-20">
      {/* Editor Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.07] pb-5">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={handleBack}
            className={ui.btnTonal}
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Projects</span>
          </button>

          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <h1 className="truncate text-xl font-medium tracking-[-0.02em] text-[#FAFAFA]">
                {title.trim() || (isNew ? "Untitled Project" : project.title)}
              </h1>
              {isDirty && (
                <span className="rounded-md bg-amber-500/15 px-2 py-0.5 text-[11px] font-medium text-amber-300">
                  Unsaved
                </span>
              )}
            </div>
            <p className="truncate text-xs text-[#71717A] mt-0.5">{liveUrl}</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPreviewOpen((v) => !v)}
            className={ui.btnTonal}
          >
            {previewOpen ? (
              <EyeOff className="h-4 w-4 text-[#A1A1AA]" />
            ) : (
              <Eye className="h-4 w-4 text-[#A1A1AA]" />
            )}
            <span>{previewOpen ? "Hide preview" : "Preview"}</span>
          </button>

          {!isNew && published && (
            <a
              href={liveUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={`hidden sm:inline-flex ${ui.btnGhost}`}
            >
              <span>View live</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}

          <button
            type="submit"
            disabled={saving}
            className={ui.btnPrimary}
          >
            <Save className="h-4 w-4" />
            <span>
              {saving ? "Saving…" : isNew ? "Create project" : "Save changes"}
            </span>
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2.5 rounded-xl bg-red-500/10 px-4 py-3 text-[13px] text-red-300 ring-1 ring-inset ring-red-500/20">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {saveNotice && (
        <div className="flex items-center gap-2 rounded-xl bg-emerald-500/10 px-4 py-3 text-[13px] text-emerald-300 ring-1 ring-inset ring-emerald-500/20">
          <Check className="h-4 w-4 shrink-0" />
          <span>{saveNotice}</span>
        </div>
      )}

      {/* Workspace Layout: Section Nav + Focused Editor + Contextual Preview */}
      <div
        className={`grid grid-cols-1 gap-8 items-start ${
          previewOpen
            ? "lg:grid-cols-[180px_minmax(0,1fr)] xl:grid-cols-[184px_minmax(0,1fr)_minmax(460px,42%)]"
            : "lg:grid-cols-[180px_minmax(0,1fr)]"
        }`}
      >
        {/* 7-Section Navigation */}
        <nav
          aria-label="Project sections"
          className="flex gap-1 overflow-x-auto pb-2 lg:pb-0 lg:flex-col lg:sticky lg:top-20"
        >
          {SECTIONS.map((sec, idx) => {
            const active = activeSection === sec.id;
            return (
              <button
                key={sec.id}
                type="button"
                onClick={() => handleSelectSection(sec)}
                className={`flex shrink-0 items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-[13px] transition-colors duration-150 ease-in ${
                  active
                    ? "bg-[#18181B] text-[#FAFAFA] font-medium"
                    : "text-[#A1A1AA] hover:bg-white/[0.04] hover:text-[#E4E4E7]"
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <span className="text-xs tabular-nums text-[#71717A]">
                    {idx + 1}.
                  </span>
                  <span className="truncate">{sec.label}</span>
                </span>
                <span className="flex shrink-0 items-center pl-1">
                  {getSectionIndicator(sec.id)}
                </span>
              </button>
            );
          })}
        </nav>

        {/* Focused Section Workspace */}
        <div key={activeSection} className="min-w-0 space-y-6 cms-page-enter lg:max-h-[calc(100vh-11rem)] lg:overflow-y-auto lg:pr-2">
          {activeSection === "details" && (
            <section className="space-y-6">
              <div>
                <h2 className={ui.sectionTitle}>Project Details</h2>
                <p className="mt-1 text-[13px] text-[#A1A1AA]">
                  Core title, discipline assignment, and routing key.
                </p>
              </div>

              <div className="space-y-5 max-w-2xl">
                <div className="space-y-1.5">
                  <label htmlFor="proj-title" className={ui.label}>
                    Project Title
                  </label>
                  <input
                    id="proj-title"
                    type="text"
                    value={title}
                    onFocus={() => setActiveField("title")}
                    onChange={(e) => handleTitleChange(e.target.value)}
                    placeholder="e.g. Pavilion of Light"
                    className={ui.input}
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="proj-subtitle" className={ui.label}>
                    Subtitle
                  </label>
                  <input
                    id="proj-subtitle"
                    type="text"
                    value={subtitle}
                    onFocus={() => setActiveField("subtitle")}
                    onChange={(e) => setSubtitle(e.target.value)}
                    placeholder="Optional secondary line"
                    className={ui.input}
                  />
                </div>

                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label htmlFor="proj-category" className={ui.label}>
                      Category
                    </label>
                    <Select
                      id="proj-category"
                      size="md"
                      value={categorySlug}
                      onFocus={() => setActiveField("category_slug")}
                      onChange={setCategorySlug}
                      options={categoryOptions}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="proj-sort" className={ui.label}>
                      Sort Order
                    </label>
                    <input
                      id="proj-sort"
                      type="number"
                      min={0}
                      value={sortOrder}
                      onFocus={() => setActiveField("sort_order")}
                      onChange={(e) => setSortOrder(Number(e.target.value) || 0)}
                      className={ui.input}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="proj-dir" className={ui.label}>
                    URL Key
                  </label>
                  <input
                    id="proj-dir"
                    type="text"
                    value={dir}
                    onFocus={() => setActiveField("dir")}
                    onChange={(e) => {
                      setDirManuallyEdited(true);
                      setDir(e.target.value);
                    }}
                    placeholder="pavilion-of-light"
                    className={ui.input}
                  />
                  <p className="text-xs text-[#71717A]">
                    Public route: {liveUrl}
                  </p>
                </div>
              </div>
            </section>
          )}

          {activeSection === "cover" && (
            <ProjectMediaEditor
              mode="cover"
              projectDir={dir || title}
              role={role}
              cover={cover}
              images={images}
              onChangeCover={setCover}
              onChangeImages={setImages}
              onFocusField={setActiveField}
            />
          )}

          {activeSection === "gallery" && (
            <ProjectMediaEditor
              mode="gallery"
              projectDir={dir || title}
              role={role}
              cover={cover}
              images={images}
              onChangeCover={setCover}
              onChangeImages={setImages}
              onFocusField={setActiveField}
            />
          )}

          {activeSection === "overview" && (
            <section className="space-y-5 max-w-2xl">
              <div>
                <h2 className={ui.sectionTitle}>Project Overview</h2>
                <p className="mt-1 text-[13px] text-[#A1A1AA]">
                  Editorial description shown on the project detail page. Separate paragraphs with a blank line.
                </p>
              </div>

              <div className="space-y-2">
                <textarea
                  value={overview}
                  onFocus={() => setActiveField("overview")}
                  onChange={(e) => setOverview(e.target.value)}
                  rows={12}
                  placeholder="Write the project narrative…"
                  className={`${ui.input} min-h-[260px] resize-y leading-relaxed`}
                />
                <p className="text-xs text-[#71717A] tabular-nums">
                  {overview.trim().length} characters ·{" "}
                  {overview.split(/\n+/).filter((p) => p.trim()).length} paragraphs
                </p>
              </div>
            </section>
          )}

          {activeSection === "specs" && (
            <section className="space-y-6 max-w-2xl">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className={ui.sectionTitle}>Specifications</h2>
                  <p className="mt-1 text-[13px] text-[#A1A1AA]">
                    Structured label and value metadata rows.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleAddSpecRow("")}
                  className={ui.btnTonal}
                >
                  <Plus className="h-4 w-4" />
                  <span>Add row</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs text-[#71717A] mr-1">Presets:</span>
                {DEFAULT_SPEC_LABELS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => handleAddSpecRow(preset)}
                    className="rounded-md bg-[#121215] px-2.5 py-1 text-xs text-[#A1A1AA] ring-1 ring-inset ring-white/[0.08] transition-colors duration-150 ease-in hover:bg-[#18181B] hover:text-[#FAFAFA]"
                  >
                    + {preset}
                  </button>
                ))}
              </div>

              {specs.length === 0 ? (
                <div className="rounded-[10px] bg-[#121215] ring-1 ring-inset ring-white/[0.07] py-10 text-center text-[13px] text-[#71717A]">
                  No specifications added yet.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {specs.map((row) => (
                    <div
                      key={row.id}
                      className="grid grid-cols-1 gap-2 sm:grid-cols-[180px_1fr_auto] items-center"
                    >
                      <input
                        type="text"
                        value={row.label}
                        onFocus={() => setActiveField("specs")}
                        onChange={(e) =>
                          handleUpdateSpec(row.id, "label", e.target.value)
                        }
                        placeholder="Label"
                        className={ui.input}
                      />
                      <input
                        type="text"
                        value={row.value}
                        onFocus={() => setActiveField("specs")}
                        onChange={(e) =>
                          handleUpdateSpec(row.id, "value", e.target.value)
                        }
                        placeholder="Value"
                        className={ui.input}
                      />
                      <button
                        type="button"
                        onClick={() => handleRemoveSpec(row.id)}
                        aria-label="Remove row"
                        className="rounded-lg p-2.5 text-[#71717A] transition-colors duration-150 ease-in hover:bg-red-500/15 hover:text-red-300 justify-self-end"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {activeSection === "video" && (
            <section className="space-y-6 max-w-2xl">
              <div>
                <h2 className={ui.sectionTitle}>Video Embed</h2>
                <p className="mt-1 text-[13px] text-[#A1A1AA]">
                  Paste a YouTube watch, share, or embed URL. It is automatically normalized for privacy-enhanced playback.
                </p>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="proj-video" className={ui.label}>
                  Video URL
                </label>
                <input
                  id="proj-video"
                  type="url"
                  value={video}
                  onFocus={() => setActiveField("video")}
                  onChange={(e) => setVideo(e.target.value)}
                  placeholder="https://www.youtube.com/watch?v=..."
                  className={ui.input}
                />
              </div>

              {normalizedVideoPreview && (
                <div className="space-y-2">
                  <p className="text-xs text-[#71717A]">
                    Embed preview: {normalizedVideoPreview}
                  </p>
                  <div className="aspect-video w-full overflow-hidden rounded-xl bg-[#09090B] ring-1 ring-white/[0.08]">
                    <iframe
                      src={normalizedVideoPreview}
                      title="Project video preview"
                      className="h-full w-full"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    />
                  </div>
                </div>
              )}
            </section>
          )}

          {activeSection === "publishing" && (
            <section className="space-y-8 max-w-2xl">
              <div>
                <h2 className={ui.sectionTitle}>Publishing</h2>
                <p className="mt-1 text-[13px] text-[#A1A1AA]">
                  Control public visibility on the portfolio website.
                </p>
              </div>

              <div className="rounded-[10px] bg-[#121215] ring-1 ring-inset ring-white/[0.07] p-5 space-y-4">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium text-[#FAFAFA]">
                      Public visibility
                    </p>
                    <p className="text-[13px] text-[#A1A1AA]">
                      {published
                        ? "This project is visible in the public directory."
                        : "Saved as a draft and hidden from visitors."}
                    </p>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={published}
                    onClick={() => {
                      setPublished((p) => !p);
                      setActiveField("published");
                    }}
                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-150 ease-in ${
                      published ? "bg-emerald-500" : "bg-[#2C3038]"
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform duration-150 ease-in ${
                        published ? "translate-x-6" : "translate-x-1"
                      }`}
                    />
                  </button>
                </div>

                <div className="border-t border-white/[0.07] pt-3 text-xs text-[#A1A1AA]">
                  Public URL: <span className="text-[#E4E4E7]">{liveUrl}</span>
                </div>
              </div>

              {!isNew && onRequestDelete && project && (
                <div className="rounded-[10px] bg-[#121215] ring-1 ring-inset ring-white/[0.07] p-5 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium text-[#FAFAFA]">
                      Delete project
                    </p>
                    <p className="text-[13px] text-[#A1A1AA]">
                      Permanently remove this project from the CMS database.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRequestDelete(project)}
                    className={ui.btnDanger}
                  >
                    <Trash2 className="h-4 w-4" />
                    <span>Delete</span>
                  </button>
                </div>
              )}
            </section>
          )}
        </div>

        {/* Contextual Website Reference & Live Preview Panel */}
        {previewOpen && (
          <div className="cms-page-enter xl:sticky xl:top-20 xl:max-h-[calc(100vh-11rem)] xl:overflow-y-auto">
            <WebsiteReferencePanel
              activeField={activeField}
              onSelectField={(field) => { setActiveField(field); const sectionMap: Record<EditableFieldKey, EditorSectionId> = { title: "details", subtitle: "details", category_slug: "details", dir: "details", sort_order: "publishing", cover: "cover", images: "gallery", overview: "overview", specs: "specs", video: "video", published: "publishing" }; setActiveSection(sectionMap[field]); }}
              onClose={() => setPreviewOpen(false)}
              values={{
                title,
                subtitle,
                category_slug: categorySlug,
                categoryTitle: selectedCategoryTitle,
                dir,
                cover,
                images,
                overview,
                specs,
                video,
                published,
                sort_order: sortOrder,
              }}
            />
          </div>
        )}
      </div>

      {isDirty && (
        <div className="fixed bottom-5 left-1/2 z-40 flex -translate-x-1/2 items-center gap-3 rounded-[10px] bg-[#121215]/95 px-3.5 py-2 shadow-[0_18px_48px_rgba(0,0,0,0.72)] ring-1 ring-white/[0.12] backdrop-blur-md">
          <span className="flex items-center gap-2 text-[13px] text-[#E4E4E7]">
            <span className="h-2 w-2 rounded-full bg-amber-400" />
            <span>Unsaved changes</span>
          </span>
          <div className="h-4 w-px bg-white/[0.1]" />
          <button
            type="button"
            onClick={handleBack}
            className="rounded-[6px] px-2.5 py-1 text-xs font-medium text-[#A1A1AA] transition-colors hover:bg-white/[0.06] hover:text-[#FAFAFA]"
          >
            Discard
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#FAFAFA] px-3 py-1 text-xs font-medium text-[#09090B] transition-colors hover:bg-white disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{saving ? "Saving…" : isNew ? "Create" : "Save"}</span>
          </button>
        </div>
      )}

      <ConfirmModal
        open={discardModalOpen}
        title="Discard unsaved changes?"
        description="You have unsaved edits in this project. Leaving now will discard them."
        confirmLabel="Discard changes"
        cancelLabel="Keep editing"
        destructive
        onConfirm={() => {
          setDiscardModalOpen(false);
          onCancel();
        }}
        onCancel={() => setDiscardModalOpen(false)}
      />
    </form>
  );
}
