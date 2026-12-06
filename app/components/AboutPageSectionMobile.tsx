"use client";

import { getGlassDpr, isLowEndDevice } from "../utils/perf-tier";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { LiquidGlassGL } from "../utils/liquid-glass";

const MANIFESTO = [
  "RGB Design is a multidisciplinary studio where architecture, materials, systems and ideas intersect.",
  "We work across scales from material prototypes and spatial installations to urban research and systemic strategies. Disciplines are not boundaries here, they are tools, enabling us to move fluidly between computation and craft, speculation and construction, research and making.",
  "Experimentation is central to our process. We test. We simulate. We prototype. We refine. Each project becomes a laboratory : a space to challenge assumptions and develop novel approaches through iteration.",
  "For us, research is not separate from practice. It is embedded in it. Materials are studied as systems. Data becomes spatial logic. Context becomes catalyst.",
  "We design to discover and in discovering, we build.",
];

const pillars = [
  {
    number: "01",
    title: "Material",
    text: "From products and furniture to material systems, we prototype, fabricate and test ideas, exploring matter as performance, structure and experience.",
    icon: "/icons/material.svg",
    color: "#ff2433",
  },
  {
    number: "02",
    title: "Systems",
    text: "Using computational design and research, we transform complexity into clear design logic - across product, building and urban environments.",
    icon: "/icons/computation.svg",
    color: "#1ff261",
  },
  {
    number: "03",
    title: "Space",
    text: "From installations to buildings and urban interventions, we translate experimentation into spatial experiences that respond to people, place and climate.",
    icon: "/icons/natural_intelligence.svg",
    color: "#0056e6",
  },
];

export default function AboutPageSection() {
  const [mobileIndex, setMobileIndex] = useState(0);
  const [showManifesto, setShowManifesto] = useState(false);
  const glassCanvasRef = useRef<HTMLCanvasElement>(null);
  const headerGlassRef = useRef<HTMLDivElement>(null);
  const cardGlassRef = useRef<HTMLDivElement>(null);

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

  useEffect(() => {
    const onAboutSelect = (event: Event) => {
      const idx = (event as CustomEvent<{ index?: number }>).detail?.index;
      if (typeof idx === "number") {
        setMobileIndex(Math.max(0, Math.min(pillars.length - 1, idx)));
      }
    };
    window.addEventListener("rgb:about-select", onAboutSelect);
    return () => window.removeEventListener("rgb:about-select", onAboutSelect);
  }, []);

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

      const shapes = [];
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
      if (cardEl) {
        const r = cardEl.getBoundingClientRect();
        if (r.width > 4 && r.height > 4) {
          shapes.push({
            ...glassBase,
            x: r.left + r.width * 0.5,
            y: r.top + r.height * 0.5,
            width: r.width,
            height: r.height,
            radius: 24,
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

  return (
    <main className="pointer-events-none fixed inset-0 z-10 flex h-[100dvh] w-full flex-col justify-between overflow-hidden overscroll-none bg-transparent pb-36 text-white sm:hidden">
      <canvas
        ref={glassCanvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-10 h-full w-full"
      />

      <header className="pointer-events-auto relative z-20 px-5 pt-20">
        <div ref={headerGlassRef} className="rounded-[20px] px-4 py-3.5">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-white/55">
              About RGB
            </p>
            <button
              type="button"
              onClick={() => setShowManifesto((v) => !v)}
              className="rounded-full border border-white/15 bg-black/35 px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.16em] text-white/80 transition-colors active:bg-white/15"
            >
              {showManifesto ? "Our Expertise" : "Manifesto"}
            </button>
          </div>
          <h1 className="mt-1.5 text-[15px] font-medium leading-snug tracking-tight text-white">
            {MANIFESTO[0]}
          </h1>
        </div>
      </header>

      {/* Centered Sliding Card Window (Tri-Axis Gyroscope fractal orbits around it) */}
      <div className="pointer-events-none relative z-20 flex flex-1 items-center justify-center px-6">
        <div
          ref={cardGlassRef}
          className="pointer-events-auto relative w-[288px] overflow-hidden rounded-[24px]"
        >
          {showManifesto ? (
            <div className="max-h-[300px] space-y-2.5 overflow-y-auto p-5 text-[11.5px] leading-relaxed text-white/78">
              {MANIFESTO.slice(1).map((p, i) => (
                <p key={i} className={i === MANIFESTO.length - 2 ? "font-medium text-white" : ""}>
                  {p}
                </p>
              ))}
            </div>
          ) : (
            <div
              className="flex w-full transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform"
              style={{ transform: `translate3d(-${mobileIndex * 100}%, 0, 0)` }}
            >
              {pillars.map((pillar) => (
                <article key={pillar.number} className="w-full shrink-0 p-5">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] tracking-[0.2em] text-white/55">
                      OUR EXPERTISE · {pillar.number} / 03
                    </span>
                    <div className="relative h-11 w-11 shrink-0">
                      <Image
                        src={pillar.icon}
                        alt=""
                        width={44}
                        height={44}
                        className="h-11 w-11 object-contain opacity-95"
                      />
                    </div>
                  </div>
                  <h2 className="mt-3.5 text-lg font-medium tracking-tight text-white">
                    {pillar.title}
                  </h2>
                  <p className="mt-2 text-xs leading-relaxed text-white/70">
                    {pillar.text}
                  </p>
                </article>
              ))}
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
