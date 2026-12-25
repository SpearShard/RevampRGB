"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import localFont from "next/font/local";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { projectSlug } from "@/app/utils/projectSlugs";

export const panchangHeading = localFont({
  src: "../fonts/Panchang-Bold.woff2",
  display: "swap",
});

export type ProjectViewEditableField =
  | "title"
  | "subtitle"
  | "category_slug"
  | "dir"
  | "cover"
  | "images"
  | "overview"
  | "specs"
  | "video"
  | "published"
  | "sort_order";

export type ProjectViewItem = {
  title: string;
  subtitle?: string;
  dir: string;
  cover: string;
  images: string[];
  description: string[];
  video?: string;
};

export type ProjectViewCategory = {
  slug: string;
  title: string;
  projects: ProjectViewItem[];
};

export const RGB_SIGNATURES = [
  { hex: "#ff2433", soft: "rgba(255, 36, 51, 0.14)", mobileSoft: "rgba(255, 36, 51, 0.16)" },
  { hex: "#1ff261", soft: "rgba(31, 242, 97, 0.14)", mobileSoft: "rgba(31, 242, 97, 0.14)" },
  { hex: "#0056e6", soft: "rgba(0, 86, 230, 0.16)", mobileSoft: "rgba(0, 86, 230, 0.18)" },
] as const;

export function parseProjectDescription(descriptionItems: string[]): {
  metadata: Array<[string, string]>;
  mainDescription: string[];
} {
  const metadata: Array<[string, string]> = [];
  const mainDescription: string[] = [];

  descriptionItems.forEach((item) => {
    const match = item.match(/^\s*([^:\n-]+?)(?:\s*:\s*|\s+-\s+)(.+)$/);
    if (match && match[1].trim().length <= 36) {
      metadata.push([match[1].trim(), match[2].trim()]);
    } else {
      mainDescription.push(item);
    }
  });

  return { metadata, mainDescription };
}

function isEmbeddableVideo(url: string): boolean {
  return (
    url.includes("youtube.com") ||
    url.includes("youtube-nocookie.com") ||
    url.includes("vimeo.com")
  );
}

function MediaImg({
  src,
  alt,
  className,
  sizes,
  priority,
  isPreview,
}: {
  src: string;
  alt: string;
  className: string;
  sizes: string;
  priority?: boolean;
  isPreview: boolean;
}) {
  if (isPreview) {
    return (
      <img
        src={src}
        alt={alt}
        className={`absolute inset-0 h-full w-full ${className}`}
      />
    );
  }
  return (
    <Image
      src={src}
      alt={alt}
      fill
      priority={priority}
      sizes={sizes}
      className={className}
    />
  );
}

type InteractiveProps = {
  isPreview: boolean;
  activeField?: ProjectViewEditableField;
  onSelectField?: (field: ProjectViewEditableField) => void;
};

function useFieldInteractive({
  isPreview,
  activeField,
  onSelectField,
}: InteractiveProps) {
  const getFieldProps = (
    fields: ProjectViewEditableField[],
    label: string,
    targetField: ProjectViewEditableField = fields[0]
  ) => {
    if (!isPreview || !onSelectField) {
      return { className: "", onClick: undefined, title: undefined, badge: null };
    }
    const isActive = Boolean(activeField && fields.includes(activeField));
    return {
      className: `group/edit relative cursor-pointer transition-all duration-150 ${
        isActive
          ? "outline outline-2 outline-offset-4 outline-white/70 rounded-xl"
          : "hover:outline hover:outline-1 hover:outline-offset-4 hover:outline-white/35 rounded-xl"
      }`,
      onClick: (e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        onSelectField(targetField);
      },
      title: `Edit ${label}`,
      badge: (
        <span
          className={`pointer-events-none absolute -top-3 left-3 z-20 rounded-full px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.12em] transition-opacity duration-150 ${
            isActive
              ? "bg-white text-[#050505] opacity-100"
              : "bg-black/80 text-white/90 opacity-0 ring-1 ring-white/20 group-hover/edit:opacity-100"
          }`}
        >
          {label}
        </span>
      ),
    };
  };

  return { getFieldProps };
}

