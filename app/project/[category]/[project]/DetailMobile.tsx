"use client";

import { use, useCallback, useEffect, useRef, useState } from "react";
import { notFound, useRouter } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight, X } from "lucide-react";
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
  { soft: "rgba(255, 36, 51, 0.16)" },
  { soft: "rgba(31, 242, 97, 0.14)" },
  { soft: "rgba(0, 86, 230, 0.18)" },
];

export default function DetailMobile({ params }: PageProps) {
  const router = useRouter();
  const { category: categorySlug, project: selectedProjectSlug } = use(params);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [contentReady, setContentReady] = useState(false);

  const [zoomScale, setZoomScale] = useState(1);
  const [panOffset, setPanOffset] = useState({ x: 0, y: 0 });
  const pinchRef = useRef<{ dist: number; startScale: number } | null>(null);
  const panRef = useRef<{ x: number; y: number; startX: number; startY: number } | null>(null);
  const lastTapRef = useRef(0);
  const sliderRef = useRef<HTMLDivElement>(null);
  const isProgrammaticScrollRef = useRef(false);
  const isTouchingSliderRef = useRef(false);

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

  const allCategories = Object.entries(projectsData)
    .filter(([, val]) => val && typeof val === "object" && "projects" in val && Array.isArray((val as ProjectCategory).projects))
    .map(([key, val]) => ({
      slug: key,
      title: (val as ProjectCategory).title,
      projects: (val as ProjectCategory).projects,
    }));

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

  const closeLightbox = useCallback(() => {
    setLightboxIndex(null);
    setZoomScale(1);
    setPanOffset({ x: 0, y: 0 });
  }, []);

  const selectLightboxSlide = useCallback(
    (idx: number) => {
      if (allMediaImages.length === 0) return;
      const clamped = Math.max(0, Math.min(allMediaImages.length - 1, idx));
      setLightboxIndex(clamped);
      setZoomScale(1);
      setPanOffset({ x: 0, y: 0 });
    },
    [allMediaImages.length]
  );

  useEffect(() => {
    if (lightboxIndex === null || !sliderRef.current || isTouchingSliderRef.current) return;
    const el = sliderRef.current;
    const step = 48;
    isProgrammaticScrollRef.current = true;
    el.scrollTo({ left: lightboxIndex * step, behavior: "smooth" });
    const t = window.setTimeout(() => {
      isProgrammaticScrollRef.current = false;
    }, 280);
    return () => window.clearTimeout(t);
  }, [lightboxIndex]);

  useEffect(() => {
    if (lightboxIndex === null) return;
    const previousOverflow = document.body.style.overflow;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "ArrowRight") selectLightboxSlide(lightboxIndex + 1);
      if (event.key === "ArrowLeft") selectLightboxSlide(lightboxIndex - 1);
      if (event.key === "Escape") closeLightbox();
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [lightboxIndex, selectLightboxSlide, closeLightbox]);

  if (!category || !("projects" in category) || !project) return notFound();

  const chapterNumber = String(currentProjectIndex + 1).padStart(2, "0");

  return (
    <main className="relative isolate min-h-screen overflow-x-hidden bg-transparent px-4 pb-4 pt-20 font-sans text-[#f4f4f6] selection:bg-white selection:text-[#050505]">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10"
        style={{
          background: `radial-gradient(ellipse at 50% 10%, ${accent.soft}, transparent 60%)`,
        }}
      />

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
          <span>{category.title}</span>
          <span className="text-white/30">·</span>
          <span className="tabular-nums text-white/50">{chapterNumber}</span>
        </div>
      </div>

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

      <button
        type="button"
        onClick={() => selectLightboxSlide(0)}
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
                  onClick={() => selectLightboxSlide(globalImgIdx >= 0 ? globalImgIdx : 0)}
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

        <section className="space-y-4 border-t border-white/10 pt-6">
          <div className="text-[10px] font-medium uppercase tracking-[0.22em] text-white/45">
            All Projects
          </div>
          <div className="space-y-3">
            {allCategories.map((cat) => (
              <div
                key={cat.slug}
                className="rounded-[18px] border border-white/10 bg-[#090a0f]/60 p-4 backdrop-blur-md"
              >
                <div className="mb-2.5 text-[10px] font-medium uppercase tracking-[0.2em] text-white/50">
                  {cat.title}
                </div>
                <div className="flex flex-wrap gap-2">
                  {cat.projects.map((item) => {
                    const slug = projectSlug(item.dir);
                    const isCurrent = cat.slug === categorySlug && slug === selectedProjectSlug;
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
      </div>

      {lightboxIndex !== null && allMediaImages[lightboxIndex] && (
        <div
          className="fixed inset-0 z-[100] bg-black/95 backdrop-blur-xl"
          onClick={closeLightbox}
        >
          <div
            className="fixed inset-0 overflow-hidden"
            style={{ touchAction: "none" }}
            onClick={(e) => e.stopPropagation()}
            onTouchStart={(e) => {
              if (e.touches.length === 2) {
                const dx = e.touches[0].clientX - e.touches[1].clientX;
                const dy = e.touches[0].clientY - e.touches[1].clientY;
                pinchRef.current = { dist: Math.hypot(dx, dy), startScale: zoomScale };
                panRef.current = null;
              } else if (e.touches.length === 1) {
                const now = Date.now();
                if (now - lastTapRef.current < 260) {
                  setZoomScale((s) => (s > 1.2 ? 1 : 2.3));
                  setPanOffset({ x: 0, y: 0 });
                  lastTapRef.current = 0;
                  return;
                }
                lastTapRef.current = now;
                panRef.current = {
                  x: e.touches[0].clientX,
                  y: e.touches[0].clientY,
                  startX: panOffset.x,
                  startY: panOffset.y,
                };
              }
            }}
            onTouchMove={(e) => {
              if (e.touches.length === 2 && pinchRef.current) {
                const dx = e.touches[0].clientX - e.touches[1].clientX;
                const dy = e.touches[0].clientY - e.touches[1].clientY;
                const next = Math.max(
                  1,
                  Math.min(4.5, (Math.hypot(dx, dy) / Math.max(10, pinchRef.current.dist)) * pinchRef.current.startScale)
                );
                setZoomScale(next);
                if (next <= 1.02) setPanOffset({ x: 0, y: 0 });
              } else if (e.touches.length === 1 && panRef.current && zoomScale > 1.05) {
                const dx = e.touches[0].clientX - panRef.current.x;
                const dy = e.touches[0].clientY - panRef.current.y;
                setPanOffset({
                  x: Math.max(-320, Math.min(320, panRef.current.startX + dx)),
                  y: Math.max(-320, Math.min(320, panRef.current.startY + dy)),
                });
              }
            }}
            onTouchEnd={(e) => {
              if (e.touches.length < 2) pinchRef.current = null;
              if (e.touches.length === 0 && panRef.current && zoomScale <= 1.05) {
                const dx = e.changedTouches[0].clientX - panRef.current.x;
                if (Math.abs(dx) > 42) {
                  selectLightboxSlide(lightboxIndex + (dx < 0 ? 1 : -1));
                }
                panRef.current = null;
              }
            }}
          >
            <div
              className="flex h-full w-full transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform"
              style={{ transform: `translate3d(-${lightboxIndex * 100}%, 0, 0)` }}
            >
              {allMediaImages.map((src, idx) => {
                const isActive = idx === lightboxIndex;
                return (
                  <div
                    key={idx}
                    className="relative flex h-full w-full shrink-0 items-center justify-center px-3 pb-36 pt-20"
                  >
                    <div
                      className="relative h-full w-full transition-transform duration-150 ease-out"
                      style={
                        isActive
                          ? {
                              transform: `translate3d(${panOffset.x}px, ${panOffset.y}px, 0) scale(${zoomScale})`,
                            }
                          : undefined
                      }
                    >
                      <Image
                        src={src}
                        alt={`${project.title} ${idx + 1}`}
                        fill
                        sizes="100vw"
                        className="object-contain"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div
            onClick={(e) => e.stopPropagation()}
            className="fixed left-4 right-4 top-16 z-20 flex items-center justify-between"
          >
            <span className="rounded-full border border-white/15 bg-[#090a0f]/80 px-3 py-1 text-[10.5px] font-medium tabular-nums tracking-[0.14em] text-white/80 backdrop-blur-md">
              {String(lightboxIndex + 1).padStart(2, "0")} / {String(allMediaImages.length).padStart(2, "0")} · Pinch to zoom
            </span>
            <button
              type="button"
              onClick={closeLightbox}
              aria-label="Close preview"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-[#090a0f]/85 text-white backdrop-blur-md active:scale-95"
            >
              <X size={16} />
            </button>
          </div>

          {allMediaImages.length > 1 && (
            <div
              onClick={(e) => e.stopPropagation()}
              className={`fixed bottom-14 left-4 right-4 z-20 mx-auto max-w-[330px] rounded-[22px] border border-white/12 bg-[#08090e]/85 pb-2.5 pt-2.5 shadow-[0_18px_40px_rgba(0,0,0,0.65)] backdrop-blur-xl transition-all duration-250 ease-out ${zoomScale > 1.04 ? "pointer-events-none translate-y-6 opacity-0" : "pointer-events-auto translate-y-0 opacity-100"}`}
            >
              <div className="flex items-center justify-between px-4 pb-1">
                <span className="text-[9.5px] font-medium uppercase tracking-[0.2em] text-white/60">
                  Gallery
                </span>
                <span className="text-[10px] tabular-nums text-white/50">
                  {String(lightboxIndex + 1).padStart(2, "0")}/{String(allMediaImages.length).padStart(2, "0")}
                </span>
              </div>

              <div
                ref={sliderRef}
                style={{ touchAction: "pan-x" }}
                onTouchStart={(e) => { e.stopPropagation(); isTouchingSliderRef.current = true; }}
                onTouchMove={(e) => { e.stopPropagation(); isTouchingSliderRef.current = true; }}
                onTouchEnd={(e) => { e.stopPropagation(); isTouchingSliderRef.current = false; const el = sliderRef.current; if (el) { const idx = Math.max(0, Math.min(allMediaImages.length - 1, Math.round(el.scrollLeft / 48))); el.scrollTo({ left: idx * 48, behavior: "smooth" }); } }}
                onTouchCancel={() => { isTouchingSliderRef.current = false; }}
                onScroll={() => {
                  if (isProgrammaticScrollRef.current) return;
                  const el = sliderRef.current;
                  if (!el) return;
                  const idx = Math.round(el.scrollLeft / 48);
                  if (idx !== lightboxIndex && idx >= 0 && idx < allMediaImages.length) {
                    setLightboxIndex(idx);
                    setZoomScale(1);
                    setPanOffset({ x: 0, y: 0 });
                  }
                }}
                className="flex w-full items-end overflow-x-auto py-1 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
              >
                <div className="w-[calc(50%-24px)] shrink-0" aria-hidden="true" />
                {allMediaImages.map((_, idx) => {
                  const active = idx === lightboxIndex;
                  const near = Math.abs(idx - lightboxIndex) === 1;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => selectLightboxSlide(idx)}
                      aria-label={`View image ${idx + 1}`}
                      className="flex h-8 w-[48px] shrink-0 snap-center items-end justify-between px-1.5"
                    >
                      <span className="h-2 w-px bg-white/20" />
                      <span className="h-3 w-px bg-white/30" />
                      <span
                        className={`rounded-full transition-all duration-200 ${
                          active
                            ? "h-7 w-[2.5px] bg-white shadow-[0_0_12px_rgba(255,255,255,0.85)]"
                            : near
                              ? "h-5 w-[1.5px] bg-white/60"
                              : "h-3.5 w-[1.5px] bg-white/35"
                        }`}
                      />
                      <span className="h-3 w-px bg-white/30" />
                      <span className="h-2 w-px bg-white/20" />
                    </button>
                  );
                })}
                <div className="w-[calc(50%-24px)] shrink-0" aria-hidden="true" />
              </div>

              <div className="text-center text-[9px] uppercase tracking-[0.22em] text-white/40">
                ← Slide →
              </div>
            </div>
          )}
        </div>
      )}
    </main>
  );
}
