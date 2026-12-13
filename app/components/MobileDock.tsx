"use client";

import { getGlassDpr, isLowEndDevice } from "../utils/perf-tier";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import gsap from "gsap";
import { ArrowUpRight, Check, Copy, Mail } from "lucide-react";
import { projectSlug } from "../utils/projectSlugs";
import { useProjectsData } from "../hooks/useProjectsData";
import { LiquidGlassGL, type LiquidGlassShape } from "../utils/liquid-glass";

type ProjectItem = { title: string; dir: string; cover: string };
type Category = { title: string; projects: ProjectItem[] };

const STUDIO_EMAIL = "roshni@rgbdesign.in";

const ABOUT_PILLARS = [
  { number: "01", title: "Material", category: "Our Expertise · 01 / 03" },
  { number: "02", title: "Systems", category: "Our Expertise · 02 / 03" },
  { number: "03", title: "Space", category: "Our Expertise · 03 / 03" },
] as const;

const CONTACT_CHANNELS = [
  { label: "Email", subtitle: STUDIO_EMAIL, href: `mailto:${STUDIO_EMAIL}`, external: false, category: "Direct Mail" },
  { label: "Instagram", subtitle: "@rgb.designresearch", href: "https://www.instagram.com/rgb.designresearch", external: true, category: "Journal" },
  { label: "YouTube", subtitle: "@RGBDesignResearch", href: "https://www.youtube.com/@RGBDesignResearch", external: true, category: "Motion & Film" },
  { label: "LinkedIn", subtitle: "RGB Design Research", href: "https://www.linkedin.com/company/rgbdesignresearch/", external: true, category: "Network" },
] as const;

type DockMode = "project" | "about" | "contact" | "hidden";

function resolveDockMode(path: string): DockMode {
  if (path === "/project") return "project";
  if (path === "/about") return "about";
  if (path === "/contact") return "contact";
  return "hidden";
}

