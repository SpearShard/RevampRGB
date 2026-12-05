"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Check, Copy, Mail } from "lucide-react";
import LiquidSurface from "./LiquidSurface";

const STUDIO_EMAIL = "hello@rgbstudio.com";

const CHANNELS = [
  {
    code: "01",
    label: "Email",
    handle: STUDIO_EMAIL,
    href: `mailto:${STUDIO_EMAIL}`,
    external: false,
    accent: "#ff2433",
    desc: "Direct Studio Mail",
  },
  {
    code: "02",
    label: "Instagram",
    handle: "@rgbdesign",
    href: "https://instagram.com",
    external: true,
    accent: "#1ff261",
    desc: "Visual Journal",
  },
  {
    code: "03",
    label: "YouTube",
    handle: "RGB Design Studio",
    href: "https://youtube.com",
    external: true,
    accent: "#0056e6",
    desc: "Motion & Film",
  },
] as const;

export default function ContactSection() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [copied, setCopied] = useState(false);
  const touchStartXRef = useRef<number | null>(null);

  useEffect(() => {
    const onSelect = (event: Event) => {
      const idx = (event as CustomEvent<{ index?: number }>).detail?.index;
      if (typeof idx === "number" && !Number.isNaN(idx)) {
        setActiveIndex(((idx % CHANNELS.length) + CHANNELS.length) % CHANNELS.length);
      }
    };
    window.addEventListener("rgb:contact-select", onSelect);
    return () => window.removeEventListener("rgb:contact-select", onSelect);
  }, []);

  const selectChannel = (idx: number) => {
    const next = ((idx % CHANNELS.length) + CHANNELS.length) % CHANNELS.length;
    setActiveIndex(next);
    window.dispatchEvent(new CustomEvent("rgb:contact-select", { detail: { index: next } }));
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(STUDIO_EMAIL);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      window.location.href = `mailto:${STUDIO_EMAIL}`;
    }
  };

  const active = CHANNELS[activeIndex];

  return (
    <main className="pointer-events-none relative z-10 flex h-[100svh] min-h-[580px] w-full flex-col justify-between overflow-hidden bg-transparent pb-48 text-white sm:hidden">
      <header className="relative z-20 px-5 pt-20">
        <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-white/45">
          Contact
        </p>
        <h1 className="mt-1.5 text-2xl font-medium tracking-tight text-white">
          Connect with RGB
        </h1>
      </header>

      {/* Swipeable Fractal Stage (3D fractal forms the active logo in the center) */}
      <div
        onTouchStart={(e) => {
          touchStartXRef.current = e.touches[0]?.clientX ?? null;
        }}
        onTouchEnd={(e) => {
          if (touchStartXRef.current === null) return;
          const dx = (e.changedTouches[0]?.clientX ?? touchStartXRef.current) - touchStartXRef.current;
          touchStartXRef.current = null;
          if (Math.abs(dx) > 36) {
            selectChannel(activeIndex + (dx < 0 ? 1 : -1));
          }
        }}
        className="pointer-events-auto relative z-20 flex flex-1 flex-col items-center justify-end px-5 pb-3"
      >
        {/* Spatial Orbital Channel Nodes */}
        <div className="mb-3 flex w-full max-w-[340px] items-center justify-center gap-2">
          {CHANNELS.map((ch, idx) => {
            const isSelected = idx === activeIndex;
            const arcOffset = idx === 1 ? "-translate-y-2" : "translate-y-0";
            return (
              <button
                key={ch.label}
                type="button"
                onClick={() => selectChannel(idx)}
                className={`relative isolate flex flex-1 items-center justify-center gap-2 overflow-hidden rounded-full px-3 py-2 text-[11px] font-medium transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${arcOffset} ${
                  isSelected
                    ? "scale-[1.04] text-white shadow-[0_10px_28px_rgba(0,0,0,0.55)]"
                    : "scale-95 text-white/55 opacity-75"
                }`}
              >
                <LiquidSurface radius={999} />
                <span
                  className="h-2 w-2 shrink-0 rounded-full transition-transform duration-300"
                  style={{
                    backgroundColor: ch.accent,
                    boxShadow: isSelected ? `0 0 12px ${ch.accent}` : "none",
                    transform: isSelected ? "scale(1.2)" : "scale(0.85)",
                  }}
                />
                <span className="truncate tracking-tight">{ch.label}</span>
              </button>
            );
          })}
        </div>

        {/* Active Channel Liquid Glass Action Card */}
        <div className="relative isolate w-full max-w-[340px] overflow-hidden rounded-[20px] px-4 py-3 shadow-[0_18px_40px_rgba(0,0,0,0.55)]">
          <LiquidSurface radius={20} />
          <div className="relative z-10 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-white/50">
                  {active.code} · {active.desc}
                </span>
              </div>
              <p className="mt-0.5 truncate text-sm font-medium tracking-tight text-white">
                {active.handle}
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              {activeIndex === 0 && (
                <button
                  type="button"
                  onClick={handleCopy}
                  aria-label="Copy email"
                  className="flex h-8 items-center gap-1 rounded-full bg-white/[0.12] px-3 text-[11px] font-medium text-white ring-1 ring-inset ring-white/20 active:scale-95"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-[#1ff261]" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copied ? "Copied" : "Copy"}</span>
                </button>
              )}
              <a
                href={active.href}
                target={active.external ? "_blank" : undefined}
                rel={active.external ? "noreferrer" : undefined}
                aria-label={`Open ${active.label}`}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white/[0.14] text-white ring-1 ring-inset ring-white/25 active:scale-95"
              >
                {activeIndex === 0 ? <Mail className="h-3.5 w-3.5" /> : <ArrowUpRight className="h-3.5 w-3.5" />}
              </a>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
