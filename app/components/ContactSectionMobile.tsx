"use client";

import { getGlassDpr, isLowEndDevice } from "../utils/perf-tier";
import { useCallback, useEffect, useRef, useState } from "react";
import { LiquidGlassGL } from "../utils/liquid-glass";

const CHANNELS = [
  {
    code: "01",
    label: "Email",
    handle: "roshni@rgbdesign.in",
    href: "mailto:roshni@rgbdesign.in",
    external: false,
  },
  {
    code: "02",
    label: "Instagram",
    handle: "@rgb.designresearch",
    href: "https://www.instagram.com/rgb.designresearch",
    external: true,
  },
  {
    code: "03",
    label: "YouTube",
    handle: "@RGBDesignResearch",
    href: "https://www.youtube.com/@RGBDesignResearch",
    external: true,
  },
  {
    code: "04",
    label: "LinkedIn",
    handle: "RGB Design Research",
    href: "https://www.linkedin.com/company/rgbdesignresearch/",
    external: true,
  },
] as const;

function ChannelLogo({ index, size = 44 }: { index: number; size?: number }) {
  if (index === 0) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
        <rect x="2.5" y="4.5" width="19" height="15" rx="2.5" />
        <path d="M3.5 6.5L12 13l8.5-6.5" />
      </svg>
    );
  }
  if (index === 1) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="3" width="18" height="18" rx="5" />
        <circle cx="12" cy="12" r="4.2" />
        <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
      </svg>
    );
  }
  if (index === 2) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
        <rect x="2" y="5" width="20" height="14" rx="4" />
        <polygon points="10,9 16,12 10,15" fill="currentColor" stroke="none" />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="18" height="18" rx="4" />
      <path d="M8 11v5" />
      <circle cx="8" cy="8" r="0.8" fill="currentColor" stroke="none" />
      <path d="M12 16v-5" />
      <path d="M12 13a2.5 2.5 0 0 1 5 0v3" />
    </svg>
  );
}

