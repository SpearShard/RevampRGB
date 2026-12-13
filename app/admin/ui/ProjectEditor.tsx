"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Check,
  ExternalLink,
  Eye,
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
import ProjectMediaEditor from "./ProjectMediaEditor";
import WebsiteReferencePanel from "./WebsiteReferencePanel";
import ConfirmModal from "./ConfirmModal";

type Props = {
  project: Project | null; // null = creating new project
  categories: Category[];
  role: AdminRole;
  onSaved: (saved: Project) => void;
  onCancel: () => void;
  onRequestDelete?: (project: Project) => void;
};

const SECTIONS: Array<{
  id: EditorSectionId;
  num: string;
  label: string;
  defaultField: EditableFieldKey;
}> = [
  { id: "identity", num: "01", label: "Project Identity", defaultField: "title" },
  { id: "media", num: "02", label: "Cover & Media", defaultField: "cover" },
  { id: "overview", num: "03", label: "Project Overview", defaultField: "overview" },
  { id: "specs", num: "04", label: "Specifications", defaultField: "specs" },
  { id: "video", num: "05", label: "Video", defaultField: "video" },
  {
    id: "publishing",
    num: "06",
    label: "Publishing & Order",
    defaultField: "published",
  },
];

export default function ProjectEditor({
  project,
  categories,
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
    project?.category_slug || categories[0]?.slug || ""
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

  const [activeSection, setActiveSection] = useState<EditorSectionId>("identity");
  const [activeField, setActiveField] = useState<EditableFieldKey>("title");
  const [mobileRefOpen, setMobileRefOpen] = useState(false);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [discardModalOpen, setDiscardModalOpen] = useState(false);

  const overviewRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (overviewRef.current) {
      overviewRef.current.style.height = "auto";
      overviewRef.current.style.height = `${Math.max(
        140,
        overviewRef.current.scrollHeight
      )}px`;
    }
  }, [overview]);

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

  const selectedCategoryTitle =
    categories.find((c) => c.slug === categorySlug)?.title || categorySlug;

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
      setActiveSection("identity");
      setActiveField("title");
      return;
    }
    if (!categorySlug) {
      setError("Please select a category.");
      setActiveSection("identity");
      setActiveField("category_slug");
      return;
    }
    const cleanDir = dir.trim() || slugifyDir(title);
    if (!cleanDir) {
      setError("URL directory key is required.");
      setActiveSection("identity");
      setActiveField("dir");
      return;
    }
    if (!cover.trim()) {
      setError("A cover image is required before saving.");
      setActiveSection("media");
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

  return (
    <form onSubmit={handleSave} className="space-y-6">
      {/* Editor Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#0e0e12] px-4 py-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={handleBack}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#141418] px-3 py-1.5 text-xs text-zinc-300 transition-colors hover:border-white/[0.2] hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Projects</span>
          </button>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="truncate font-chillax text-base font-medium text-white">
                {title.trim() || (isNew ? "Untitled Project" : project.title)}
              </h2>
              {isDirty && (
                <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-medium text-amber-300">
                  Unsaved
                </span>
              )}
            </div>
            <p className="truncate text-[11px] font-mono text-zinc-500">
              {liveUrl}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMobileRefOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#141418] px-3 py-1.5 text-xs text-zinc-300 hover:text-white xl:hidden"
          >
            <Eye className="h-3.5 w-3.5" />
            <span>{mobileRefOpen ? "Hide Reference" : "Website Reference"}</span>
          </button>

          {!isNew && published && (
            <a
              href={liveUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#141418] px-3 py-1.5 text-xs text-zinc-300 transition-colors hover:border-white/[0.2] hover:text-white"
            >
              <span>View Live</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          )}

          {!isNew && onRequestDelete && project && (
            <button
              type="button"
              onClick={() => onRequestDelete(project)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] px-3 py-1.5 text-xs text-zinc-400 transition-colors hover:border-red-500/30 hover:bg-red-500/10 hover:text-red-300"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Delete</span>
            </button>
          )}

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-lg bg-white px-4 py-1.5 text-xs font-medium text-black transition-colors hover:bg-zinc-200 disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{saving ? "Saving..." : isNew ? "Create Project" : "Save Changes"}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2.5 rounded-xl border border-red-500/25 bg-red-500/10 px-4 py-3 text-xs text-red-300">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {saveNotice && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-300">
          <Check className="h-4 w-4 shrink-0" />
          <span>{saveNotice}</span>
        </div>
      )}

      {/* Collapsible Mobile/Tablet Reference Drawer */}
      {mobileRefOpen && (
        <div className="xl:hidden">
          <WebsiteReferencePanel
            activeField={activeField}
            onSelectField={setActiveField}
            values={{
              title,
              subtitle,
              category_slug: categorySlug,
              categoryTitle: selectedCategoryTitle,
              dir,
              cover,
              imagesCount: images.length,
              overviewLength: overview.trim().length,
              specsCount: specs.filter((s) => s.label && s.value).length,
              video,
              published,
              sort_order: sortOrder,
            }}
          />
        </div>
      )}

      {/* Two-Column Studio Workspace */}
      <div className="grid grid-cols-1 gap-8 xl:grid-cols-[minmax(0,1fr)_440px] 2xl:grid-cols-[minmax(0,1fr)_500px] items-start">
        {/* Left Column: Stepper + Form Sections */}
        <div className="space-y-6">
          {/* Section Stepper */}
          <nav className="flex flex-wrap gap-1.5 rounded-xl border border-white/[0.08] bg-[#0e0e12] p-2">
            {SECTIONS.map((sec) => {
              const active = activeSection === sec.id;
              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => {
                    setActiveSection(sec.id);
                    setActiveField(sec.defaultField);
                  }}
                  className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs transition-all duration-150 ${
                    active
                      ? "bg-white/[0.1] text-white font-medium"
                      : "text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200"
                  }`}
                >
                  <span className="font-mono text-[10px] text-zinc-500">
                    {sec.num}
                  </span>
                  <span>{sec.label}</span>
                </button>
              );
            })}
          </nav>

          {/* 01. Project Identity */}
          <section
            onClick={() => setActiveSection("identity")}
            className={`rounded-xl border bg-[#0e0e12] p-5 sm:p-6 space-y-5 transition-colors ${
              activeSection === "identity"
                ? "border-white/[0.16]"
                : "border-white/[0.07]"
            }`}
          >
            <div>
              <p className="text-[11px] uppercase tracking-[0.16em] text-zinc-500">
                01 · Project Identity
              </p>
              <h3 className="mt-1 font-chillax text-lg font-medium text-white">
                Title, Discipline & Route
              </h3>
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                  A. Project Title
                </label>
                <input
                  type="text"
                  value={title}
                  onFocus={() => {
                    setActiveSection("identity");
                    setActiveField("title");
                  }}
                  onChange={(e) => handleTitleChange(e.target.value)}
                  placeholder="e.g. Monks of Method"
                  className="w-full rounded-lg border border-white/[0.08] bg-[#09090b] px-3.5 py-2.5 text-sm text-white placeholder-zinc-600 focus:border-white/[0.28] focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                  B. Subtitle
                </label>
                <input
                  type="text"
                  value={subtitle}
                  onFocus={() => {
                    setActiveSection("identity");
                    setActiveField("subtitle");
                  }}
                  onChange={(e) => setSubtitle(e.target.value)}
                  placeholder="e.g. Spatial & Material Exploration"
                  className="w-full rounded-lg border border-white/[0.08] bg-[#09090b] px-3.5 py-2.5 text-sm text-white placeholder-zinc-600 focus:border-white/[0.28] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                  C. Category
                </label>
                <select
                  value={categorySlug}
                  onFocus={() => {
                    setActiveSection("identity");
                    setActiveField("category_slug");
                  }}
                  onChange={(e) => {
                    setCategorySlug(e.target.value);
                    setActiveField("category_slug");
                  }}
                  className="w-full rounded-lg border border-white/[0.08] bg-[#09090b] px-3.5 py-2.5 text-sm text-white focus:border-white/[0.28] focus:outline-none"
                >
                  {categories.map((cat) => (
                    <option key={cat.slug} value={cat.slug}>
                      {cat.title}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                  D. URL Directory Key
                </label>
                <input
                  type="text"
                  value={dir}
                  onFocus={() => {
                    setActiveSection("identity");
                    setActiveField("dir");
                  }}
                  onChange={(e) => {
                    setDirManuallyEdited(true);
                    setDir(e.target.value);
                  }}
                  placeholder="e.g. monks-of-method"
                  className="w-full rounded-lg border border-white/[0.08] bg-[#09090b] px-3.5 py-2.5 text-sm font-mono text-zinc-100 placeholder-zinc-600 focus:border-white/[0.28] focus:outline-none"
                />
                <p className="mt-1.5 text-[11px] font-mono text-zinc-500">
                  Route: {liveUrl}
                </p>
              </div>
            </div>
          </section>

          {/* 02. Cover & Media */}
          <section
            onClick={() => setActiveSection("media")}
            className={`rounded-xl border bg-[#0e0e12] p-5 sm:p-6 space-y-5 transition-colors ${
              activeSection === "media"
                ? "border-white/[0.16]"
                : "border-white/[0.07]"
            }`}
          >
            <div>
              <p className="text-[11px] uppercase tracking-[0.16em] text-zinc-500">
                02 · Cover & Media
              </p>
              <h3 className="mt-1 font-chillax text-lg font-medium text-white">
                Photography & Gallery Sequence
              </h3>
            </div>

            <ProjectMediaEditor
              projectDir={dir || title}
              role={role}
              cover={cover}
              images={images}
              onChangeCover={setCover}
              onChangeImages={setImages}
              onFocusField={(f) => {
                setActiveSection("media");
                setActiveField(f);
              }}
            />
          </section>

          {/* 03. Project Overview */}
          <section
            onClick={() => setActiveSection("overview")}
            className={`rounded-xl border bg-[#0e0e12] p-5 sm:p-6 space-y-4 transition-colors ${
              activeSection === "overview"
                ? "border-white/[0.16]"
                : "border-white/[0.07]"
            }`}
          >
            <div>
              <p className="text-[11px] uppercase tracking-[0.16em] text-zinc-500">
                03 · Project Overview
              </p>
              <h3 className="mt-1 font-chillax text-lg font-medium text-white">
                Editorial Narrative
              </h3>
              <p className="mt-1 text-xs text-zinc-500">
                Separate paragraphs with a blank line. Each paragraph renders in
                the detail page narrative column.
              </p>
            </div>

            <textarea
              ref={overviewRef}
              value={overview}
              onFocus={() => {
                setActiveSection("overview");
                setActiveField("overview");
              }}
              onChange={(e) => setOverview(e.target.value)}
              placeholder="Write the architectural or design story behind this project..."
              className="w-full resize-none rounded-lg border border-white/[0.08] bg-[#09090b] px-4 py-3 text-sm leading-relaxed text-zinc-100 placeholder-zinc-600 focus:border-white/[0.28] focus:outline-none"
            />
          </section>

          {/* 04. Specifications */}
          <section
            onClick={() => setActiveSection("specs")}
            className={`rounded-xl border bg-[#0e0e12] p-5 sm:p-6 space-y-4 transition-colors ${
              activeSection === "specs"
                ? "border-white/[0.16]"
                : "border-white/[0.07]"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[11px] uppercase tracking-[0.16em] text-zinc-500">
                  04 · Specifications
                </p>
                <h3 className="mt-1 font-chillax text-lg font-medium text-white">
                  Project Credits & Metadata
                </h3>
              </div>

              <button
                type="button"
                onClick={() => handleAddSpecRow("")}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.12] bg-[#15151a] px-3 py-1.5 text-xs text-zinc-200 hover:border-white/[0.24] hover:text-white"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Row</span>
              </button>
            </div>

            {/* Quick Preset Chips */}
            <div className="flex flex-wrap gap-1.5">
              {DEFAULT_SPEC_LABELS.map((preset) => {
                const exists = specs.some(
                  (s) => s.label.toLowerCase() === preset.toLowerCase()
                );
                return (
                  <button
                    key={preset}
                    type="button"
                    disabled={exists}
                    onClick={() => handleAddSpecRow(preset)}
                    className="rounded-md border border-white/[0.08] bg-[#0a0a0d] px-2.5 py-1 text-[11px] text-zinc-400 transition-colors hover:border-white/[0.2] hover:text-zinc-200 disabled:opacity-35"
                  >
                    + {preset}
                  </button>
                );
              })}
            </div>

            {specs.length === 0 ? (
              <div className="rounded-lg border border-dashed border-white/[0.08] bg-[#09090b] p-6 text-center text-xs text-zinc-500">
                No specification rows yet. Click a preset above or add a custom
                row.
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
                      onFocus={() => {
                        setActiveSection("specs");
                        setActiveField("specs");
                      }}
                      onChange={(e) =>
                        handleUpdateSpec(row.id, "label", e.target.value)
                      }
                      placeholder="Label (e.g. Location)"
                      className="rounded-lg border border-white/[0.08] bg-[#09090b] px-3 py-2 text-xs text-zinc-200 placeholder-zinc-600 focus:border-white/[0.25] focus:outline-none"
                    />
                    <input
                      type="text"
                      value={row.value}
                      onFocus={() => {
                        setActiveSection("specs");
                        setActiveField("specs");
                      }}
                      onChange={(e) =>
                        handleUpdateSpec(row.id, "value", e.target.value)
                      }
                      placeholder="Value (e.g. Bangalore, India)"
                      className="rounded-lg border border-white/[0.08] bg-[#09090b] px-3 py-2 text-xs text-white placeholder-zinc-600 focus:border-white/[0.25] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => handleRemoveSpec(row.id)}
                      title="Remove row"
                      className="rounded-lg p-2 text-zinc-500 transition-colors hover:bg-red-500/10 hover:text-red-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 05. Video */}
          <section
            onClick={() => setActiveSection("video")}
            className={`rounded-xl border bg-[#0e0e12] p-5 sm:p-6 space-y-4 transition-colors ${
              activeSection === "video"
                ? "border-white/[0.16]"
                : "border-white/[0.07]"
            }`}
          >
            <div>
              <p className="text-[11px] uppercase tracking-[0.16em] text-zinc-500">
                05 · Video
              </p>
              <h3 className="mt-1 font-chillax text-lg font-medium text-white">
                Embedded Film
              </h3>
              <p className="mt-1 text-xs text-zinc-500">
                Paste any YouTube watch or share URL; it automatically converts
                to a privacy-enhanced embed player.
              </p>
            </div>

            <input
              type="url"
              value={video}
              onFocus={() => {
                setActiveSection("video");
                setActiveField("video");
              }}
              onChange={(e) => setVideo(e.target.value)}
              placeholder="https://www.youtube.com/watch?v=..."
              className="w-full rounded-lg border border-white/[0.08] bg-[#09090b] px-3.5 py-2.5 text-sm text-white placeholder-zinc-600 focus:border-white/[0.28] focus:outline-none"
            />
            {video.trim() && (
              <p className="text-[11px] font-mono text-zinc-500">
                Embed target: {normalizeVideoUrl(video)}
              </p>
            )}
          </section>

          {/* 06. Publishing & Ordering */}
          <section
            onClick={() => setActiveSection("publishing")}
            className={`rounded-xl border bg-[#0e0e12] p-5 sm:p-6 space-y-5 transition-colors ${
              activeSection === "publishing"
                ? "border-white/[0.16]"
                : "border-white/[0.07]"
            }`}
          >
            <div>
              <p className="text-[11px] uppercase tracking-[0.16em] text-zinc-500">
                06 · Publishing & Ordering
              </p>
              <h3 className="mt-1 font-chillax text-lg font-medium text-white">
                Visibility & Directory Rank
              </h3>
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div
                onClick={() => {
                  setActiveSection("publishing");
                  setActiveField("published");
                }}
                className="flex items-center justify-between rounded-lg border border-white/[0.08] bg-[#09090b] px-4 py-3"
              >
                <div>
                  <p className="text-sm font-medium text-white">
                    {published ? "Published" : "Draft"}
                  </p>
                  <p className="text-xs text-zinc-500">
                    {published
                      ? "Visible on public portfolio"
                      : "Saved privately in CMS"}
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={published}
                  onClick={(e) => {
                    e.stopPropagation();
                    setPublished((v) => !v);
                    setActiveField("published");
                  }}
                  className={`relative h-6 w-11 rounded-full transition-colors duration-200 ${
                    published ? "bg-emerald-500" : "bg-zinc-700"
                  }`}
                >
                  <span
                    className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white transition-transform duration-200 ${
                      published ? "translate-x-5" : "translate-x-0"
                    }`}
                  />
                </button>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                  K. Sort Order
                </label>
                <input
                  type="number"
                  min={0}
                  value={sortOrder}
                  onFocus={() => {
                    setActiveSection("publishing");
                    setActiveField("sort_order");
                  }}
                  onChange={(e) =>
                    setSortOrder(Math.max(0, Number(e.target.value) || 0))
                  }
                  className="w-full rounded-lg border border-white/[0.08] bg-[#09090b] px-3.5 py-2.5 text-sm tabular-nums text-white focus:border-white/[0.28] focus:outline-none"
                />
              </div>
            </div>
          </section>
        </div>

        {/* Right Column: Persistent Sticky Website Reference Panel */}
        <div className="hidden xl:block xl:sticky xl:top-24">
          <WebsiteReferencePanel
            activeField={activeField}
            onSelectField={setActiveField}
            values={{
              title,
              subtitle,
              category_slug: categorySlug,
              categoryTitle: selectedCategoryTitle,
              dir,
              cover,
              imagesCount: images.length,
              overviewLength: overview.trim().length,
              specsCount: specs.filter((s) => s.label && s.value).length,
              video,
              published,
              sort_order: sortOrder,
            }}
          />
        </div>
      </div>

      <ConfirmModal
        open={discardModalOpen}
        title="Discard unsaved changes?"
        description="You have edits in this project that haven't been saved yet. Leaving now will discard them."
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
