"use client";

import { use, useCallback, useEffect, useRef, useState } from "react";
import { notFound, useRouter } from "next/navigation";
import Image from "next/image";
import { X } from "lucide-react";
import { projectSlug } from "@/app/utils/projectSlugs";
import { useProjectsData } from "@/app/hooks/useProjectsData";
import {
  ProjectDetailViewMobile,
  RGB_SIGNATURES,
  type ProjectViewCategory,
  type ProjectViewItem,
} from "@/app/components/ProjectDetailView";

type PageProps = {
  params: Promise<{ category: string; project: string }>;
};

export default function DetailMobile({ params }: PageProps) {
  const router = useRouter();
  const { projectsData, isLoaded } = useProjectsData();
  const { category: categorySlug, project: selectedProjectSlug } = use(params);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [contentReady, setContentReady] = useState(false);

  const [zoomScale, setZoomScale] = useState(1);
  const [panOffset, setPanOffset] = useState({ x: 0, y: 0 });
  const pinchRef = useRef<{ dist: number; startScale: number } | null>(null);
  const panRef = useRef<{ x: number; y: number; startX: number; startY: number } | null>(null);
  const lastTapRef = useRef(0);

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

  const allMediaImages = project?.images ?? [];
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

  if (!isLoaded && (!category || !project)) return null;
  if (!category || !("projects" in category) || !project) return notFound();

  const chapterNumber = String(currentProjectIndex + 1).padStart(2, "0");

  return (
    <>
      <ProjectDetailViewMobile
        project={project}
        categoryTitle={category.title}
        categorySlug={categorySlug}
        selectedProjectSlug={selectedProjectSlug}
        chapterNumber={chapterNumber}
        accentSoft={accent.mobileSoft}
        contentReady={contentReady}
        allCategories={allCategories}
        mode="live"
        onBackClick={() => {
          window.dispatchEvent(new CustomEvent("rgb:enter-project"));
          router.push("/project");
        }}
        onOpenLightbox={selectLightboxSlide}
      />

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
                if (now - lastTapRef.current < 280) {
                  setZoomScale((prev) => (prev > 1.05 ? 1 : 2.2));
                  setPanOffset({ x: 0, y: 0 });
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
                  Math.min(
                    4.5,
                    (Math.hypot(dx, dy) / Math.max(10, pinchRef.current.dist)) *
                      pinchRef.current.startScale
                  )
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
                    className="relative flex h-full w-full shrink-0 items-center justify-center px-3 pb-10 pt-24"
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
              {String(lightboxIndex + 1).padStart(2, "0")} / {String(allMediaImages.length).padStart(2, "0")} · Slide for next · Pinch to zoom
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
        </div>
      )}
    </>
  );
}
