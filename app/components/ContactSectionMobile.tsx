"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const CHANNELS = [
  { code: "01", label: "Email", accent: "#ff2433" },
  { code: "02", label: "Instagram", accent: "#1ff261" },
  { code: "03", label: "YouTube", accent: "#0056e6" },
] as const;

export default function ContactSection() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [dialPos, setDialPos] = useState(0);

  const dialRef = useRef(0);
  const targetDialRef = useRef(0);
  const activeIndexRef = useRef(0);
  const isDraggingRef = useRef(false);
  const dragStartYRef = useRef(0);
  const dragBaseDialRef = useRef(0);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const playDetentTick = useCallback(() => {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      if (!audioCtxRef.current) {
        audioCtxRef.current = new AudioCtx();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === "suspended") {
        void ctx.resume();
      }
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(520, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(140, ctx.currentTime + 0.025);
      gain.gain.setValueAtTime(0.06, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.028);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.03);
    } catch {
      // ignore audio context restrictions
    }
  }, []);

  const syncChannel = useCallback(
    (nextIdx: number, emitSelect: boolean) => {
      const clamped = Math.max(0, Math.min(2, nextIdx));
      if (clamped !== activeIndexRef.current) {
        activeIndexRef.current = clamped;
        setActiveIndex(clamped);
        playDetentTick();
        if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
          navigator.vibrate(10);
        }
        if (emitSelect) {
          window.dispatchEvent(new CustomEvent("rgb:contact-select", { detail: { index: clamped } }));
        }
      }
    },
    [playDetentTick]
  );

  // Sync with MobileDock
  useEffect(() => {
    const onSelect = (e: Event) => {
      const idx = (e as CustomEvent<{ index?: number }>).detail?.index;
      if (typeof idx === "number") {
        const clamped = ((idx % CHANNELS.length) + CHANNELS.length) % CHANNELS.length;
        targetDialRef.current = clamped;
        syncChannel(clamped, false);
      }
    };
    window.addEventListener("rgb:contact-select", onSelect);
    return () => window.removeEventListener("rgb:contact-select", onSelect);
  }, [syncChannel]);

  // Smooth spring interpolation + detent snap when released
  useEffect(() => {
    let rafId = 0;
    const tick = () => {
      rafId = requestAnimationFrame(tick);
      if (!isDraggingRef.current) {
        const nearest = Math.round(targetDialRef.current);
        targetDialRef.current += (nearest - targetDialRef.current) * 0.16;
      }
      dialRef.current += (targetDialRef.current - dialRef.current) * 0.22;
      setDialPos(dialRef.current);

      const snapped = Math.max(0, Math.min(2, Math.round(dialRef.current)));
      syncChannel(snapped, isDraggingRef.current);

      window.dispatchEvent(
        new CustomEvent("rgb:contact-dial", {
          detail: { dialPos: dialRef.current, activeChannel: snapped },
        })
      );
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [syncChannel]);

  const current = CHANNELS[activeIndex];

  return (
    <main
      onTouchStart={(e) => {
        const t = e.touches[0];
        if (!t) return;
        isDraggingRef.current = true;
        dragStartYRef.current = t.clientY;
        dragBaseDialRef.current = targetDialRef.current;
      }}
      onTouchMove={(e) => {
        const t = e.touches[0];
        if (!t || !isDraggingRef.current) return;
        const delta = (dragStartYRef.current - t.clientY) / 145;
        targetDialRef.current = Math.max(0, Math.min(2, dragBaseDialRef.current + delta));
      }}
      onTouchEnd={() => {
        isDraggingRef.current = false;
        const nearest = Math.max(0, Math.min(2, Math.round(targetDialRef.current)));
        targetDialRef.current = nearest;
        syncChannel(nearest, true);
      }}
      onTouchCancel={() => {
        isDraggingRef.current = false;
      }}
      className="pointer-events-auto relative z-10 flex h-[100svh] min-h-[560px] w-full touch-none flex-col justify-between overflow-hidden bg-transparent pb-48 text-white sm:hidden"
    >
      <header className="relative z-20 px-5 pt-20">
        <div className="flex items-center justify-between">
          <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-white/45">
            Transmission Dial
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
          Scrub vertically to tune sculpture
        </p>
      </header>

      {/* Precision vertical lens-ring detent scale on right edge */}
      <aside
        aria-hidden="true"
        className="pointer-events-none fixed right-4 top-1/2 z-20 flex -translate-y-1/2 flex-col items-end gap-5"
      >
        {CHANNELS.map((ch, idx) => {
          const dist = Math.abs(dialPos - idx);
          const isNear = dist < 0.45;
          return (
            <div key={ch.code} className="flex items-center gap-2">
              <span
                className="text-[9px] font-medium uppercase tracking-[0.18em] transition-opacity duration-150"
                style={{
                  color: isNear ? ch.accent : "rgba(255,255,255,0.45)",
                  opacity: Math.max(0.35, 1 - dist * 0.45),
                }}
              >
                {ch.code}
              </span>
              <span
                className="block h-[2px] rounded-full transition-all duration-150"
                style={{
                  width: isNear ? "22px" : "10px",
                  backgroundColor: isNear ? ch.accent : "rgba(255,255,255,0.28)",
                  boxShadow: isNear ? `0 0 10px ${ch.accent}` : "none",
                }}
              />
            </div>
          );
        })}
      </aside>
    </main>
  );
}
