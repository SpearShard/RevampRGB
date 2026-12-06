"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const CHANNELS = [
  { code: "01", label: "Email", accent: "#ff2433" },
  { code: "02", label: "Instagram", accent: "#1ff261" },
  { code: "03", label: "YouTube", accent: "#0056e6" },
] as const;

export default function ContactSection() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isHolding, setIsHolding] = useState(false);
  const [charge, setCharge] = useState(0);
  const [thumbPos, setThumbPos] = useState<{ x: number; y: number } | null>(null);

  const activeIndexRef = useRef(0);
  const holdingRef = useRef(false);
  const chargeRef = useRef(0);
  const normRef = useRef({ nx: 0, ny: 0 });

  const syncChannel = useCallback((nextIdx: number) => {
    const clamped = ((nextIdx % CHANNELS.length) + CHANNELS.length) % CHANNELS.length;
    if (clamped !== activeIndexRef.current) {
      activeIndexRef.current = clamped;
      setActiveIndex(clamped);
    }
    return clamped;
  }, []);

  // Keep synced with MobileDock
  useEffect(() => {
    const onSelect = (e: Event) => {
      const idx = (e as CustomEvent<{ index?: number }>).detail?.index;
      if (typeof idx === "number") {
        syncChannel(idx);
      }
    };
    window.addEventListener("rgb:contact-select", onSelect);
    return () => window.removeEventListener("rgb:contact-select", onSelect);
  }, [syncChannel]);

  // Charge & gravity-well loop while thumb is held
  useEffect(() => {
    let rafId = 0;
    const tick = () => {
      rafId = requestAnimationFrame(tick);
      if (holdingRef.current) {
        chargeRef.current = Math.min(1, chargeRef.current + 0.032);
        setCharge(chargeRef.current);
        window.dispatchEvent(
          new CustomEvent("rgb:contact-gravity", {
            detail: {
              active: true,
              nx: normRef.current.nx,
              ny: normRef.current.ny,
              charge: chargeRef.current,
            },
          })
        );
      } else if (chargeRef.current > 0) {
        chargeRef.current = 0;
        setCharge(0);
      }
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const updateTouchNorm = (clientX: number, clientY: number) => {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    normRef.current = {
      nx: (clientX / w) * 2 - 1,
      ny: -((clientY / h) * 2 - 1),
    };
    setThumbPos({ x: clientX, y: clientY });
  };

  const releaseGravity = () => {
    if (!holdingRef.current) return;
    holdingRef.current = false;
    setIsHolding(false);
    setThumbPos(null);

    const next = syncChannel(activeIndexRef.current + 1);
    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      navigator.vibrate(12);
    }
    window.dispatchEvent(
      new CustomEvent("rgb:contact-gravity", {
        detail: { active: false, nx: normRef.current.nx, ny: normRef.current.ny, charge: 0 },
      })
    );
    window.dispatchEvent(
      new CustomEvent("rgb:contact-shockwave", {
        detail: { nx: normRef.current.nx, ny: normRef.current.ny, channel: next },
      })
    );
    window.dispatchEvent(new CustomEvent("rgb:contact-select", { detail: { index: next } }));
  };

  const current = CHANNELS[activeIndex];

  return (
    <main
      onTouchStart={(e) => {
        const t = e.touches[0];
        if (!t) return;
        holdingRef.current = true;
        setIsHolding(true);
        chargeRef.current = 0.08;
        updateTouchNorm(t.clientX, t.clientY);
      }}
      onTouchMove={(e) => {
        const t = e.touches[0];
        if (!t || !holdingRef.current) return;
        updateTouchNorm(t.clientX, t.clientY);
      }}
      onTouchEnd={releaseGravity}
      onTouchCancel={releaseGravity}
      className="pointer-events-auto relative z-10 flex h-[100svh] min-h-[560px] w-full touch-none flex-col justify-between overflow-hidden bg-transparent pb-48 text-white sm:hidden"
    >
      {/* Subtle gravity-well ring under thumb while holding */}
      {isHolding && thumbPos && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed z-10 -translate-x-1/2 -translate-y-1/2 rounded-full border transition-transform duration-75"
          style={{
            left: thumbPos.x,
            top: thumbPos.y,
            width: `${56 + charge * 44}px`,
            height: `${56 + charge * 44}px`,
            borderColor: `${current.accent}aa`,
            boxShadow: `0 0 ${18 + charge * 26}px ${current.accent}66`,
          }}
        />
      )}

      <header className="relative z-20 px-5 pt-20">
        <div className="flex items-center justify-between">
          <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-white/45">
            Gravity Field
          </p>
          <span
            className="rounded-full border bg-black/45 px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.18em] text-white/85 backdrop-blur-md transition-colors duration-200"
            style={{ borderColor: `${current.accent}88` }}
          >
            {current.code} · {current.label}
          </span>
        </div>

        <h1 className="mt-1.5 text-2xl font-medium tracking-tight text-white">
          Connect with RGB
        </h1>

        <p className="mt-2 text-[10px] font-medium uppercase tracking-[0.18em] text-white/45">
          {isHolding
            ? "Pulling shards into orbit · Release to snap"
            : "Hold anywhere to pull · Release to snap"}
        </p>
      </header>
    </main>
  );
}
