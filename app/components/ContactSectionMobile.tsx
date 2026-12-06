"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const CHANNELS = [
  { code: "01", label: "Email", targetTilt: -0.85, accent: "#ff2433" },
  { code: "02", label: "Instagram", targetTilt: 0.0, accent: "#1ff261" },
  { code: "03", label: "YouTube", targetTilt: 0.85, accent: "#0056e6" },
] as const;

function channelFromTilt(tiltX: number): number {
  if (tiltX < -0.34) return 0;
  if (tiltX > 0.34) return 2;
  return 1;
}

export default function ContactSection() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [tiltX, setTiltX] = useState(-0.85);
  const [needsGyroPermission, setNeedsGyroPermission] = useState(false);
  const [gyroActive, setGyroActive] = useState(false);

  const tiltRef = useRef({ x: -0.85, y: 0 });
  const targetTiltRef = useRef({ x: -0.85, y: 0 });
  const activeIndexRef = useRef(0);
  const dragStartRef = useRef<{ x: number; y: number; baseTiltX: number; baseTiltY: number } | null>(null);
  const isDraggingRef = useRef(false);

  const emitPrism = useCallback((x: number, y: number, idx: number) => {
    window.dispatchEvent(
      new CustomEvent("rgb:contact-prism", {
        detail: { tiltX: x, tiltY: y, activeChannel: idx },
      })
    );
  }, []);

  const syncChannel = useCallback((nextIdx: number) => {
    if (nextIdx !== activeIndexRef.current) {
      activeIndexRef.current = nextIdx;
      setActiveIndex(nextIdx);
      if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
        navigator.vibrate(8);
      }
      window.dispatchEvent(new CustomEvent("rgb:contact-select", { detail: { index: nextIdx } }));
    }
  }, []);

  // Listen for MobileDock selection changes -> glide prism to that channel
  useEffect(() => {
    const onSelect = (e: Event) => {
      const idx = (e as CustomEvent<{ index?: number }>).detail?.index;
      if (typeof idx === "number") {
        const clamped = ((idx % CHANNELS.length) + CHANNELS.length) % CHANNELS.length;
        if (clamped !== activeIndexRef.current) {
          activeIndexRef.current = clamped;
          setActiveIndex(clamped);
        }
        targetTiltRef.current.x = CHANNELS[clamped].targetTilt;
      }
    };
    window.addEventListener("rgb:contact-select", onSelect);
    return () => window.removeEventListener("rgb:contact-select", onSelect);
  }, []);

  // Smooth RAF loop for prism interpolation + emitting rgb:contact-prism
  useEffect(() => {
    let rafId = 0;
    const tick = () => {
      rafId = requestAnimationFrame(tick);
      const cur = tiltRef.current;
      const tgt = targetTiltRef.current;
      cur.x += (tgt.x - cur.x) * 0.16;
      cur.y += (tgt.y - cur.y) * 0.16;

      setTiltX(cur.x);
      const nextIdx = channelFromTilt(cur.x);
      syncChannel(nextIdx);
      emitPrism(cur.x, cur.y, nextIdx);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [emitPrism, syncChannel]);

  // DeviceOrientation gyroscope listener
  const attachGyro = useCallback(() => {
    const onOrientation = (e: DeviceOrientationEvent) => {
      if (isDraggingRef.current) return;
      if (typeof e.gamma !== "number") return;
      // gamma: left/right tilt [-90, 90], map [-32, 32] -> [-1, 1]
      const nx = Math.max(-1, Math.min(1, e.gamma / 32));
      // beta: front/back pitch, center around 45 deg
      const ny = typeof e.beta === "number" ? Math.max(-1, Math.min(1, (e.beta - 45) / 30)) : 0;
      targetTiltRef.current = { x: nx, y: ny };
      setGyroActive(true);
    };
    window.addEventListener("deviceorientation", onOrientation, { passive: true });
    return () => window.removeEventListener("deviceorientation", onOrientation);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined" || typeof DeviceOrientationEvent === "undefined") return;
    const DOE = DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<"granted" | "denied"> };
    if (typeof DOE.requestPermission === "function") {
      const f = requestAnimationFrame(() => setNeedsGyroPermission(true));
      return () => cancelAnimationFrame(f);
    }
    return attachGyro();
  }, [attachGyro]);

  const handleEnableGyro = async () => {
    const DOE = DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<"granted" | "denied"> };
    if (typeof DOE.requestPermission === "function") {
      try {
        const res = await DOE.requestPermission();
        if (res === "granted") {
          setNeedsGyroPermission(false);
          attachGyro();
        }
      } catch {
        // user declined; thumb drag remains active
      }
    }
  };

  const current = CHANNELS[activeIndex];
  const needlePct = ((tiltX + 1) / 2) * 100;

  return (
    <main
      onTouchStart={(e) => {
        const t = e.touches[0];
        if (!t) return;
        isDraggingRef.current = true;
        dragStartRef.current = {
          x: t.clientX,
          y: t.clientY,
          baseTiltX: targetTiltRef.current.x,
          baseTiltY: targetTiltRef.current.y,
        };
      }}
      onTouchMove={(e) => {
        const start = dragStartRef.current;
        const t = e.touches[0];
        if (!start || !t) return;
        const dx = (t.clientX - start.x) / Math.max(120, window.innerWidth * 0.42);
        const dy = (t.clientY - start.y) / 180;
        targetTiltRef.current = {
          x: Math.max(-1, Math.min(1, start.baseTiltX + dx)),
          y: Math.max(-1, Math.min(1, start.baseTiltY + dy)),
        };
      }}
      onTouchEnd={() => {
        isDraggingRef.current = false;
        dragStartRef.current = null;
      }}
      onTouchCancel={() => {
        isDraggingRef.current = false;
        dragStartRef.current = null;
      }}
      className="pointer-events-auto relative z-10 flex h-[100svh] min-h-[560px] w-full touch-none flex-col justify-between overflow-hidden bg-transparent pb-48 text-white sm:hidden"
    >
      <header className="relative z-20 px-5 pt-20">
        <div className="flex items-center justify-between">
          <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-white/45">
            Prism Tuner
          </p>
          <div className="flex items-center gap-2">
            {needsGyroPermission && !gyroActive && (
              <button
                type="button"
                onClick={handleEnableGyro}
                className="rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.14em] text-white backdrop-blur-md active:scale-95"
              >
                Enable Tilt
              </button>
            )}
            <span
              className="rounded-full border bg-black/45 px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.18em] text-white/85 backdrop-blur-md transition-colors duration-200"
              style={{ borderColor: `${current.accent}88` }}
            >
              {current.code} · {current.label}
            </span>
          </div>
        </div>

        <h1 className="mt-1.5 text-2xl font-medium tracking-tight text-white">
          Connect with RGB
        </h1>

        {/* R / G / B Prism Alignment Meter */}
        <div className="mt-3">
          <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="absolute inset-y-0 left-0 w-1/3 opacity-45"
              style={{ background: "linear-gradient(90deg, #ff2433, transparent)" }}
            />
            <div
              className="absolute inset-y-0 left-1/3 w-1/3 opacity-45"
              style={{ background: "radial-gradient(circle, #1ff261 0%, transparent 80%)" }}
            />
            <div
              className="absolute inset-y-0 right-0 w-1/3 opacity-45"
              style={{ background: "linear-gradient(270deg, #0056e6, transparent)" }}
            />
            <div
              className="absolute top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white bg-white shadow-[0_0_10px_rgba(255,255,255,0.9)]"
              style={{ left: `${Math.max(4, Math.min(96, needlePct))}%` }}
            />
          </div>
          <div className="mt-1.5 flex items-center justify-between text-[9px] font-medium uppercase tracking-[0.18em] text-white/45">
            <span className={activeIndex === 0 ? "text-[#ff5c66]" : ""}>Tilt Left · Email</span>
            <span className={activeIndex === 1 ? "text-[#4dff88]" : ""}>Center · IG</span>
            <span className={activeIndex === 2 ? "text-[#4d8dff]" : ""}>Tilt Right · YT</span>
          </div>
        </div>
      </header>
    </main>
  );
}