type DesktopViewProps = {
  project: ProjectViewItem;
  categoryTitle: string;
  categorySlug: string;
  selectedProjectSlug: string;
  chapterNumber: string;
  accentSoft: string;
  allCategories?: ProjectViewCategory[];
  mode?: "live" | "preview";
  activeField?: ProjectViewEditableField;
  onSelectField?: (field: ProjectViewEditableField) => void;
  onBackClick?: (e: React.MouseEvent<HTMLAnchorElement>) => void;
  onOpenLightbox?: (index: number) => void;
  pageRef?: React.RefObject<HTMLElement | null>;
};

export function ProjectDetailViewDesktop({
  project,
  categoryTitle,
  categorySlug,
  selectedProjectSlug,
  chapterNumber,
  accentSoft,
  allCategories = [],
  mode = "live",
  activeField,
  onSelectField,
  onBackClick,
  onOpenLightbox,
  pageRef,
}: DesktopViewProps) {
  const isPreview = mode === "preview";
  const { getFieldProps } = useFieldInteractive({
    isPreview,
    activeField,
    onSelectField,
  });

  const { metadata, mainDescription } = parseProjectDescription(
    project.description ?? []
  );

  const allMediaImages = project.images ?? [];
  const galleryImages = project.video ? allMediaImages : allMediaImages.slice(1);
  const imageRows: string[][] = [];
  for (let i = 0; i < galleryImages.length; i += 2) {
    imageRows.push(galleryImages.slice(i, i + 2));
  }

  const titleField = getFieldProps(["title"], "Title", "title");
  const subtitleField = getFieldProps(["subtitle"], "Subtitle", "subtitle");
  const categoryField = getFieldProps(
    ["category_slug", "sort_order", "dir", "published"],
    "Category & Order",
    "category_slug"
  );
  const coverField = getFieldProps(["cover"], "Cover Image", "cover");
  const overviewField = getFieldProps(["overview"], "Overview", "overview");
  const specsField = getFieldProps(["specs"], "Specifications", "specs");
  const videoField = getFieldProps(["video"], "Video Embed", "video");
  const galleryField = getFieldProps(["images"], "Gallery Images", "images");

  return (
    <main
      ref={pageRef}
      className={`relative isolate w-full overflow-x-hidden font-sans text-[#f4f4f6] selection:bg-white selection:text-[#050505] ${
        isPreview
          ? "min-h-[900px] bg-[#050507] px-8 pb-24 pt-12 lg:px-14"
          : "min-h-screen bg-transparent px-8 pb-32 pt-28 lg:px-14"
      }`}
    >
      <div
        aria-hidden="true"
        className={`pointer-events-none inset-0 -z-10 ${
          isPreview ? "absolute" : "fixed"
        }`}
        style={{
          background: `radial-gradient(circle at 76% 30%, ${accentSoft}, transparent 54%)`,
        }}
      />

      <div className="mx-auto max-w-[1440px]">
        {/* Top Bar */}
        <div className="detail-reveal mb-10 flex items-center justify-between gap-4">
          {isPreview ? (
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-[#090a0f]/75 px-4 py-2 text-[11px] font-medium uppercase tracking-[0.16em] text-white/85 backdrop-blur-md">
              <ArrowLeft size={14} />
              <span>Works</span>
            </div>
          ) : (
            <Link
              href="/project"
              onClick={onBackClick}
              className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-[#090a0f]/75 px-4 py-2 text-[11px] font-medium uppercase tracking-[0.16em] text-white/85 backdrop-blur-md transition-colors hover:border-white/30 hover:text-white"
            >
              <ArrowLeft size={14} />
              <span>Works</span>
            </Link>
          )}

          <div
            onClick={categoryField.onClick}
            title={categoryField.title}
            className={`inline-flex items-center gap-2 rounded-full border border-white/12 bg-[#090a0f]/70 px-3.5 py-1.5 text-[10px] uppercase tracking-[0.2em] text-white/65 backdrop-blur-md ${categoryField.className}`}
          >
            {categoryField.badge}
            <span>{categoryTitle || "Discipline"}</span>
            <span className="text-white/30">·</span>
            <span className="tabular-nums text-white/50">{chapterNumber}</span>
          </div>
        </div>

        {/* Hero Split */}
        <section className="detail-reveal grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-5 space-y-5">
            <div
              onClick={titleField.onClick}
              title={titleField.title}
              className={titleField.className}
            >
              {titleField.badge}
              <h1
                className={`${panchangHeading.className} text-[clamp(2rem,3.6vw,3.6rem)] uppercase leading-[0.98] tracking-[-0.02em] text-white`}
              >
                {project.title.trim() || "Untitled Project"}
              </h1>
            </div>

            {(project.subtitle?.trim() || isPreview) && (
              <div
                onClick={subtitleField.onClick}
                title={subtitleField.title}
                className={subtitleField.className}
              >
                {subtitleField.badge}
                <p
                  className={`text-lg font-light leading-relaxed ${
                    project.subtitle?.trim() ? "text-white/65" : "text-white/25 italic"
                  }`}
                >
                  {project.subtitle?.trim() || "Add a project subtitle…"}
                </p>
              </div>
            )}
          </div>

          <div className="lg:col-span-7">
            <div
              onClick={coverField.onClick}
              title={coverField.title}
              className={coverField.className}
            >
              {coverField.badge}
              <button
                type="button"
                onClick={isPreview ? undefined : () => onOpenLightbox?.(0)}
                className="group relative block aspect-[16/10] w-full cursor-pointer overflow-hidden rounded-[24px] border border-white/12 bg-[#0a0b10] shadow-[0_28px_80px_rgba(0,0,0,0.65)]"
              >
                {project.cover ? (
                  <MediaImg
                    src={project.cover}
                    alt={project.title || "Project cover"}
                    sizes="(min-width: 1024px) 60vw, 100vw"
                    priority
                    isPreview={isPreview}
                    className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-sm text-white/35">
                    No cover image selected
                  </div>
                )}
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent" />
                <span className="pointer-events-none absolute bottom-4 right-4 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/50 px-3.5 py-1.5 text-[11px] font-medium uppercase tracking-[0.14em] text-white/85 backdrop-blur-md">
                  <span>Expand</span>
                  <ArrowUpRight size={13} />
                </span>
              </button>
            </div>
          </div>
        </section>

        {/* Narrative & Credits */}
        {(mainDescription.length > 0 || metadata.length > 0 || isPreview) && (
          <section className="detail-reveal mt-16 grid grid-cols-1 gap-10 border-t border-white/10 pt-12 lg:grid-cols-12">
            <div
              onClick={overviewField.onClick}
              title={overviewField.title}
              className={`space-y-5 lg:col-span-7 ${overviewField.className}`}
            >
              {overviewField.badge}
              {mainDescription.length > 0 ? (
                mainDescription.map((paragraph, idx) => (
                  <p
                    key={idx}
                    className="text-[16px] font-light leading-[1.75] text-white/78"
                  >
                    {paragraph}
                  </p>
                ))
              ) : isPreview ? (
                <p className="text-[16px] font-light leading-[1.75] text-white/25 italic">
                  Add overview paragraphs describing the brief, concept, and execution…
                </p>
              ) : null}
            </div>

            {metadata.length > 0 ? (
              <div className="lg:col-span-4 lg:col-start-9">
                <div
                  onClick={specsField.onClick}
                  title={specsField.title}
                  className={specsField.className}
                >
                  {specsField.badge}
                  <div className="divide-y divide-white/10 rounded-[20px] border border-white/10 bg-[#090a0f]/90 px-5">
                    {metadata.map(([label, value], idx) => (
                      <div key={idx} className="py-3.5">
                        <div className="text-[10px] font-medium uppercase tracking-[0.2em] text-white/45">
                          {label}
                        </div>
                        <div className="mt-1 text-sm font-normal text-white/88">
                          {value}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : allMediaImages[0] ? (
              <div className="lg:col-span-4 lg:col-start-9">
                <div
                  onClick={specsField.onClick}
                  title={specsField.title}
                  className={specsField.className}
                >
                  {specsField.badge}
                  <div className="relative aspect-[4/5] overflow-hidden rounded-[22px] border border-white/10 bg-[#090a0f] shadow-[0_24px_70px_rgba(0,0,0,0.45)]">
                    <MediaImg
                      src={allMediaImages[0]}
                      alt={`${project.title} visual`}
                      sizes="(min-width: 1024px) 32vw, 100vw"
                      isPreview={isPreview}
                      className="object-cover"
                    />
                  </div>
                </div>
              </div>
            ) : isPreview ? (
              <div className="lg:col-span-4 lg:col-start-9">
                <div
                  onClick={specsField.onClick}
                  title={specsField.title}
                  className={`rounded-[20px] border border-dashed border-white/15 bg-[#090a0f]/70 p-6 text-xs text-white/35 ${specsField.className}`}
                >
                  {specsField.badge}
                  No specifications added yet. Click to add Location, Client, Year, or Area.
                </div>
              </div>
            ) : null}
          </section>
        )}

        {/* Optional Video Embed */}
        {project.video && (
          <section className="detail-reveal mt-14">
            <div
              onClick={videoField.onClick}
              title={videoField.title}
              className={videoField.className}
            >
              {videoField.badge}
              <div className="overflow-hidden rounded-[24px] border border-white/12 bg-black">
                {isEmbeddableVideo(project.video) ? (
                  <iframe
                    src={project.video}
                    title={`${project.title} video`}
                    className="aspect-video w-full"
                    allow="autoplay; fullscreen; picture-in-picture"
                    allowFullScreen
                  />
                ) : (
                  <video
                    src={project.video}
                    controls
                    playsInline
                    className="aspect-video w-full object-cover"
                  />
                )}
              </div>
            </div>
          </section>
        )}

        {/* Editorial Gallery */}
        {imageRows.length > 0 && (
          <section className="detail-reveal mt-16">
            <div
              onClick={galleryField.onClick}
              title={galleryField.title}
              className={`space-y-6 ${galleryField.className}`}
            >
              {galleryField.badge}
              {imageRows.map((row, rowIdx) => (
                <div
                  key={rowIdx}
                  className={`grid gap-6 ${
                    row.length === 2 ? "grid-cols-1 md:grid-cols-2" : "grid-cols-1"
                  }`}
                >
                  {row.map((src, colIdx) => {
                    const globalImgIdx = allMediaImages.indexOf(src);
                    return (
                      <button
                        key={`${rowIdx}-${colIdx}`}
                        type="button"
                        onClick={
                          isPreview
                            ? undefined
                            : () => onOpenLightbox?.(globalImgIdx >= 0 ? globalImgIdx : 0)
                        }
                        className="group relative block aspect-[16/10] w-full cursor-pointer overflow-hidden rounded-[22px] border border-white/10 bg-[#0a0b10]"
                      >
                        <MediaImg
                          src={src}
                          alt={`${project.title} view ${globalImgIdx + 1}`}
                          sizes="(min-width: 768px) 48vw, 100vw"
                          isPreview={isPreview}
                          className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                        />
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* All Projects & Sub-projects Directory (Live only) */}
        {!isPreview && allCategories.length > 0 && (
          <section className="detail-reveal mt-20 border-t border-white/10 pt-12">
            <div className="mb-6 text-[11px] font-medium uppercase tracking-[0.24em] text-white/45">
              All Projects
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {allCategories.map((cat) => (
                <div
                  key={cat.slug}
                  className="rounded-[20px] border border-white/10 bg-[#090a0f]/90 p-5"
                >
                  <div className="mb-3 text-[10px] font-medium uppercase tracking-[0.22em] text-white/50">
                    {cat.title}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {cat.projects.map((item) => {
                      const slug = projectSlug(item.dir);
                      const isCurrent =
                        cat.slug === categorySlug && slug === selectedProjectSlug;
                      return (
                        <Link
                          key={slug}
                          href={`/project/${cat.slug}/${slug}`}
                          className={`rounded-full px-3.5 py-1.5 text-xs transition-colors ${
                            isCurrent
                              ? "bg-white font-medium text-[#050505]"
                              : "border border-white/12 bg-white/[0.04] text-white/80 hover:border-white/30 hover:text-white"
                          }`}
                        >
                          {item.title}
                        </Link>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}

type MobileViewProps = {
  project: ProjectViewItem;
  categoryTitle: string;
  categorySlug: string;
  selectedProjectSlug: string;
  chapterNumber: string;
  accentSoft: string;
  contentReady?: boolean;
  allCategories?: ProjectViewCategory[];
  mode?: "live" | "preview";
  activeField?: ProjectViewEditableField;
  onSelectField?: (field: ProjectViewEditableField) => void;
  onBackClick?: () => void;
  onOpenLightbox?: (index: number) => void;
};

export function ProjectDetailViewMobile({
  project,
  categoryTitle,
  categorySlug,
  selectedProjectSlug,
  chapterNumber,
  accentSoft,
  contentReady = true,
  allCategories = [],
  mode = "live",
  activeField,
  onSelectField,
  onBackClick,
  onOpenLightbox,
}: MobileViewProps) {
  const isPreview = mode === "preview";
  const { getFieldProps } = useFieldInteractive({
    isPreview,
    activeField,
    onSelectField,
  });

  const { metadata, mainDescription } = parseProjectDescription(
    project.description ?? []
  );

  const allMediaImages = project.images ?? [];
  const galleryImages = project.video ? allMediaImages : allMediaImages.slice(1);

  const titleField = getFieldProps(["title"], "Title", "title");
  const subtitleField = getFieldProps(["subtitle"], "Subtitle", "subtitle");
  const categoryField = getFieldProps(
    ["category_slug", "sort_order", "dir", "published"],
    "Category & Order",
    "category_slug"
  );
  const coverField = getFieldProps(["cover"], "Cover Image", "cover");
  const overviewField = getFieldProps(["overview"], "Overview", "overview");
  const specsField = getFieldProps(["specs"], "Specifications", "specs");
  const videoField = getFieldProps(["video"], "Video Embed", "video");
  const galleryField = getFieldProps(["images"], "Gallery Images", "images");

  return (
    <main
      className={`relative isolate overflow-x-hidden px-4 font-sans text-[#f4f4f6] selection:bg-white selection:text-[#050505] ${
        isPreview
          ? "min-h-[844px] bg-[#050507] pb-12 pt-8"
          : "min-h-screen bg-transparent pb-4 pt-20"
      }`}
    >
      <div
        aria-hidden="true"
        className={`pointer-events-none inset-0 -z-10 ${
          isPreview ? "absolute" : "fixed"
        }`}
        style={{
          background: `radial-gradient(ellipse at 50% 10%, ${accentSoft}, transparent 60%)`,
        }}
      />

      <div className="mb-5 flex items-center justify-between">
        <button
          type="button"
          onClick={isPreview ? undefined : onBackClick}
          className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-[#090a0f]/75 px-3.5 py-2 text-[11px] font-medium uppercase tracking-[0.16em] text-white/85 backdrop-blur-md active:scale-95"
        >
          <ArrowLeft size={14} />
          <span>Works</span>
        </button>

        <div
          onClick={categoryField.onClick}
          title={categoryField.title}
          className={`inline-flex items-center gap-2 rounded-full border border-white/12 bg-[#090a0f]/70 px-3 py-1.5 text-[10px] uppercase tracking-[0.18em] text-white/65 backdrop-blur-md ${categoryField.className}`}
        >
          {categoryField.badge}
          <span>{categoryTitle || "Discipline"}</span>
          <span className="text-white/30">·</span>
          <span className="tabular-nums text-white/50">{chapterNumber}</span>
        </div>
      </div>

      <header className="mb-5 space-y-2">
        <div
          onClick={titleField.onClick}
          title={titleField.title}
          className={titleField.className}
        >
          {titleField.badge}
          <h1 className="text-[clamp(2rem,8.5vw,3rem)] font-medium leading-[0.98] tracking-[-0.03em] text-white">
            {project.title.trim() || "Untitled Project"}
          </h1>
        </div>
        {(project.subtitle?.trim() || isPreview) && (
          <div
            onClick={subtitleField.onClick}
            title={subtitleField.title}
            className={subtitleField.className}
          >
            {subtitleField.badge}
            <p
              className={`text-sm font-light leading-relaxed ${
                project.subtitle?.trim() ? "text-white/65" : "text-white/25 italic"
              }`}
            >
              {project.subtitle?.trim() || "Add a project subtitle…"}
            </p>
          </div>
        )}
      </header>

      <div
        onClick={coverField.onClick}
        title={coverField.title}
        className={coverField.className}
      >
        {coverField.badge}
        <button
          type="button"
          onClick={isPreview ? undefined : () => onOpenLightbox?.(0)}
          className="relative block aspect-[4/3] w-full overflow-hidden rounded-[22px] border border-white/12 bg-[#090a0f] shadow-[0_20px_60px_rgba(0,0,0,0.6)]"
        >
          {project.cover ? (
            <MediaImg
              src={project.cover}
              alt={project.title || "Project cover"}
              sizes="100vw"
              priority
              isPreview={isPreview}
              className="object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-xs text-white/35">
              No cover image selected
            </div>
          )}
          <span className="pointer-events-none absolute bottom-3 right-3 inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/20 bg-black/50 text-white/85 backdrop-blur-md">
            <ArrowUpRight size={14} />
          </span>
        </button>
      </div>

      <div
        className={`mt-7 space-y-7 transition-opacity duration-500 ${
          contentReady ? "opacity-100" : "opacity-0"
        }`}
      >
        {(mainDescription.length > 0 || isPreview) && (
          <div
            onClick={overviewField.onClick}
            title={overviewField.title}
            className={overviewField.className}
          >
            {overviewField.badge}
            <section className="space-y-3.5 rounded-[20px] border border-white/10 bg-[#090a0f]/90 p-5">
              {mainDescription.length > 0 ? (
                mainDescription.map((paragraph, idx) => (
                  <p
                    key={idx}
                    className="text-[13.5px] font-light leading-[1.7] text-white/80"
                  >
                    {paragraph}
                  </p>
                ))
              ) : (
                <p className="text-[13.5px] font-light leading-[1.7] text-white/25 italic">
                  Add overview paragraphs describing the project…
                </p>
              )}
            </section>
          </div>
        )}

        {metadata.length > 0 ? (
          <div
            onClick={specsField.onClick}
            title={specsField.title}
            className={specsField.className}
          >
            {specsField.badge}
            <section className="divide-y divide-white/10 rounded-[20px] border border-white/10 bg-[#090a0f]/90 px-5">
              {metadata.map(([label, value], idx) => (
                <div key={idx} className="py-3">
                  <div className="text-[9.5px] font-medium uppercase tracking-[0.2em] text-white/45">
                    {label}
                  </div>
                  <div className="mt-0.5 text-xs font-normal text-white/90">
                    {value}
                  </div>
                </div>
              ))}
            </section>
          </div>
        ) : allMediaImages[0] ? (
          <div
            onClick={specsField.onClick}
            title={specsField.title}
            className={specsField.className}
          >
            {specsField.badge}
            <section className="relative aspect-[4/3] overflow-hidden rounded-[20px] border border-white/10 bg-[#090a0f]">
              <MediaImg
                src={allMediaImages[0]}
                alt={`${project.title} visual`}
                sizes="100vw"
                isPreview={isPreview}
                className="object-cover"
              />
            </section>
          </div>
        ) : isPreview ? (
          <div
            onClick={specsField.onClick}
            title={specsField.title}
            className={`rounded-[20px] border border-dashed border-white/15 bg-[#090a0f]/70 p-4 text-xs text-white/35 ${specsField.className}`}
          >
            {specsField.badge}
            No specifications added yet.
          </div>
        ) : null}

        {project.video && (
          <div
            onClick={videoField.onClick}
            title={videoField.title}
            className={videoField.className}
          >
            {videoField.badge}
            <section className="overflow-hidden rounded-[20px] border border-white/12 bg-black">
              {isEmbeddableVideo(project.video) ? (
                <iframe
                  src={project.video}
                  title={`${project.title} video`}
                  className="aspect-video w-full"
                  allow="autoplay; fullscreen; picture-in-picture"
                  allowFullScreen
                />
              ) : (
                <video
                  src={project.video}
                  controls
                  playsInline
                  className="aspect-video w-full object-cover"
                />
              )}
            </section>
          </div>
        )}

        {galleryImages.length > 0 && (
          <div
            onClick={galleryField.onClick}
            title={galleryField.title}
            className={galleryField.className}
          >
            {galleryField.badge}
            <section className="grid grid-cols-2 gap-3">
              {galleryImages.map((src, idx) => {
                const globalImgIdx = allMediaImages.indexOf(src);
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={
                      isPreview
                        ? undefined
                        : () => onOpenLightbox?.(globalImgIdx >= 0 ? globalImgIdx : 0)
                    }
                    className="relative aspect-[4/3] w-full overflow-hidden rounded-[16px] border border-white/10 bg-[#090a0f]"
                  >
                    <MediaImg
                      src={src}
                      alt={`${project.title} view ${idx + 2}`}
                      sizes="50vw"
                      isPreview={isPreview}
                      className="object-cover"
                    />
                  </button>
                );
              })}
            </section>
          </div>
        )}

        {!isPreview && allCategories.length > 0 && (
          <section className="space-y-4 border-t border-white/10 pt-6">
            <div className="text-[10px] font-medium uppercase tracking-[0.22em] text-white/45">
              All Projects
            </div>
            <div className="space-y-3">
              {allCategories.map((cat) => (
                <div
                  key={cat.slug}
                  className="rounded-[18px] border border-white/10 bg-[#090a0f]/90 p-4"
                >
                  <div className="mb-2.5 text-[10px] font-medium uppercase tracking-[0.2em] text-white/50">
                    {cat.title}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {cat.projects.map((item) => {
                      const slug = projectSlug(item.dir);
                      const isCurrent =
                        cat.slug === categorySlug && slug === selectedProjectSlug;
                      return (
                        <Link
                          key={slug}
                          href={`/project/${cat.slug}/${slug}`}
                          className={`rounded-full px-3 py-1.5 text-xs transition-colors ${
                            isCurrent
                              ? "bg-white font-medium text-[#050505]"
                              : "border border-white/12 bg-white/[0.04] text-white/80 active:bg-white/15"
                          }`}
                        >
                          {item.title}
                        </Link>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
