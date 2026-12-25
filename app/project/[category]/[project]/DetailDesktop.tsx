"use client";

import { use, useCallback, useEffect, useRef, useState } from "react";
import { notFound, useRouter } from "next/navigation";
import Image from "next/image";
import gsap from "gsap";
import { X } from "lucide-react";
import { projectSlug } from "@/app/utils/projectSlugs";
import { useProjectsData } from "@/app/hooks/useProjectsData";
import {
  ProjectDetailViewDesktop,
  RGB_SIGNATURES,
  type ProjectViewCategory,
  type ProjectViewItem,
} from "@/app/components/ProjectDetailView";

type PageProps = {
  params: Promise<{ category: string; project: string }>;
};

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
  ] as { title: string; projects: ProjectViewItem[] } | undefined;

  const project = category?.projects?.find(
    (item) => projectSlug(item.dir) === selectedProjectSlug
  );

  let globalShardIndex = 0;
  let runningIdx = 0;
  for (const [catKey, catVal] of Object.entries(projectsData)) {
    const cat = catVal as Partial<{ projects: ProjectViewItem[] }>;
    if (!Array.isArray(cat.projects)) continue;
    for (const item of cat.projects) {
      if (catKey === categorySlug && projectSlug(item.dir) === selectedProjectSlug) {
        globalShardIndex = runningIdx;
      }
      runningIdx += 1;
    }
  }
  const accent = RGB_SIGNATURES[globalShardIndex % RGB_SIGNATURES.length];

  const allCategories: ProjectViewCategory[] = Object.entries(projectsData)
    .filter(
      ([, val]) =>
        val &&
        typeof val === "object" &&
        "projects" in val &&
        Array.isArray((val as { projects: ProjectViewItem[] }).projects)
    )
    .map(([key, val]) => ({
      slug: key,
      title: (val as { title: string }).title,
      projects: (val as { projects: ProjectViewItem[] }).projects,
    }));

  const allMediaImages = project?.images ?? [];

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
        zoomAtPoint(
          gestureBaseScale * ge.scale,
          ge.clientX ?? window.innerWidth / 2,
          ge.clientY ?? window.innerHeight / 2
        );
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
          style={{
            background: `radial-gradient(circle at 76% 30%, ${accent.soft}, transparent 54%)`,
          }}
        />
      </main>
    );
  }

  return (
    <>
      <ProjectDetailViewDesktop
        project={project}
        categoryTitle={category.title}
        categorySlug={categorySlug}
        selectedProjectSlug={selectedProjectSlug}
        chapterNumber={chapterNumber}
        accentSoft={accent.soft}
        allCategories={allCategories}
        mode="live"
        onBackClick={handleBackToProjects}
        onOpenLightbox={setLightboxIndex}
        pageRef={pageRef}
      />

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
              if (Math.hypot(dx, dy) > 4) dragRef.current.moved = true;
              setPan({ x: dragRef.current.panX + dx, y: dragRef.current.panY + dy });
            }}
            onMouseUp={() => {
              if (dragRef.current) {
                const moved = dragRef.current.moved;
                if (!moved) dragRef.current = null;
                else setTimeout(() => { dragRef.current = null; }, 0);
              }
            }}
            onMouseLeave={() => {
              dragRef.current = null;
            }}
          >
            <div
              className="relative h-full w-full transition-transform duration-150 ease-out"
              style={{ transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoomScale})` }}
            >
              <Image
                src={allMediaImages[lightboxIndex]}
                alt={`${project.title} ${lightboxIndex + 1}`}
                fill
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
    </>
  );
}
