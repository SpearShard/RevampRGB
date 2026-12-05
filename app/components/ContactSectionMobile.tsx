"use client";

import { useEffect, useState } from "react";

const LOGOS = [
  {
    name: "Email",
    glow: "drop-shadow-[0_0_28px_rgba(255,36,51,0.45)]",
    svg: (
      <svg viewBox="0 0 24 24" fill="none" className="h-20 w-20 text-white" aria-hidden="true">
        <rect x="2.5" y="4.5" width="19" height="15" rx="3" stroke="currentColor" strokeWidth="1.6" />
        <path d="M3.5 6.5L11.1 12.6C11.63 13.02 12.37 13.02 12.9 12.6L20.5 6.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    name: "Instagram",
    glow: "drop-shadow-[0_0_28px_rgba(31,242,97,0.45)]",
    svg: (
      <svg viewBox="0 0 24 24" fill="none" className="h-20 w-20 text-white" aria-hidden="true">
        <rect x="3" y="3" width="18" height="18" rx="5" stroke="currentColor" strokeWidth="1.6" />
        <circle cx="12" cy="12" r="4.2" stroke="currentColor" strokeWidth="1.6" />
        <circle cx="17.2" cy="6.8" r="1.1" fill="currentColor" />
      </svg>
    ),
  },
  {
    name: "YouTube",
    glow: "drop-shadow-[0_0_28px_rgba(0,86,230,0.5)]",
    svg: (
      <svg viewBox="0 0 24 24" fill="none" className="h-20 w-20 text-white" aria-hidden="true">
        <rect x="2.2" y="5" width="19.6" height="14" rx="4.2" stroke="currentColor" strokeWidth="1.6" />
        <path d="M10.2 9.2L15.6 12L10.2 14.8V9.2Z" fill="currentColor" />
      </svg>
    ),
  },
] as const;

export default function ContactSection() {
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    const onSelect = (e: Event) => {
      const idx = (e as CustomEvent<{ index?: number }>).detail?.index;
      if (typeof idx === "number") {
        setActiveIndex(((idx % LOGOS.length) + LOGOS.length) % LOGOS.length);
      }
    };
    window.addEventListener("rgb:contact-select", onSelect);
    return () => window.removeEventListener("rgb:contact-select", onSelect);
  }, []);

  return (
    <main className="pointer-events-none relative z-10 flex h-[100svh] min-h-[560px] w-full flex-col justify-between overflow-hidden bg-transparent pb-48 text-white sm:hidden">
      <header className="relative z-20 px-5 pt-20">
        <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-white/45">
          Contact
        </p>
        <h1 className="mt-1.5 text-2xl font-medium tracking-tight text-white">
          Connect with RGB
        </h1>
      </header>

      {/* Centered Official Logo SVG surrounded by the revolving RGB fractal pieces */}
      <div className="relative z-20 flex flex-1 items-center justify-center">
        <div className="relative flex h-28 w-28 items-center justify-center">
          {LOGOS.map((logo, idx) => {
            const active = idx === activeIndex;
            return (
              <div
                key={logo.name}
                className={`absolute inset-0 flex items-center justify-center transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  active
                    ? `scale-100 opacity-100 ${logo.glow}`
                    : "scale-75 opacity-0"
                }`}
              >
                {logo.svg}
              </div>
            );
          })}
        </div>
      </div>
    </main>
  );
}