export default function MobileDock() {
  const pathname = usePathname();
  const router = useRouter();
  const { projectsData } = useProjectsData();
  const [overrideMode, setOverrideMode] = useState<DockMode | null>(null);
  const dockShellRef = useRef<HTMLDivElement>(null);
  const glassCapsuleRef = useRef<HTMLDivElement>(null);
  const tabGlassRef = useRef<HTMLDivElement>(null);
  const glassCanvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const frame = requestAnimationFrame(() => setOverrideMode(null));
    return () => cancelAnimationFrame(frame);
  }, [pathname]);

  useEffect(() => {
    const toProject = (e: Event) => {
      setOverrideMode("project");
      const fromTop = (e as CustomEvent<{ fromRectTop?: number }>).detail?.fromRectTop;
      if (typeof fromTop === "number" && dockShellRef.current) {
        requestAnimationFrame(() => {
          const el = dockShellRef.current;
          if (!el) return;
          const targetTop = el.getBoundingClientRect().top;
          const deltaY = fromTop - targetTop;
          gsap.fromTo(
            el,
            { y: deltaY, scale: 0.96 },
            { y: 0, scale: 1, duration: 0.62, ease: "power3.out", clearProps: "transform" }
          );
        });
      }
    };
    const toAbout = () => setOverrideMode("about");
    const toContact = () => setOverrideMode("contact");
    const toHidden = () => setOverrideMode("hidden");

    window.addEventListener("rgb:enter-project", toProject);
    window.addEventListener("rgb:enter-about", toAbout);
    window.addEventListener("rgb:enter-contact", toContact);
    window.addEventListener("rgb:leave-project", toHidden);
    window.addEventListener("rgb:enter-detail", toHidden);
    return () => {
      window.removeEventListener("rgb:enter-project", toProject);
      window.removeEventListener("rgb:enter-about", toAbout);
      window.removeEventListener("rgb:enter-contact", toContact);
      window.removeEventListener("rgb:leave-project", toHidden);
      window.removeEventListener("rgb:enter-detail", toHidden);
    };
  }, []);

  const mode: DockMode = overrideMode ?? resolveDockMode(pathname);

  const [projectIndex, setProjectIndex] = useState(0);
  const [aboutIndex, setAboutIndex] = useState(0);
  const [contactIndex, setContactIndex] = useState(0);
  const [copied, setCopied] = useState(false);
  const [isInteracting, setIsInteracting] = useState(false);
  const pointerNormXRef = useRef(0.5);

  const rulerRef = useRef<HTMLDivElement>(null);
  const tickRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const categoryTitleRef = useRef<HTMLDivElement>(null);
  const itemTitleRef = useRef<HTMLDivElement>(null);

  const isProgrammaticScrollRef = useRef(false);
  const isTouchingRulerRef = useRef(false);
  const snapTweenRef = useRef<gsap.core.Tween | null>(null);
  const scrollIdleTimerRef = useRef<number | null>(null);

  const categories = useMemo(
    () =>
      Object.entries(projectsData as unknown as Record<string, Category>).filter(([, value]) =>
        Array.isArray(value.projects)
      ),
    [projectsData]
  );

  const entries = useMemo(
    () =>
      categories.flatMap(([slug, category]) =>
        category.projects.map((project) => ({
          ...project,
          category: category.title,
          categorySlug: slug,
          href: `/project/${slug}/${projectSlug(project.dir)}`,
        }))
      ),
    [categories]
  );

  const categoryGroups = useMemo(() => {
    let cursor = 0;
    return categories.map(([slug, category]) => {
      const startIndex = cursor;
      const items = entries.slice(startIndex, startIndex + category.projects.length);
      cursor += category.projects.length;
      return {
        slug,
        title: category.title,
        startIndex,
        endIndex: startIndex + items.length - 1,
        items,
      };
    });
  }, [categories, entries]);

  const activeIndex =
    mode === "project" ? projectIndex : mode === "about" ? aboutIndex : contactIndex;
  const totalCount =
    mode === "project" ? entries.length : mode === "about" ? ABOUT_PILLARS.length : CONTACT_CHANNELS.length;

  const activeIndexRef = useRef(activeIndex);
  useEffect(() => {
    activeIndexRef.current = activeIndex;
  }, [activeIndex]);

  const activeCategoryText =
    mode === "project"
      ? entries[projectIndex]?.category ?? ""
      : mode === "about"
        ? ABOUT_PILLARS[aboutIndex]?.category ?? ""
        : CONTACT_CHANNELS[contactIndex]?.category ?? "";

  const activeItemText =
    mode === "project"
      ? entries[projectIndex]?.title ?? ""
      : mode === "about"
        ? ABOUT_PILLARS[aboutIndex]?.title ?? ""
        : CONTACT_CHANNELS[contactIndex]?.label ?? "";

  const [displayedCategory, setDisplayedCategory] = useState(activeCategoryText);
  const prevCategoryRef = useRef(activeCategoryText);

  const [displayedTitle, setDisplayedTitle] = useState(activeItemText);
  const prevTitleRef = useRef(activeItemText);

  // WebGL2 Apple Liquid Glass renderer
  useEffect(() => {
    const canvas = glassCanvasRef.current;
    if (!canvas || mode === "hidden" || typeof window === "undefined" || window.innerWidth >= 640) {
      return;
    }

    let lg: LiquidGlassGL | null = null;
    try {
      lg = new LiquidGlassGL(canvas);
    } catch {
      return;
    }

    let rafId = 0;
    let frameCount = 0;
    const uploadStride = isLowEndDevice() ? 3 : 2;
    let cachedFractal: HTMLCanvasElement | null = null;
    let smoothPointer = pointerNormXRef.current;
    const isTinted = mode === "about" || mode === "contact";
    const showTab = mode === "project" || mode === "contact";

    const tick = () => {
      rafId = requestAnimationFrame(tick);
      if (!lg || document.visibilityState === "hidden") return;
      frameCount++;

      lg.resize(window.innerWidth, window.innerHeight, getGlassDpr());

      if (!cachedFractal || !cachedFractal.isConnected) {
        cachedFractal = document.querySelector<HTMLCanvasElement>('canvas[data-rgb-fractal-canvas="1"]');
      }
      const fractalCanvas = cachedFractal;
      if (fractalCanvas && fractalCanvas.width > 0 && fractalCanvas.height > 0) {
        try {
          lg.setBackground(fractalCanvas);
        } catch {
          // ignore transient resize frame
        }
      }

      smoothPointer += (pointerNormXRef.current - smoothPointer) * 0.14;
      const lightAngle = 135 + (smoothPointer - 0.5) * 36;

      const shapes: LiquidGlassShape[] = [];

      if (glassCapsuleRef.current) {
        const r = glassCapsuleRef.current.getBoundingClientRect();
        if (r.width > 4 && r.height > 4) {
          const tr = showTab && tabGlassRef.current ? tabGlassRef.current.getBoundingClientRect() : null;
          const tabVisible = !!tr && tr.width > 4 && tr.height > 4;
          shapes.push({
            x: r.left + r.width * 0.5,
            y: r.top + r.height * 0.5,
            width: r.width,
            height: r.height,
            tabWidth: tabVisible ? tr.width : 0,
            tabHeight: tabVisible ? tr.height + 16 : 0,
            tabOffsetX: tabVisible ? tr.left + tr.width * 0.5 - (r.left + r.width * 0.5) : 0,
            tabOffsetY: tabVisible ? tr.top + tr.height * 0.5 + 8 - (r.top + r.height * 0.5) : 0,
            tabRadius: 22,
            tabBlend: 18,
            radius: 26,
            // Use the clearer About-page optical profile for every mobile dock
            // and its attached middle card; retain only the subtle mode tint.
            bezel: 24,
            thickness: 46,
            ior: 1.5,
            dispersion: 0.045,
            blur: 1.35,
            tint: [0.05, 0.06, 0.09],
            tintAmount: 0.24,
            saturation: 1.2,
            specular: 0.75,
            fresnel: 0.24,
            lightAngle,
            shadow: 0.24,
          });
        }
      }

      if (shapes.length > 0) {
        lg.draw(shapes);
      }
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      lg?.dispose();
    };
  }, [mode]);

  // Blurry reveal for top-left category/eyebrow title
  useEffect(() => {
    if (!activeCategoryText || activeCategoryText === prevCategoryRef.current) return;
    prevCategoryRef.current = activeCategoryText;
    const el = categoryTitleRef.current;
    if (!el) {
      const f = requestAnimationFrame(() => setDisplayedCategory(activeCategoryText));
      return () => cancelAnimationFrame(f);
    }
    gsap.killTweensOf(el);
    gsap.to(el, {
      opacity: 0,
      filter: "blur(6px)",
      y: -4,
      duration: 0.13,
      ease: "power2.in",
      onComplete: () => {
        setDisplayedCategory(activeCategoryText);
        requestAnimationFrame(() => {
          if (categoryTitleRef.current) {
            gsap.fromTo(
              categoryTitleRef.current,
              { opacity: 0, filter: "blur(8px)", y: 5 },
              { opacity: 1, filter: "blur(0px)", y: 0, duration: 0.26, ease: "power3.out" }
            );
          }
        });
      },
    });
  }, [activeCategoryText]);

  // Blurry reveal for sub-project / pillar / channel title
  useEffect(() => {
    if (!activeItemText || activeItemText === prevTitleRef.current) return;
    prevTitleRef.current = activeItemText;
    const el = itemTitleRef.current;
    if (!el) {
      const f = requestAnimationFrame(() => setDisplayedTitle(activeItemText));
      return () => cancelAnimationFrame(f);
    }
    gsap.killTweensOf(el);
    gsap.to(el, {
      opacity: 0,
      filter: "blur(6px)",
      y: -4,
      duration: 0.12,
      ease: "power2.in",
      onComplete: () => {
        setDisplayedTitle(activeItemText);
        requestAnimationFrame(() => {
          if (itemTitleRef.current) {
            gsap.fromTo(
              itemTitleRef.current,
              { opacity: 0, filter: "blur(8px)", y: 5 },
              { opacity: 1, filter: "blur(0px)", y: 0, duration: 0.25, ease: "power3.out" }
            );
          }
        });
      },
    });
  }, [activeItemText]);

  const getTargetScrollLeft = useCallback((idx: number) => {
    const el = rulerRef.current;
    const tick = tickRefs.current[idx];
    if (!el || !tick) return 0;
    return tick.offsetLeft + tick.offsetWidth / 2 - el.clientWidth / 2;
  }, []);

  const springSnapTo = useCallback(
    (idx: number) => {
      const el = rulerRef.current;
      if (!el) return;
      const targetLeft = getTargetScrollLeft(idx);
      snapTweenRef.current?.kill();
      isProgrammaticScrollRef.current = true;
      snapTweenRef.current = gsap.to(el, {
        scrollLeft: targetLeft,
        duration: 0.34,
        ease: "power3.out",
        onComplete: () => {
          isProgrammaticScrollRef.current = false;
          snapTweenRef.current = null;
        },
        onInterrupt: () => {
          isProgrammaticScrollRef.current = false;
        },
      });
    },
    [getTargetScrollLeft]
  );

  const emitSelection = useCallback(
    (idx: number, targetMode: DockMode) => {
      if (targetMode === "project") {
        const entry = entries[idx];
        if (entry) {
          window.dispatchEvent(new CustomEvent("rgb:index-hover", { detail: { href: entry.href } }));
        }
      } else if (targetMode === "about") {
        window.dispatchEvent(new CustomEvent("rgb:about-select", { detail: { index: idx } }));
      } else if (targetMode === "contact") {
        window.dispatchEvent(new CustomEvent("rgb:contact-select", { detail: { index: idx } }));
      }
    },
    [entries]
  );

  // Sync ruler position and emit selection when mode changes
  useEffect(() => {
    if (mode === "hidden" || typeof window === "undefined" || window.innerWidth >= 640) return;
    const idx = mode === "project" ? projectIndex : mode === "about" ? aboutIndex : contactIndex;
    emitSelection(idx, mode);
    const frame = requestAnimationFrame(() => {
      const el = rulerRef.current;
      if (el) {
        isProgrammaticScrollRef.current = true;
        el.scrollLeft = getTargetScrollLeft(idx);
        requestAnimationFrame(() => {
          isProgrammaticScrollRef.current = false;
        });
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [mode]);

  // Listen to fractal tap/hover and category jumps from Works
  useEffect(() => {
    const onFractalHover = (event: Event) => {
      if (mode !== "project" || isTouchingRulerRef.current) return;
      const href = (event as CustomEvent<{ href?: string }>).detail?.href ?? null;
      if (!href) return;
      const idx = entries.findIndex((e) => e.href === href);
      if (idx !== -1 && idx !== activeIndexRef.current) {
        setProjectIndex(idx);
        springSnapTo(idx);
      }
    };

    const onJumpCategory = (event: Event) => {
      const slug = (event as CustomEvent<{ categorySlug?: string }>).detail?.categorySlug;
      if (!slug) return;
      const group = categoryGroups.find((g) => g.slug === slug);
      if (group) {
        setProjectIndex(group.startIndex);
      }
    };

    window.addEventListener("rgb:fractal-hover", onFractalHover);
    window.addEventListener("rgb:project-jump-category", onJumpCategory);
    return () => {
      window.removeEventListener("rgb:fractal-hover", onFractalHover);
      window.removeEventListener("rgb:project-jump-category", onJumpCategory);
    };
  }, [mode, entries, categoryGroups, springSnapTo]);

  // Channel requests from the Contact page (glyph swipe) and the fractal (shard tap).
  // The dock stays the single owner of the selection and echoes rgb:contact-select.
  useEffect(() => {
    if (mode !== "contact") return;
    const onRequest = (event: Event) => {
      const raw = Number((event as CustomEvent<{ index?: number }>).detail?.index);
      if (Number.isNaN(raw)) return;
      const total = CONTACT_CHANNELS.length;
      const idx = ((raw % total) + total) % total;
      setContactIndex(idx);
      emitSelection(idx, "contact");
      springSnapTo(idx);
    };
    window.addEventListener("rgb:contact-request", onRequest);
    return () => window.removeEventListener("rgb:contact-request", onRequest);
  }, [mode, emitSelection, springSnapTo]);

  useEffect(() => {
    return () => {
      snapTweenRef.current?.kill();
      if (scrollIdleTimerRef.current !== null) {
        window.clearTimeout(scrollIdleTimerRef.current);
      }
    };
  }, []);

  const findClosestIndex = useCallback(() => {
    const el = rulerRef.current;
    if (!el || totalCount === 0) return 0;
    const center = el.scrollLeft + el.clientWidth / 2;
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < totalCount; i++) {
      const tick = tickRefs.current[i];
      if (!tick) continue;
      const tickCenter = tick.offsetLeft + tick.offsetWidth / 2;
      const dist = Math.abs(tickCenter - center);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = i;
      }
    }
    return bestIdx;
  }, [totalCount]);

  const setModeIndex = useCallback(
    (idx: number) => {
      if (mode === "project") setProjectIndex(idx);
      else if (mode === "about") setAboutIndex(idx);
      else if (mode === "contact") setContactIndex(idx);
      emitSelection(idx, mode);
    },
    [mode, emitSelection]
  );

  const updateSpecularPointer = useCallback((clientX: number) => {
    const el = glassCapsuleRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    pointerNormXRef.current = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
  }, []);

  const handleRulerScroll = () => {
    if (isProgrammaticScrollRef.current || mode === "hidden") return;
    const closest = findClosestIndex();
    if (closest !== activeIndexRef.current) {
      setModeIndex(closest);
    }
    if (scrollIdleTimerRef.current !== null) {
      window.clearTimeout(scrollIdleTimerRef.current);
    }
    if (!isTouchingRulerRef.current) {
      scrollIdleTimerRef.current = window.setTimeout(() => {
        springSnapTo(findClosestIndex());
      }, 95);
    }
  };

  const handleRulerTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    isTouchingRulerRef.current = true;
    setIsInteracting(true);
    if (e.touches[0]) {
      updateSpecularPointer(e.touches[0].clientX);
    }
    isProgrammaticScrollRef.current = false;
    snapTweenRef.current?.kill();
    if (scrollIdleTimerRef.current !== null) {
      window.clearTimeout(scrollIdleTimerRef.current);
    }
  };

  const handleRulerTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches[0]) {
      updateSpecularPointer(e.touches[0].clientX);
    }
  };

  const handleRulerTouchEnd = () => {
    isTouchingRulerRef.current = false;
    setIsInteracting(false);
    if (scrollIdleTimerRef.current !== null) {
      window.clearTimeout(scrollIdleTimerRef.current);
    }
    scrollIdleTimerRef.current = window.setTimeout(() => {
      if (!isTouchingRulerRef.current) {
        springSnapTo(findClosestIndex());
      }
    }, 95);
  };

  const selectTick = (idx: number) => {
    setModeIndex(idx);
    springSnapTo(idx);
  };

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(STUDIO_EMAIL);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      window.location.href = `mailto:${STUDIO_EMAIL}`;
    }
  };

  const openProject = (href: string) => {
    window.dispatchEvent(new CustomEvent("rgb:enter-detail", { detail: { href } }));
    router.push(href);
  };

  const isVisible = mode !== "hidden";
  const hasProtrusion = mode === "project" || mode === "contact";
  const activeProjectEntry = entries[projectIndex] ?? entries[0];

  return (
    <section
      aria-label="Mobile navigation dock"
      className={`pointer-events-none fixed inset-x-0 bottom-0 z-30 flex flex-col items-center px-4 pb-[max(1rem,env(safe-area-inset-bottom))] transition-opacity duration-300 sm:hidden ${
        isVisible ? "opacity-100" : "opacity-0"
      }`}
    >
      {/* Full-viewport WebGL2 Apple Liquid Glass canvas */}
      <canvas
        ref={glassCanvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 h-full w-full"
      />

      <div
        ref={dockShellRef}
        className={`relative z-10 flex w-full max-w-[356px] flex-col items-center transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isInteracting ? "scale-[1.015]" : "scale-100"
        }`}
      >
        {/* Morphing Top-Middle Protruding Tab */}
        <div
          className={`relative z-20 flex items-end justify-center overflow-hidden transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            hasProtrusion ? "max-h-[140px] opacity-100" : "max-h-0 opacity-0"
          }`}
        >
          <div
            ref={tabGlassRef}
            className={`relative overflow-hidden rounded-t-[22px] transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              mode === "contact" ? "w-[228px] p-1.5 pb-1" : "w-[168px] p-1.5 pb-1"
            }`}
          >
            <div className="relative z-10">
              {mode === "project" && activeProjectEntry && (
                <button
                  type="button"
                  onClick={() => openProject(activeProjectEntry.href)}
                  aria-label={`Open ${activeProjectEntry.title}`}
                  className="pointer-events-auto block w-full overflow-hidden rounded-[15px] bg-black/18 ring-1 ring-inset ring-white/12 transition-transform duration-150 active:scale-[0.98]"
                >
                  <div className="relative aspect-[16/10] w-full overflow-hidden">
                    <div
                      className="flex h-full w-full transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform"
                      style={{ transform: `translate3d(-${projectIndex * 100}%, 0, 0)` }}
                    >
                      {entries.map((entry, idx) => (
                        <div key={entry.href} className="relative h-full w-full shrink-0">
                          <Image
                            src={entry.cover}
                            alt={entry.title}
                            fill
                            sizes="168px"
                            loading={Math.abs(idx - projectIndex) <= 1 ? "eager" : "lazy"}
                            className="object-cover"
                          />
                        </div>
                      ))}
                    </div>
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-white/[0.12]" />
                  </div>
                </button>
              )}

              {mode === "contact" && (
                <div className="pointer-events-auto w-full overflow-hidden rounded-[15px]">
                  <div
                    className="flex w-full transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform"
                    style={{ transform: `translate3d(-${contactIndex * 100}%, 0, 0)` }}
                  >
                    {CONTACT_CHANNELS.map((channel, idx) => (
                      <div key={channel.label} className="w-full shrink-0 px-2.5 py-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex items-center gap-1.5 text-xs font-medium text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)]">
                            {idx === 0 && <Mail className="h-3.5 w-3.5 text-white/85" />}
                            {idx === 1 && (
                              <svg className="h-3.5 w-3.5 text-white/85" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
                                <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                                <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
                              </svg>
                            )}
                            {idx === 2 && (
                              <svg className="h-3.5 w-3.5 text-white/85" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M2.5 17a24.12 24.12 0 0 1 0-10 2 2 0 0 1 1.4-1.4 49.56 49.56 0 0 1 16.2 0A2 2 0 0 1 21.5 7a24.12 24.12 0 0 1 0 10 2 2 0 0 1-1.4 1.4 49.55 49.55 0 0 1-16.2 0A2 2 0 0 1 2.5 17" />
                                <path d="m10 15 5-3-5-3z" />
                              </svg>
                            )}
                            <span>{channel.label}</span>
                          </span>
                          {idx === 0 && (
                            <button
                              type="button"
                              onClick={handleCopyEmail}
                              aria-label="Copy email address"
                              className="flex h-6 items-center gap-1 rounded-full bg-white/[0.14] px-2 text-[10px] font-medium text-white/95 ring-1 ring-inset ring-white/25 active:bg-white/25"
                            >
                              {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                              <span>{copied ? "Copied" : "Copy"}</span>
                            </button>
                          )}
                        </div>
                        <a
                          href={channel.href}
                          target={channel.external ? "_blank" : undefined}
                          rel={channel.external ? "noreferrer" : undefined}
                          className="mt-1.5 flex items-center justify-between rounded-[11px] bg-white/[0.1] px-2.5 py-1.5 text-[11.5px] text-white/95 ring-1 ring-inset ring-white/15 transition-colors active:bg-white/[0.18]"
                        >
                          <span className="truncate font-medium">{channel.subtitle}</span>
                          <ArrowUpRight className="ml-1.5 h-3.5 w-3.5 shrink-0 text-white/70" />
                        </a>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Bottom WebGL2 Apple Liquid Glass Capsule Dock */}
        <div
          ref={glassCapsuleRef}
          onPointerMove={(e) => updateSpecularPointer(e.clientX)}
          className="pointer-events-auto relative w-full overflow-hidden rounded-[26px] pb-3 pt-2.5"
        >
          {/* Top-Left Category/Context Title (Blurry Reveal) + Counter */}
          <div className="relative z-10 flex items-center justify-between gap-3 px-4">
            <div
              ref={categoryTitleRef}
              className="min-w-0 truncate font-mono text-[9.5px] font-medium uppercase tracking-[0.2em] text-white/80 drop-shadow-[0_1px_2px_rgba(0,0,0,0.5)] will-change-[transform,opacity,filter]"
            >
              {displayedCategory}
            </div>
            <span className="w-10 shrink-0 text-right font-mono text-[10px] tabular-nums text-white/70 drop-shadow-[0_1px_2px_rgba(0,0,0,0.5)]">
              {String(activeIndex + 1).padStart(2, "0")}/{String(totalCount).padStart(2, "0")}
            </span>
          </div>

          {/* Sub-Project / Pillar / Channel Title (Blurry Reveal) */}
          <div
            ref={itemTitleRef}
            className="relative z-10 mt-0.5 min-w-0 truncate px-4 pb-2 text-[13px] font-medium tracking-tight text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.55)] will-change-[transform,opacity,filter]"
          >
            {displayedTitle}
          </div>

          {/* Morphing Ruler Track */}
          <div className="relative z-10 pt-1">
            <div
              ref={rulerRef}
              onScroll={handleRulerScroll}
              onTouchStart={handleRulerTouchStart}
              onTouchMove={handleRulerTouchMove}
              onTouchEnd={handleRulerTouchEnd}
              onTouchCancel={handleRulerTouchEnd}
              className="flex h-11 items-end gap-2.5 overflow-x-auto px-[50%] [mask-image:linear-gradient(to_right,transparent,black_14%,black_86%,transparent)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {mode === "project" &&
                categoryGroups.map((group) => {
                  const isGroupActive =
                    projectIndex >= group.startIndex && projectIndex <= group.endIndex;
                  return (
                    <div
                      key={group.slug}
                      className={`flex shrink-0 items-end rounded-[14px] px-2 py-1 transition-all duration-300 ${
                        isGroupActive
                          ? "bg-white/[0.12] ring-1 ring-inset ring-white/45 shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_0_14px_rgba(255,255,255,0.12)]"
                          : "bg-white/[0.03] ring-1 ring-inset ring-white/[0.14]"
                      }`}
                    >
                      {group.items.map((entry, localIdx) => {
                        const idx = group.startIndex + localIdx;
                        const isActive = idx === projectIndex;
                        return (
                          <button
                            key={entry.href}
                            ref={(el) => {
                              tickRefs.current[idx] = el;
                            }}
                            type="button"
                            onClick={() => selectTick(idx)}
                            aria-label={`Select ${entry.title}`}
                            className="flex h-9 w-[52px] shrink-0 items-end justify-between px-1.5 focus:outline-none"
                          >
                            <span className="h-2 w-px bg-white/25" />
                            <span className="h-3 w-px bg-white/35" />
                            <span
                              className={`rounded-full transition-all duration-200 ${
                                isActive
                                  ? "h-7 w-[2px] bg-white shadow-[0_0_10px_rgba(255,255,255,0.75)]"
                                  : "h-3.5 w-[1.5px] bg-white/45"
                              }`}
                            />
                            <span className="h-3 w-px bg-white/35" />
                            <span className="h-2 w-px bg-white/25" />
                          </button>
                        );
                      })}
                    </div>
                  );
                })}

              {mode === "about" && (
                <div className="flex shrink-0 items-end rounded-[14px] bg-white/[0.12] px-2 py-1 ring-1 ring-inset ring-white/40 shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_0_14px_rgba(255,255,255,0.12)]">
                  {ABOUT_PILLARS.map((pillar, idx) => {
                    const isActive = idx === aboutIndex;
                    return (
                      <button
                        key={pillar.number}
                        ref={(el) => {
                          tickRefs.current[idx] = el;
                        }}
                        type="button"
                        onClick={() => selectTick(idx)}
                        aria-label={`Select ${pillar.title}`}
                        className="flex h-9 w-[82px] shrink-0 items-end justify-between px-2 focus:outline-none"
                      >
                        <span className="h-2 w-px bg-white/25" />
                        <span className="h-3 w-px bg-white/35" />
                        <span
                          className={`rounded-full transition-all duration-200 ${
                            isActive
                              ? "h-7 w-[2px] bg-white shadow-[0_0_10px_rgba(255,255,255,0.75)]"
                              : "h-3.5 w-[1.5px] bg-white/45"
                          }`}
                        />
                        <span className="h-3 w-px bg-white/35" />
                        <span className="h-2 w-px bg-white/25" />
                      </button>
                    );
                  })}
                </div>
              )}

              {mode === "contact" && (
                <div className="flex shrink-0 items-end rounded-[14px] bg-white/[0.12] px-2 py-1 ring-1 ring-inset ring-white/40 shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_0_14px_rgba(255,255,255,0.12)]">
                  {CONTACT_CHANNELS.map((channel, idx) => {
                    const isActive = idx === contactIndex;
                    return (
                      <button
                        key={channel.label}
                        ref={(el) => {
                          tickRefs.current[idx] = el;
                        }}
                        type="button"
                        onClick={() => selectTick(idx)}
                        aria-label={`Select ${channel.label}`}
                        className="flex h-9 w-[82px] shrink-0 items-end justify-between px-2 focus:outline-none"
                      >
                        <span className="h-2 w-px bg-white/25" />
                        <span className="h-3 w-px bg-white/35" />
                        <span
                          className={`rounded-full transition-all duration-200 ${
                            isActive
                              ? "h-7 w-[2px] bg-white shadow-[0_0_10px_rgba(255,255,255,0.75)]"
                              : "h-3.5 w-[1.5px] bg-white/45"
                          }`}
                        />
                        <span className="h-3 w-px bg-white/35" />
                        <span className="h-2 w-px bg-white/25" />
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
            <p aria-hidden="true" className="mt-1.5 text-center font-mono text-[8.5px] uppercase tracking-[0.26em] text-white/55 drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)]">
              ← Slide →
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