export default function ContactSection() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isOpen, setIsOpen] = useState(false);

  const activeIndexRef = useRef(0);
  const isOpenRef = useRef(false);
  const touchStartXRef = useRef<number | null>(null);
  const swapTimerRef = useRef<number | null>(null);

  const glassCanvasRef = useRef<HTMLCanvasElement>(null);
  const headerGlassRef = useRef<HTMLDivElement>(null);
  const cardGlassRef = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    if (typeof window === "undefined" || window.innerWidth >= 640) return;
    const prevOverflow = document.body.style.overflow;
    const prevOverscroll = document.body.style.overscrollBehavior;
    document.body.style.overflow = "hidden";
    document.body.style.overscrollBehavior = "none";
    return () => {
      document.body.style.overflow = prevOverflow;
      document.body.style.overscrollBehavior = prevOverscroll;
    };
  }, []);

  // WebGL2 Liquid Glass for both top header card and center logo card
  useEffect(() => {
    const canvas = glassCanvasRef.current;
    if (!canvas || typeof window === "undefined" || window.innerWidth >= 640) {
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

      const glassBase = {
        bezel: 24,
        thickness: 46,
        ior: 1.5,
        dispersion: 0.045,
        blur: 1.35,
        tint: [0.05, 0.06, 0.09] as [number, number, number],
        tintAmount: 0.24,
        saturation: 1.2,
        specular: 0.75,
        fresnel: 0.24,
        lightAngle: 135,
        shadow: 0.24,
      };

      const shapes = [];
      const headerEl = headerGlassRef.current;
      if (headerEl) {
        const hr = headerEl.getBoundingClientRect();
        if (hr.width > 4 && hr.height > 4) {
          shapes.push({
            ...glassBase,
            x: hr.left + hr.width * 0.5,
            y: hr.top + hr.height * 0.5,
            width: hr.width,
            height: hr.height,
            radius: 20,
          });
        }
      }

      const cardEl = cardGlassRef.current;
      if (cardEl && isOpenRef.current) {
        const cr = cardEl.getBoundingClientRect();
        if (cr.width > 4 && cr.height > 4) {
          shapes.push({
            ...glassBase,
            x: cr.left + cr.width * 0.5,
            y: cr.top + cr.height * 0.5,
            width: cr.width,
            height: cr.height,
            radius: 20,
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
  }, []);

  // Initial entry: start intact/closed, then explode open front pieces to reveal first logo
  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent("rgb:contact-reveal", { detail: { open: false, index: 0 } })
    );
    const openTimer = window.setTimeout(() => {
      isOpenRef.current = true;
      setIsOpen(true);
      window.dispatchEvent(
        new CustomEvent("rgb:contact-reveal", { detail: { open: true, index: 0 } })
      );
    }, 550);

    return () => {
      window.clearTimeout(openTimer);
      if (swapTimerRef.current !== null) {
        window.clearTimeout(swapTimerRef.current);
      }
    };
  }, []);

  const switchChannel = useCallback((nextIdx: number, emitSelect: boolean) => {
    const clamped = ((nextIdx % CHANNELS.length) + CHANNELS.length) % CHANNELS.length;

    if (emitSelect) {
      window.dispatchEvent(new CustomEvent("rgb:contact-select", { detail: { index: clamped } }));
    }

    if (swapTimerRef.current !== null) {
      window.clearTimeout(swapTimerRef.current);
      swapTimerRef.current = null;
    }

    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      navigator.vibrate(10);
    }

    if (isOpenRef.current && clamped !== activeIndexRef.current) {
      // 1. Close exploded pieces back into intact fractal to hide the swap
      isOpenRef.current = false;
      setIsOpen(false);
      window.dispatchEvent(
        new CustomEvent("rgb:contact-reveal", {
          detail: { open: false, index: activeIndexRef.current },
        })
      );

      // 2. Swap logo while closed, then re-explode front pieces to reveal next logo
      swapTimerRef.current = window.setTimeout(() => {
        activeIndexRef.current = clamped;
        setActiveIndex(clamped);
        isOpenRef.current = true;
        setIsOpen(true);
        window.dispatchEvent(
          new CustomEvent("rgb:contact-reveal", {
            detail: { open: true, index: clamped },
          })
        );
        swapTimerRef.current = null;
      }, 280);
    } else {
      activeIndexRef.current = clamped;
      setActiveIndex(clamped);
      isOpenRef.current = true;
      setIsOpen(true);
      window.dispatchEvent(
        new CustomEvent("rgb:contact-reveal", {
          detail: { open: true, index: clamped },
        })
      );
    }
  }, []);

  // Listen for MobileDock toggle switches
  useEffect(() => {
    const onSelect = (e: Event) => {
      const idx = (e as CustomEvent<{ index?: number }>).detail?.index;
      if (typeof idx === "number") {
        switchChannel(idx, false);
      }
    };
    window.addEventListener("rgb:contact-select", onSelect);
    return () => window.removeEventListener("rgb:contact-select", onSelect);
  }, [switchChannel]);

  const current = CHANNELS[activeIndex];

  return (
    <main
      onTouchStart={(e) => {
        touchStartXRef.current = e.touches[0]?.clientX ?? null;
      }}
      onTouchEnd={(e) => {
        if (touchStartXRef.current === null) return;
        const dx = (e.changedTouches[0]?.clientX ?? touchStartXRef.current) - touchStartXRef.current;
        touchStartXRef.current = null;
        if (Math.abs(dx) > 40) {
          switchChannel(activeIndexRef.current + (dx < 0 ? 1 : -1), true);
        }
      }}
      className="pointer-events-auto fixed inset-0 z-10 flex h-[100dvh] w-full touch-none flex-col justify-between overflow-hidden overscroll-none bg-transparent pb-48 text-white sm:hidden"
    >
      <canvas
        ref={glassCanvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-10 h-full w-full"
      />

      {/* Top header + alert inside Liquid Glass (no right-side channel pill) */}
      <header className="relative z-20 px-5 pt-20">
        <div ref={headerGlassRef} className="rounded-[20px] px-4 py-3.5">
          <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-white/55">
            Contact
          </p>

          <h1 className="mt-1.5 text-2xl font-medium tracking-tight text-white">
            Connect with RGB
          </h1>

          <p className="mt-1.5 text-[10px] font-medium uppercase tracking-[0.18em] text-white/50">
            {isOpen ? "Switch toggle or tap logo to open" : "Fractal core intact"}
          </p>
        </div>
      </header>

      {/* Center logo + text underneath inside WebGL2 Liquid Glass */}
      <div className="pointer-events-none fixed inset-0 z-20 flex items-center justify-center">
        <a
          ref={cardGlassRef}
          href={current.href}
          target={current.external ? "_blank" : undefined}
          rel={current.external ? "noopener noreferrer" : undefined}
          aria-label={`${current.label} — ${current.handle}`}
          className="pointer-events-auto flex flex-col items-center justify-center rounded-[20px] px-6 py-4 transition-all duration-300 ease-out active:scale-95"
          style={{
            opacity: isOpen ? 1 : 0,
            transform: isOpen ? "scale(1)" : "scale(0.62)",
            pointerEvents: isOpen ? "auto" : "none",
          }}
        >
          <span className="flex items-center justify-center text-white drop-shadow-[0_0_12px_rgba(255,255,255,0.45)]">
            <ChannelLogo index={activeIndex} size={42} />
          </span>
          <span className="mt-2.5 whitespace-nowrap text-[11px] font-medium tracking-[0.12em] text-white/95">
            {current.handle}
          </span>
        </a>
      </div>
    </main>
  );
}
