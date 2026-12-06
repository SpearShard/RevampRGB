"use client";

import { useEffect, useRef, useState } from "react";

const CHANNELS = [
  { code: "01", label: "Email", hint: "Swipe or slide dock", accent: "#ff2433" },
  { code: "02", label: "Instagram", hint: "Swipe or slide dock", accent: "#1ff261" },
  { code: "03", label: "YouTube", hint: "Swipe or slide dock", accent: "#0056e6" },
] as const;

export default function ContactSection() {
  const [activeIndex, setActiveIndex] = useState(0);
  const touchStartXRef = useRef<number | null>(null);

  useEffect(() => {
    const onSelect = (e: Event) => {
      const idx = (e as CustomEvent<{ index?: number }>).detail?.index;
      if (typeof idx === "number") {
        setActiveIndex(((idx % CHANNELS.length) + CHANNELS.length) % CHANNELS.length);
      }
    };
    window.addEventListener("rgb:contact-select", onSelect);
    return () => window.removeEventListener("rgb:contact-select", onSelect);
  }, []);

  const stepChannel = (delta: number) => {
    const next = (activeIndex + delta + CHANNELS.length) % CHANNELS.length;
    setActiveIndex(next);
    window.dispatchEvent(new CustomEvent("rgb:contact-select", { detail: { index: next } }));
  };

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
          stepChannel(dx < 0 ? 1 : -1);
        }
      }}
      className="pointer-events-auto relative z-10 flex h-[100svh] min-h-[560px] w-full flex-col justify-between overflow-hidden bg-transparent pb-48 text-white sm:hidden"
    >
      <header className="relative z-20 px-5 pt-20">
        <div className="flex items-center justify-between">
          <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-white/45">
            Contact
          </p>
          <span
            className="rounded-full border border-white/12 bg-black/40 px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.18em] text-white/75 backdrop-blur-md"
            style={{ borderColor: `${current.accent}55` }}
          >
            {current.code} · {current.label}
          </span>
        </div>
        <h1 className="mt-1.5 text-2xl font-medium tracking-tight text-white">
          Connect with RGB
        </h1>
      </header>
    </main>
  );
}
