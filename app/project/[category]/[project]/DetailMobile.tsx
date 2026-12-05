"use client";

import { use, useCallback, useEffect, useState } from "react";
import { notFound, useRouter } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowRight, ArrowUpRight, X } from "lucide-react";
import projectsData from "@/app/data/projects.json";
import { projectSlug } from "@/app/utils/projectSlugs";

type Project = {
  title: string;
  subtitle?: string;
  dir: string;
  cover: string;
  images: string[];
  description: string[];
  video?: string;
};

type ProjectCategory = {
  title: string;
  projects: Project[];
};

type PageProps = {
  params: Promise<{ category: string; project: string }>;
};

const RGB_SIGNATURES = [
  { hex: "#ff2433", soft: "rgba(255, 36, 51, 0.16)" },
  { hex: "#1ff261", soft: "rgba(31, 242, 97, 0.14)" },
  { hex: "#0056e6", soft: "rgba(0, 86, 230, 0.18)" },
];

export default function DetailMobile({ params }: PageProps) {
  const router = useRouter();
  const { category: categorySlug, project: selectedProjectSlug } = use(params);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [contentReady, setContentReady] = useState(false);

  const category = projectsData[
    categorySlug as keyof typeof projectsData
  ] as ProjectCategory | undefined;

  const project = category?.projects?.find(
    (item) => projectSlug(item.dir) === selectedProjectSlug
  );

  let globalShardIndex = 0;
  let runningIdx = 0;
  for (const [catKey, catVal] of Object.entries(projectsData)) {
    const cat = catVal as Partial<ProjectCategory>;
    if (!Array.isArray(cat.projects)) continue;
    for (const item of cat.projects) {
      if (catKey === categorySlug && projectSlug(item.dir) === selectedProjectSlug) {
        globalShardIndex = runningIdx;
      }
      runningIdx += 1;
    }
  }
  const accent = RGB_SIGNATURES[globalShardIndex % RGB_SIGNATURES.length];

  useEffect(() => {
    setContentReady(false);
    const timer = window.setTimeout(() => setContentReady(true), 680);
    return () => window.clearTimeout(timer);
  }, [selectedProjectSlug]);

  useEffect(() => {
    if (!project) return;
    window.dispatchEvent(
      new CustomEvent("rgb:enter-detail", {
        detail: { href: `/project/${categorySlug}/${selectedProjectSlug}` },
      })
    );
  }, [categorySlug, selectedProjectSlug, project]);

  const descriptionItems = project?.description ?? [];
  const metadata: Array<[string, string]> = [];
  const mainDescription: string[] = [];

  descriptionItems.forEach((item) => {
    const match = item.match(/^\s*([^:]+?)\s*[-:]\s*(.+)$/);
    if (match && match[1].trim().length <= 36) {
      metadata.push([match[1].trim(), match[2].trim()]);
    } else {
      mainDescription.push(item);
    }
  });

  const allMediaImages = project?.images ?? [];
  const galleryImages = project?.video ? allMediaImages : allMediaImages.slice(1);
  const currentProjectIndex =
    category?.projects.findIndex((item) => item.title === project?.title) ?? -1;
  const previousProject =
    currentProjectIndex > 0 ? category?.projects[currentProjectIndex - 1] ?? null : null;
  const nextProject =
    category && currentProjectIndex >= 0
      ? category.projects[currentProjectIndex + 1] ?? null
      : null;

  const showNext = useCallback(() => {
    if (lightboxIndex === null || allMediaImages.length === 0) return;
    setLightboxIndex((current) =>
      current === null ? null : (current + 1) % allMediaImages.length
    );
  }, [lightboxIndex, allMediaImages.length]);

  const showPrev = useCallback(() => {
    if (lightboxIndex === null || allMediaImages.length === 0) return;
    setLightboxIndex((current) =>
      current === null
        ? null
        : (current - 1 + allMediaImages.length) % allMediaImages.length
    );
  }, [lightboxIndex, allMediaImages.length]);

  const closeLightbox = useCallback(() => setLightboxIndex(null), []);

  useEffect(() => {
    if (lightboxIndex === null) return;
    const previousOverflow = document.body.style.overflow;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "ArrowRight") showNext();
      if (event.key === "ArrowLeft") showPrev();
      if (event.key === "Escape") closeLightbox();
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [lightboxIndex, showNext, showPrev, closeLightbox]);

  if (!category || !("projects" in category) || !project) return notFound();

  const chapterNumber = String(currentProjectIndex + 1).padStart(2, "0");

  return (
    <main className="relative isolate min-h-screen overflow-x-hidden bg-transparent px-4 pb-20 pt-20 font-sans text-[#f4f4f6] selection:bg-white selection:text-[#050505]">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10"
        style={{
          background: `radial-gradient(ellipse at 50% 10%, ${accent.soft}, transparent 60%)`,
        }}
      />

      {/* Top Navigation */}
      <div className="mb-5 flex items-center justify-between">
        <button
          type="button"
          onClick={() => {
            window.dispatchEvent(new CustomEvent("rgb:enter-project"));
            router.push("/project");
          }}
          className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-[#090a0f]/75 px-3.5 py-2 text-[11px] font-medium uppercase tracking-[0.16em] text-white/85 backdrop-blur-md active:scale-95"
        >
          <ArrowLeft size={14} />
          <span>Works</span>
        </button>

        <div className="inline-flex items-center gap-2 rounded-full border border-white/12 bg-[#090a0f]/70 px-3 py-1.5 text-[10px] uppercase tracking-[0.18em] text-white/65 backdrop-blur-md">
          <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: accent.hex }} />
          <span>{category.title}</span>
          <span className="text-white/30">·</span>
          <span className="tabular-nums text-white/50">{chapterNumber}</span>
        </div>
      </div>

      {/* Title Header */}
      <header className="mb-5 space-y-2">
        <h1 className="text-[clamp(2rem,8.5vw,3rem)] font-medium leading-[0.98] tracking-[-0.03em] text-white">
          {project.title}
        </h1>
        {project.subtitle && (
          <p className="text-sm font-light leading-relaxed text-white/65">
            {project.subtitle}
          </p>
        )}
      </header>

      {/* Hero Cover Card */}
      <button
        type="button"
        onClick={() => setLightboxIndex(0)}
        className="relative block aspect-[4/3] w-full overflow-hidden rounded-[22px] border border-white/12 bg-[#090a0f] shadow-[0_20px_60px_rgba(0,0,0,0.6)]"
      >
        <Image
          src={project.cover}
          alt={project.title}
          fill
          priority
          sizes="100vw"
          className="object-cover"
        />
        <span className="pointer-events-none absolute bottom-3 right-3 inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/20 bg-black/50 text-white/85 backdrop-blur-md">
          <ArrowUpRight size={14} />
        </span>
      </button>

      {/* Narrative + Credits + Video + Gallery */}
      <div
        className={`mt-7 space-y-7 transition-opacity duration-500 ${
          contentReady ? "opacity-100" : "opacity-0"
        }`}
      >
        {mainDescription.length > 0 && (
          <section className="space-y-3.5 rounded-[20px] border border-white/10 bg-[#090a0f]/65 p-5 backdrop-blur-md">
            {mainDescription.map((paragraph, idx) => (
              <p key={idx} className="text-[13.5px] font-light leading-[1.7] text-white/80">
                {paragraph}
              </p>
            ))}
          </section>
        )}

        {metadata.length > 0 && (
          <section className="divide-y divide-white/10 rounded-[20px] border border-white/10 bg-[#090a0f]/65 px-5 backdrop-blur-md">
            {metadata.map(([label, value], idx) => (
              <div key={idx} className="py-3">
                <div className="text-[9.5px] font-medium uppercase tracking-[0.2em] text-white/45">
                  {label}
                </div>
                <div className="mt-0.5 text-xs font-normal text-white/90">{value}</div>
              </div>
            ))}
          </section>
        )}

        {project.video && (
          <section className="overflow-hidden rounded-[20px] border border-white/12 bg-black">
            {project.video.includes("youtube.com") || project.video.includes("vimeo.com") ? (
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
        )}

        {galleryImages.length > 0 && (
          <section className="grid grid-cols-2 gap-3">
            {galleryImages.map((src, idx) => {
              const globalImgIdx = allMediaImages.indexOf(src);
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setLightboxIndex(globalImgIdx >= 0 ? globalImgIdx : 0)}
                  className="relative aspect-[4/3] w-full overflow-hidden rounded-[16px] border border-white/10 bg-[#090a0f]"
                >
                  <Image
                    src={src}
                    alt={`${project.title} view ${idx + 2}`}
                    fill
                    sizes="50vw"
                    className="object-cover"
                  />
                </button>
              );
            })}
          </section>
        )}

        {(previousProject || nextProject) && (
          <nav className="flex items-center justify-between gap-3 border-t border-white/10 pt-5">
            {previousProject ? (
              <Link
                href={`/project/${categorySlug}/${projectSlug(previousProject.dir)}`}
                className="flex min-w-0 flex-1 items-center gap-2 rounded-[16px] border border-white/10 bg-[#090a0f]/65 px-3.5 py-3 backdrop-blur-md"
              >
                <ArrowLeft size={14} className="shrink-0 text-white/55" />
                <div className="min-w-0">
                  <div className="text-[9px] uppercase tracking-[0.18em] text-white/45">Prev</div>
                  <div className="truncate text-xs font-medium text-white">{previousProject.title}</div>
                </div>
              </Link>
            ) : (
              <div className="flex-1" />
            )}

            {nextProject && (
              <Link
                href={`/project/${categorySlug}/${projectSlug(nextProject.dir)}`}
                className="flex min-w-0 flex-1 items-center justify-end gap-2 rounded-[16px] border border-white/10 bg-[#090a0f]/65 px-3.5 py-3 text-right backdrop-blur-md"
              >
                <div className="min-w-0">
                  <div className="text-[9px] uppercase tracking-[0.18em] text-white/45">Next</div>
                  <div className="truncate text-xs font-medium text-white">{nextProject.title}</div>
                </div>
                <ArrowRight size={14} className="shrink-0 text-white/55" />
              </Link>
            )}
          </nav>
        )}
      </div>

      {/* Lightbox */}
      {lightboxIndex !== null && allMediaImages[lightboxIndex] && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/95 p-4 backdrop-blur-xl"
          onClick={closeLightbox}
        >
          <button
            type="button"
            onClick={closeLightbox}
            aria-label="Close lightbox"
            className="absolute right-4 top-4 z-10 flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white"
          >
            <X size={18} />
          </button>

          <div className="relative h-[74vh] w-full" onClick={(e) => e.stopPropagation()}>
            <Image
              src={allMediaImages[lightboxIndex]}
              alt={`${project.title} ${lightboxIndex + 1}`}
              fill
              sizes="100vw"
              className="object-contain"
            />
          </div>

          {allMediaImages.length > 1 && (
            <div
              className="absolute bottom-8 left-0 right-0 flex items-center justify-center gap-6"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={showPrev}
                aria-label="Previous image"
                className="flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-black/70 text-white"
              >
                <ArrowLeft size={18} />
              </button>
              <span className="text-xs tabular-nums text-white/60">
                {lightboxIndex + 1} / {allMediaImages.length}
              </span>
              <button
                type="button"
                onClick={showNext}
                aria-label="Next image"
                className="flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-black/70 text-white"
              >
                <ArrowRight size={18} />
              </button>
            </div>
          )}
        </div>
      )}
    </main>
  );
}
