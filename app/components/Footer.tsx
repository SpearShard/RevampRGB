"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import gsap from "gsap";
import { LiquidGlassGL } from "../utils/liquid-glass";
import { createDockBackdrop } from "../utils/dock-backdrop";

export default function Footer() {
  const pathname = usePathname();
  const footerRef = useRef<HTMLElement>(null);
  const previousPathRef = useRef(pathname);
  const hasMountedRef = useRef(false);

  const mobileWrapRef = useRef<HTMLDivElement>(null);
  const mobileCanvasRef = useRef<HTMLCanvasElement>(null);
  const rSpanRef = useRef<HTMLSpanElement>(null);
  const gSpanRef = useRef<HTMLSpanElement>(null);
  const bSpanRef = useRef<HTMLSpanElement>(null);
  const [glassReady, setGlassReady] = useState(false);

  const hideMobileFooter =
    pathname === "/project" || pathname === "/about" || pathname === "/contact";

  useLayoutEffect(() => {
    const footer = footerRef.current;
    if (!footer) return;

    const isProjectsPage = pathname === "/project";

    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      previousPathRef.current = pathname;
      if (isProjectsPage) {
        footer.style.display = "none";
        gsap.set(footer, { yPercent: 100, autoAlpha: 0 });
      }
      return;
    }

    const previousPath = previousPathRef.current;
    previousPathRef.current = pathname;
    const wasProjectsPage = previousPath === "/project";

    gsap.killTweensOf(footer);

    if (isProjectsPage) {
      footer.style.display = "block";
      gsap.to(footer, {
        yPercent: 100,
        autoAlpha: 0,
        duration: 0.68,
        ease: "power3.inOut",
        onComplete: () => {
          footer.style.display = "none";
        },
      });
      return;
    }

    if (wasProjectsPage) {
      footer.style.display = "";
      gsap.fromTo(
        footer,
        { yPercent: 100, autoAlpha: 0 },
        {
          yPercent: 0,
          autoAlpha: 1,
          duration: 0.78,
          ease: "power3.out",
          clearProps: "transform,opacity,visibility,display",
        }
      );
    }
  }, [pathname]);

  useEffect(() => {
    if (hideMobileFooter || typeof window === "undefined" || window.innerWidth >= 768) {
      setGlassReady(false);
      return;
    }
    const wrap = mobileWrapRef.current;
    const outCanvas = mobileCanvasRef.current;
    if (!wrap || !outCanvas) return;

    const outCtx = outCanvas.getContext("2d");
    if (!outCtx) return;

    const lgCanvas = document.createElement("canvas");
    let lg: LiquidGlassGL;
    try {
      lg = new LiquidGlassGL(lgCanvas);
    } catch {
      return;
    }

    let paint = createDockBackdrop();
    const crop = document.createElement("canvas");
    const cropCtx = crop.getContext("2d");
    let rafId = 0;
    let markedReady = false;

    const letters: Array<{
      char: string;
      ref: React.RefObject<HTMLSpanElement | null>;
      tint: [number, number, number];
      rim: string;
    }> = [
      { char: "R", ref: rSpanRef, tint: [1.0, 0.14, 0.2], rim: "rgba(255, 80, 95, 0.42)" },
      { char: "G", ref: gSpanRef, tint: [0.12, 0.95, 0.38], rim: "rgba(65, 250, 125, 0.42)" },
      { char: "B", ref: bSpanRef, tint: [0.04, 0.36, 1.0], rim: "rgba(70, 140, 255, 0.46)" },
    ];

    const tick = () => {
      rafId = requestAnimationFrame(tick);
      if (!cropCtx) return;
      const wr = wrap.getBoundingClientRect();
      if (wr.width < 4 || wr.height < 4 || wr.bottom < 0 || wr.top > window.innerHeight) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const backdrop = paint(wr, dpr, [wrap]);
      if (!backdrop) return;

      const w = Math.round(wr.width * dpr);
      const h = Math.round(wr.height * dpr);
      if (crop.width !== w || crop.height !== h) {
        crop.width = w;
        crop.height = h;
      }
      if (outCanvas.width !== w || outCanvas.height !== h) {
        outCanvas.width = w;
        outCanvas.height = h;
      }

      cropCtx.fillStyle = "#050505";
      cropCtx.fillRect(0, 0, w, h);
      cropCtx.drawImage(backdrop, -wr.left * dpr, -wr.top * dpr);

      lg.resize(wr.width, wr.height, dpr);
      try {
        lg.setBackground(crop);
      } catch {
        paint = createDockBackdrop();
        crop.width = 0;
        return;
      }

      const shapes = letters
        .map((item) => {
          const el = item.ref.current;
          if (!el) return null;
          const sr = el.getBoundingClientRect();
          if (sr.width < 2 || sr.height < 2) return null;
          return {
            x: sr.left - wr.left + sr.width * 0.5,
            y: sr.top - wr.top + sr.height * 0.5,
            width: sr.width,
            height: sr.height,
            radius: 10,
            bezel: 14,
            thickness: 34,
            ior: 1.5,
            dispersion: 0.075,
            blur: 0.8,
            tint: item.tint,
            tintAmount: 0.38,
            saturation: 1.35,
            specular: 1.1,
            fresnel: 0.28,
            lightAngle: 135,
            shadow: 0,
          };
        })
        .filter((s): s is NonNullable<typeof s> => s !== null);

      if (shapes.length === 0) return;
      lg.draw(shapes);

      outCtx.save();
      outCtx.setTransform(1, 0, 0, 1, 0, 0);
      outCtx.clearRect(0, 0, w, h);
      outCtx.globalCompositeOperation = "source-over";
      outCtx.drawImage(lgCanvas, 0, 0);

      outCtx.scale(dpr, dpr);
      outCtx.textAlign = "center";
      outCtx.textBaseline = "middle";

      // Mask the refracted Liquid Glass to the exact R, G, B glyph shapes
      outCtx.globalCompositeOperation = "destination-in";
      for (const item of letters) {
        const el = item.ref.current;
        if (!el) continue;
        const sr = el.getBoundingClientRect();
        const style = getComputedStyle(el);
        outCtx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
        outCtx.fillStyle = "#fff";
        outCtx.fillText(
          item.char,
          sr.left - wr.left + sr.width * 0.5,
          sr.top - wr.top + sr.height * 0.52
        );
      }

      // Subtle tinted glass rim around each letter
      outCtx.globalCompositeOperation = "source-over";
      outCtx.lineWidth = 1;
      for (const item of letters) {
        const el = item.ref.current;
        if (!el) continue;
        const sr = el.getBoundingClientRect();
        const style = getComputedStyle(el);
        outCtx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
        outCtx.strokeStyle = item.rim;
        outCtx.strokeText(
          item.char,
          sr.left - wr.left + sr.width * 0.5,
          sr.top - wr.top + sr.height * 0.52
        );
      }
      outCtx.restore();

      if (!markedReady) {
        markedReady = true;
        setGlassReady(true);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      lg.dispose();
    };
  }, [hideMobileFooter]);

  return (
    <>
      <footer
        ref={footerRef}
        className="relative hidden md:block overflow-hidden pt-20 text-white will-change-transform"
      >
        {/* Noise */}
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.025]"
          style={{
            backgroundImage:
              "url('https://grainy-gradients.vercel.app/noise.svg')",
          }}
        />

        <div className="relative z-10">
          <div className="relative overflow-hidden">
            <div className="translate-y-[18%]">
              <h2 className="flex select-none justify-center text-center text-[5rem] font-[500] uppercase leading-[0.8] tracking-[-0.1em] text-white sm:text-[7rem] md:text-[10rem] lg:text-[14rem] xl:text-[18rem]">
                <span className="transition-colors duration-500 hover:text-red-500">R</span>
                <span className="transition-colors duration-500 hover:text-green-500">G</span>
                <span className="transition-colors duration-500 hover:text-blue-500">B</span>
                <span>&nbsp;Design</span>
              </h2>
            </div>
            <div className="pointer-events-none absolute bottom-0 left-0 h-[180px] w-full bg-gradient-to-t from-[#050505] to-transparent" />
          </div>
        </div>
      </footer>

      {!hideMobileFooter && (
        <footer className="relative z-[10] w-full overflow-hidden bg-transparent pt-24 pb-2 text-white md:hidden">
          {/* Subtle Noise */}
          <div
            className="pointer-events-none absolute inset-0 opacity-[0.025]"
            style={{
              backgroundImage:
                "url('https://grainy-gradients.vercel.app/noise.svg')",
            }}
          />

          <div className="relative z-10 flex items-center justify-between px-5 pb-6 font-mono text-[10px] uppercase tracking-[0.22em] text-white/45">
            <span>RGB Design Studio</span>
            <span>ROSHNI GERA © 2026</span>
          </div>

          <div ref={mobileWrapRef} className="relative z-10 overflow-hidden py-3">
            <canvas
              ref={mobileCanvasRef}
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-20 h-full w-full"
            />
            <div className="relative z-10 translate-y-[10%]">
              <h2 className="flex select-none justify-center text-center text-[18.5vw] font-[500] uppercase leading-[0.84] tracking-[-0.09em] text-white">
                <span ref={rSpanRef} className={glassReady ? "text-transparent" : "text-[#ff2433]"}>
                  R
                </span>
                <span ref={gSpanRef} className={glassReady ? "text-transparent" : "text-[#1ff261]"}>
                  G
                </span>
                <span ref={bSpanRef} className={glassReady ? "text-transparent" : "text-[#0056e6]"}>
                  B
                </span>
                <span className="text-white">&nbsp;Design</span>
              </h2>
            </div>
            <div className="pointer-events-none absolute bottom-0 left-0 z-30 h-20 w-full bg-gradient-to-t from-[#050505] to-transparent" />
          </div>
        </footer>
      )}
    </>
  );
}
