"use client";

import { useEffect, useState } from "react";

const PILLARS = [
  {
    number: "01",
    title: "Material Experiments",
    category: "Pillar 01 / 03",
    text: "We explore the character of materials, testing their limits and discovering new ways to shape spaces, objects, and experiences.",
    icon: "/icons/material.svg",
  },
  {
    number: "02",
    title: "Computational Design",
    category: "Pillar 02 / 03",
    text: "We use computational thinking and custom digital workflows to turn complex inputs into clear, purposeful forms.",
    icon: "/icons/computation.svg",
  },
  {
    number: "03",
    title: "Multi-disciplinary",
    category: "Pillar 03 / 03",
    text: "We move across scales and disciplines, bringing architecture, design, technology, and craft into one connected process.",
    icon: "/icons/natural_intelligence.svg",
  },
] as const;

export default function AboutPageSection() {
  const [mobileIndex, setMobileIndex] = useState(0);

  useEffect(() => {
    const onAboutSelect = (event: Event) => {
      const idx = (event as CustomEvent<{ index?: number }>).detail?.index;
      if (typeof idx === "number") {
        setMobileIndex(Math.max(0, Math.min(PILLARS.length - 1, idx)));
      }
    };
    window.addEventListener("rgb:about-select", onAboutSelect);
    return () => window.removeEventListener("rgb:about-select", onAboutSelect);
  }, []);

  useEffect(() => {
    const pillar = PILLARS[mobileIndex] ?? PILLARS[0];
    window.dispatchEvent(
      new CustomEvent("rgb:about-info", {
        detail: {
          index: mobileIndex,
          number: pillar.number,
          title: pillar.title,
          category: pillar.category,
          text: pillar.text,
          icon: pillar.icon,
        },
      })
    );
  }, [mobileIndex]);

  return (
    <main className="pointer-events-none relative z-10 flex h-[100svh] min-h-[560px] w-full flex-col justify-between overflow-hidden bg-transparent pb-44 text-white sm:hidden">
      <header className="relative z-20 px-5 pt-20">
        <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-white/45">
          About RGB
        </p>
        <h1 className="mt-1.5 text-2xl font-medium tracking-tight text-white">
          Curiosity first.
        </h1>
      </header>
    </main>
  );
}
