"use client";

import { use, useCallback, useEffect, useRef, useState } from "react";
import { notFound, useRouter } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import localFont from "next/font/local";

const panchangHeading = localFont({ src: "../../../fonts/Panchang-Bold.woff2", display: "swap" });
import gsap from "gsap";
import { ArrowLeft, ArrowUpRight, X } from "lucide-react";
import { projectSlug } from "@/app/utils/projectSlugs";
import { useProjectsData } from "@/app/hooks/useProjectsData";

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
  { hex: "#ff2433", soft: "rgba(255, 36, 51, 0.14)" },
  { hex: "#1ff261", soft: "rgba(31, 242, 97, 0.14)" },
  { hex: "#0056e6", soft: "rgba(0, 86, 230, 0.16)" },
];

export default function DetailDesktop({ params }: PageProps) {
  const router = useRouter();
  const { projectsData, isLoaded } = useProjectsData();
  const { category: categorySlug, project: selectedProjectSlug } = use(params);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [zoomScale, setZoomScale] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const dragRef = useRef<{ x: number; y: number; panX: number; panY: number; moved: boolean } | null>(null);
  const slideDirRef = useRef<1 | -1>(1);
  const lightboxImgWrapRef = useRef<HTMLDivElement>(null);
  const lightboxBackdropRef = useRef<HTMLDivElement>(null);
  const zoomScaleRef = useRef(1);
  useEffect(() => {
    zoomScaleRef.current = zoomScale;
  }, [zoomScale]);
  const wheelCooldownRef = useRef(0);
  const [contentReady, setContentReady] = useState(false);
  const pageRef = useRef<HTMLElement>(null);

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

  const descriptionItems = project?.description ?? [];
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

  const allMediaImages = project?.images ?? [];
  const galleryImages = project?.video ? allMediaImages : allMediaImages.slice(1);
  const imageRows: string[][] = [];
  for (let i = 0; i < galleryImages.length; i += 2) {
    imageRows.push(galleryImages.slice(i, i + 2));
  }

  const currentProjectIndex =
    category?.projects.findIndex((item) => item.title === project?.title) ?? -1;

  const goToLightboxIndex = useCallback((nextIdx: number) => {
    setLightboxIndex((current) => {
      if (current === null) return nextIdx;
      if (nextIdx === current) return current;
      slideDirRef.current = nextIdx > current ? 1 : -1;
      return nextIdx;
    });
  }, []);

  const showNext = useCallback(() => {
    if (lightboxIndex === null || allMediaImages.length === 0) return;
    slideDirRef.current = 1;
    setLightboxIndex((current) =>
      current === null ? null : (current + 1) % allMediaImages.length
    );
  }, [lightboxIndex, allMediaImages.length]);

  const showPrev = useCallback(() => {
    if (lightboxIndex === null || allMediaImages.length === 0) return;
    slideDirRef.current = -1;
    setLightboxIndex((current) =>
      current === null
        ? null
        : (current - 1 + allMediaImages.length) % allMediaImages.length
    );
  }, [lightboxIndex, allMediaImages.length]);

  const closeLightbox = useCallback(() => {
    setZoomScale(1);
    setPan({ x: 0, y: 0 });
    setLightboxIndex(null);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    allMediaImages.forEach((src) => {
      const img = new window.Image();
      img.src = src;
    });
  }, [allMediaImages]);

  useEffect(() => {
    const backdrop = lightboxBackdropRef.current;
    if (!backdrop || lightboxIndex === null) return;

    const zoomAtPoint = (nextScale: number, clientX: number, clientY: number) => {
      const clamped = Math.max(1, Math.min(4, Number(nextScale.toFixed(2))));
      const prev = zoomScaleRef.current;
      if (clamped <= 1) {
        setZoomScale(1);
        setPan({ x: 0, y: 0 });
        return;
      }
      const wrap = lightboxImgWrapRef.current;
      if (wrap && clamped !== prev) {
        const rect = wrap.getBoundingClientRect();
        const cx = clientX - (rect.left + rect.width / 2);
        const cy = clientY - (rect.top + rect.height / 2);
        const ratio = clamped / prev;
        setPan((p) => ({
          x: cx - (cx - p.x) * ratio,
          y: cy - (cy - p.y) * ratio,
        }));
      }
      setZoomScale(clamped);
    };

    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey) {
        e.preventDefault();
        const factor = Math.exp(-e.deltaY * 0.008);
        zoomAtPoint(zoomScaleRef.current * factor, e.clientX, e.clientY);
        return;
      }
      if (zoomScaleRef.current > 1) return;
      if (Math.abs(e.deltaY) < 6) return;
      const now = performance.now();
      if (now - wheelCooldownRef.current < 220) return;
      wheelCooldownRef.current = now;
      if (e.deltaY > 0) showNext();
      else showPrev();
    };

    let gestureBaseScale = 1;
    const onGestureStart = (e: Event) => {
      e.preventDefault();
      gestureBaseScale = zoomScaleRef.current;
    };
    const onGestureChange = (e: Event) => {
      e.preventDefault();
      const ge = e as Event & { scale?: number; clientX?: number; clientY?: number };
      if (typeof ge.scale === "number") {
        zoomAtPoint(gestureBaseScale * ge.scale, ge.clientX ?? window.innerWidth / 2, ge.clientY ?? window.innerHeight / 2);
      }
    };

    backdrop.addEventListener("wheel", onWheel, { passive: false });
    backdrop.addEventListener("gesturestart", onGestureStart, { passive: false } as AddEventListenerOptions);
    backdrop.addEventListener("gesturechange", onGestureChange, { passive: false } as AddEventListenerOptions);
    return () => {
      backdrop.removeEventListener("wheel", onWheel);
      backdrop.removeEventListener("gesturestart", onGestureStart);
      backdrop.removeEventListener("gesturechange", onGestureChange);
    };
  }, [lightboxIndex, showNext, showPrev]);

  useEffect(() => {
    setZoomScale(1);
    setPan({ x: 0, y: 0 });
    if (lightboxIndex !== null && lightboxImgWrapRef.current) {
      gsap.fromTo(
        lightboxImgWrapRef.current,
        { y: slideDirRef.current * 56, opacity: 0.2 },
        { y: 0, opacity: 1, duration: 0.34, ease: "power3.out", overwrite: "auto" }
      );
    }
  }, [lightboxIndex]);

  useEffect(() => {
    setContentReady(false);
    const timer = setTimeout(() => setContentReady(true), 760);
    return () => clearTimeout(timer);
  }, [categorySlug, selectedProjectSlug]);

  useEffect(() => {
    if (!contentReady || !pageRef.current) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        ".detail-reveal",
        { opacity: 0, y: 20 },
        {
          opacity: 1,
          y: 0,
          duration: 0.75,
          stagger: 0.06,
          ease: "power3.out",
          clearProps: "transform",
        }
      );
    }, pageRef);
    return () => ctx.revert();
  }, [contentReady]);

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

  if (!isLoaded && (!category || !project)) return null;
  if (!category || !("projects" in category) || !project) return notFound();

  const chapterNumber = String(currentProjectIndex + 1).padStart(2, "0");

  const handleBackToProjects = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    window.dispatchEvent(new CustomEvent("rgb:enter-project"));
    setTimeout(() => router.push("/project"), 240);
  };

  if (!contentReady) {
    return (
      <main className="relative isolate min-h-screen w-full overflow-x-hidden bg-transparent px-8 pb-28 pt-28 text-white">
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 -z-10"
          style={{ background: `radial-gradient(circle at 76% 30%, ${accent.soft}, transparent 54%)` }}
        />
      </main>
    );
  }

  return (
    <main
      ref={pageRef}
      className="relative isolate min-h-screen w-full overflow-x-hidden bg-transparent px-8 pb-32 pt-28 font-sans text-[#f4f4f6] selection:bg-white selection:text-[#050505] lg:px-14"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10"
        style={{ background: `radial-gradient(circle at 76% 30%, ${accent.soft}, transparent 54%)` }}
      />

      <div className="mx-auto max-w-[1440px]">
        {/* Top Bar */}
        <div className="detail-reveal mb-10 flex items-center justify-between gap-4">
          <Link
            href="/project"
            onClick={handleBackToProjects}
            className="inline-flex items-center gap-2.5 rounded-full border border-white/12 bg-[#090a0f]/75 px-4 py-2 text-xs font-medium uppercase tracking-[0.16em] text-white/80 backdrop-blur-md transition-colors hover:border-white/30 hover:bg-white hover:text-[#050505]"
          >
            <ArrowLeft size={14} strokeWidth={1.75} />
            <span>Works</span>
          </Link>

          <div className="inline-flex items-center gap-2.5 rounded-full border border-white/10 bg-[#090a0f]/70 px-4 py-2 text-[11px] uppercase tracking-[0.2em] text-white/65 backdrop-blur-md">
            <span>{category.title}</span>
            <span className="text-white/30">·</span>
            <span className="tabular-nums text-white/50">{chapterNumber}</span>
          </div>
        </div>

        {/* Hero Split */}
        <section className="detail-reveal grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-5 space-y-5">
            <h1 className={`${panchangHeading.className} text-[clamp(2rem,3.6vw,3.6rem)] uppercase leading-[0.98] tracking-[-0.02em] text-white`}>
              {project.title}
            </h1>
            {project.subtitle && (
              <p className="text-lg font-light leading-relaxed text-white/65">
                {project.subtitle}
              </p>
            )}
          </div>

          <div className="lg:col-span-7">
            <button
              type="button"
              onClick={() => setLightboxIndex(0)}
              className="group relative block aspect-[16/10] w-full cursor-pointer overflow-hidden rounded-[24px] border border-white/12 bg-[#0a0b10] shadow-[0_28px_80px_rgba(0,0,0,0.65)]"
            >
              <Image
                src={project.cover}
                alt={project.title}
                fill
                priority
                sizes="(min-width: 1024px) 60vw, 100vw"
                className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent" />
              <span className="pointer-events-none absolute bottom-4 right-4 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/50 px-3.5 py-1.5 text-[11px] font-medium uppercase tracking-[0.14em] text-white/85 backdrop-blur-md">
                <span>Expand</span>
                <ArrowUpRight size={13} />
              </span>
            </button>
          </div>
        </section>

        {/* Narrative & Credits */}
        {(mainDescription.length > 0 || metadata.length > 0) && (
          <section className="detail-reveal mt-16 grid grid-cols-1 gap-10 border-t border-white/10 pt-12 lg:grid-cols-12">
            <div className="space-y-5 lg:col-span-7">
              {mainDescription.map((paragraph, idx) => (
                <p key={idx} className="text-[16px] font-light leading-[1.75] text-white/78">
                  {paragraph}
                </p>
              ))}
            </div>

            {metadata.length > 0 ? (
              <div className="lg:col-span-4 lg:col-start-9">
                <div className="divide-y divide-white/10 rounded-[20px] border border-white/10 bg-[#090a0f]/90 px-5">
                  {metadata.map(([label, value], idx) => (
                    <div key={idx} className="py-3.5">
                      <div className="text-[10px] font-medium uppercase tracking-[0.2em] text-white/45">
                        {label}
                      </div>
                      <div className="mt-1 text-sm font-normal text-white/88">{value}</div>
                    </div>
                  ))}
                </div>
              </div>
            ) : allMediaImages[0] ? (
              <div className="lg:col-span-4 lg:col-start-9">
                <div className="relative aspect-[4/5] overflow-hidden rounded-[22px] border border-white/10 bg-[#090a0f] shadow-[0_24px_70px_rgba(0,0,0,0.45)]">
                  <Image src={allMediaImages[0]} alt={project.title + " visual"} fill sizes="(min-width: 1024px) 32vw, 100vw" className="object-cover" />
                </div>
              </div>
            ) : null}
          </section>
        )}

        {/* Optional Video Embed */}
        {project.video && (
          <section className="detail-reveal mt-14 overflow-hidden rounded-[24px] border border-white/12 bg-black">
            {(project.video.includes("youtube.com") || project.video.includes("youtube-nocookie.com")) || project.video.includes("vimeo.com") ? (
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

        {/* Editorial Gallery */}
        {imageRows.length > 0 && (
          <section className="detail-reveal mt-16 space-y-6">
            {imageRows.map((row, rowIdx) => (
              <div
                key={rowIdx}
                className={`grid gap-6 ${row.length === 2 ? "grid-cols-1 md:grid-cols-2" : "grid-cols-1"}`}
              >
                {row.map((src, colIdx) => {
                  const globalImgIdx = allMediaImages.indexOf(src);
                  return (
                    <button
                      key={`${rowIdx}-${colIdx}`}
                      type="button"
                      onClick={() => setLightboxIndex(globalImgIdx >= 0 ? globalImgIdx : 0)}
                      className="group relative block aspect-[16/10] w-full cursor-pointer overflow-hidden rounded-[22px] border border-white/10 bg-[#0a0b10]"
                    >
                      <Image
                        src={src}
                        alt={`${project.title} view ${globalImgIdx + 1}`}
                        fill
                        sizes="(min-width: 768px) 48vw, 100vw"
                        className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                      />
                    </button>
                  );
                })}
              </div>
            ))}
          </section>
        )}

        {/* All Projects & Sub-projects Directory */}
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
                    const isCurrent = cat.slug === categorySlug && slug === selectedProjectSlug;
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
      </div>

      {/* Lightbox: Expanded image shifted left + right-edge stuck Notch Scale + Zoom pill */}
      {lightboxIndex !== null && allMediaImages[lightboxIndex] && (
        <div
          ref={lightboxBackdropRef}
          className="fixed inset-0 z-[100] flex items-center justify-start bg-black/92 pl-8 pr-28 py-10 backdrop-blur-xl lg:pl-14 lg:pr-44"
          onClick={closeLightbox}
        >
          <button
            type="button"
            onClick={closeLightbox}
            aria-label="Close lightbox"
            className="fixed right-6 top-6 z-20 flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-white/15 bg-white/10 text-white transition-colors hover:bg-white hover:text-black"
          >
            <X size={18} />
          </button>

          {/* Left-shifted Expanded Zoomable + Vertically Sliding Image */}
          <div
            ref={lightboxImgWrapRef}
            className={`relative h-[82vh] w-full max-w-[1160px] overflow-hidden select-none will-change-[transform,opacity] ${
              zoomScale > 1 ? "cursor-grab active:cursor-grabbing" : "cursor-zoom-in"
            }`}
            onClick={(e) => {
              e.stopPropagation();
              if (dragRef.current?.moved) {
                dragRef.current = null;
                return;
              }
              if (zoomScale > 1) {
                setZoomScale(1);
                setPan({ x: 0, y: 0 });
              } else {
                const wrap = lightboxImgWrapRef.current;
                const next = 2.2;
                if (wrap) {
                  const rect = wrap.getBoundingClientRect();
                  const cx = e.clientX - (rect.left + rect.width / 2);
                  const cy = e.clientY - (rect.top + rect.height / 2);
                  setPan({ x: -cx * (next - 1), y: -cy * (next - 1) });
                }
                setZoomScale(next);
              }
            }}
            onMouseDown={(e) => {
              if (zoomScale <= 1) return;
              e.preventDefault();
              dragRef.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y, moved: false };
            }}
            onMouseMove={(e) => {
              if (!dragRef.current || zoomScale <= 1) return;
              const dx = e.clientX - dragRef.current.x;
              const dy = e.clientY - dragRef.current.y;
              if (Math.abs(dx) > 4 || Math.abs(dy) > 4) dragRef.current.moved = true;
              setPan({ x: dragRef.current.panX + dx, y: dragRef.current.panY + dy });
            }}
            onMouseUp={() => {
              window.setTimeout(() => {
                if (dragRef.current) dragRef.current.moved = false;
              }, 0);
            }}
            onMouseLeave={() => {
              dragRef.current = null;
            }}
          >
            <div
              className="relative h-full w-full transition-transform duration-150 ease-out will-change-transform"
              style={{
                transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoomScale})`,
              }}
            >
              <Image
                src={allMediaImages[lightboxIndex]}
                alt={`${project.title} ${lightboxIndex + 1}`}
                fill
                unoptimized
                priority
                sizes="(min-width: 1024px) 78vw, 90vw"
                className="pointer-events-none object-contain"
                draggable={false}
              />
            </div>
          </div>

          {/* Right-edge Zoom Pill (left side of scale) + Stuck Notch Scale */}
          <div
            onClick={(e) => e.stopPropagation()}
            className="pointer-events-none fixed right-0 top-1/2 z-20 flex -translate-y-1/2 items-center gap-3"
          >
            <div className="pointer-events-auto flex items-center gap-1.5 rounded-full border border-white/15 bg-[#090a0f]/85 px-3 py-1.5 font-mono text-[11px] text-white/85 shadow-[0_12px_32px_rgba(0,0,0,0.6)] backdrop-blur-xl">
              <button
                type="button"
                onClick={() => {
                  setZoomScale((z) => {
                    const next = Math.max(1, Number((z - 0.5).toFixed(2)));
                    if (next <= 1) setPan({ x: 0, y: 0 });
                    return next;
                  });
                }}
                className="px-1.5 text-white/70 hover:text-white cursor-pointer"
                aria-label="Zoom out"
              >
                -
              </button>
              <span className="min-w-[40px] text-center tabular-nums">{Math.round(zoomScale * 100)}%</span>
              <button
                type="button"
                onClick={() => setZoomScale((z) => Math.min(4, Number((z + 0.5).toFixed(2))))}
                className="px-1.5 text-white/70 hover:text-white cursor-pointer"
                aria-label="Zoom in"
              >
                +
              </button>
              {zoomScale > 1 && (
                <button
                  type="button"
                  onClick={() => {
                    setZoomScale(1);
                    setPan({ x: 0, y: 0 });
                  }}
                  className="ml-1 border-l border-white/15 pl-2 text-[10px] uppercase tracking-[0.14em] text-white/60 hover:text-white cursor-pointer"
                >
                  Reset
                </button>
              )}
            </div>

            {allMediaImages.length > 1 && (
              <div className="pointer-events-auto flex flex-col items-end gap-3 rounded-l-[22px] border-y border-l border-white/15 bg-[#090a0f]/80 px-4 py-5 shadow-[-20px_0_50px_rgba(0,0,0,0.65)] backdrop-blur-xl">
                <div className="font-mono text-[10px] tabular-nums tracking-[0.2em] text-white/60">
                  {String(lightboxIndex + 1).padStart(2, "0")} / {String(allMediaImages.length).padStart(2, "0")}
                </div>

                <div className="flex flex-col items-end gap-1.5">
                  {allMediaImages.map((_, idx) => {
                    const active = idx === lightboxIndex;
                    const near = Math.abs(idx - lightboxIndex) === 1;
                    return (
                      <button
                        key={idx}
                        type="button"
                        onMouseEnter={() => goToLightboxIndex(idx)}
                        onClick={() => goToLightboxIndex(idx)}
                        aria-label={`View image ${idx + 1}`}
                        className="flex h-3.5 w-14 cursor-pointer items-center justify-end focus:outline-none"
                      >
                        <span
                          className={`rounded-full transition-all duration-200 ${
                            active
                              ? "h-[2.5px] w-10 bg-white shadow-[0_0_10px_rgba(255,255,255,0.85)]"
                              : near
                                ? "h-[1.5px] w-6 bg-white/55"
                                : "h-[1.5px] w-4 bg-white/25 hover:w-6 hover:bg-white/60"
                          }`}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
