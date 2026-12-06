"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const CHANNELS = [
  {
    code: "01",
    label: "Email",
    handle: "hello@rgbstudio.com",
    href: "mailto:hello@rgbstudio.com",
    external: false,
    accent: "#ff2433",
  },
  {
    code: "02",
    label: "Instagram",
    handle: "@rgbdesign",
    href: "https://instagram.com",
    external: true,
    accent: "#1ff261",
  },
  {
    code: "03",
    label: "YouTube",
    handle: "RGB Design Studio",
    href: "https://youtube.com",
    external: true,
    accent: "#0056e6",
  },
] as const;

function ChannelLogo({ index, size = 56 }: { index: number; size?: number }) {
  if (index === 0) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        <rect x="2.5" y="4.5" width="19" height="15" rx="2.5" />
        <path d="M3.5 6.5L12 13l8.5-6.5" />
      </svg>
    );
  }
  if (index === 1) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="3" width="18" height="18" rx="5" />
        <circle cx="12" cy="12" r="4.2" />
        <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="5" width="20" height="14" rx="4" />
      <polygon points="10,9 16,12 10,15" fill="currentColor" stroke="none" />
    </svg>
  );
}

export default function ContactSection() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isOpen, setIsOpen] = useState(false);

  const activeIndexRef = useRef(0);
  const touchStartXRef = useRef<number | null>(null);

  const revealChannel = useCallback((nextIdx: number, emitSelect: boolean) => {
    const clamped = ((nextIdx % CHANNELS.length) + CHANNELS.length) % CHANNELS.length;
    activeIndexRef.current = clamped;
    setActiveIndex(clamped);
    setIsOpen(true);

    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      navigator.vibrate(10);
    }

    window.dispatchEvent(
      new CustomEvent("rgb:contact-reveal", { detail: { open: true, index: clamped } })
    );
    if (emitSelect) {
      window.dispatchEvent(new CustomEvent("rgb:contact-select", { detail: { index: clamped } }));
    }
  }, []);

  // Open fractal and reveal logo whenever MobileDock switches toggles
  useEffect(() => {
    const onSelect = (e: Event) => {
      const idx = (e as CustomEvent<{ index?: number }>).detail?.index;
      if (typeof idx === "number") {
        revealChannel(idx, false);
      }
    };
    window.addEventListener("rgb:contact-select", onSelect);
    return () => window.removeEventListener("rgb:contact-select", onSelect);
  }, [revealChannel]);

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
          revealChannel(activeIndexRef.current + (dx < 0 ? 1 : -1), true);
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
            className="rounded-full border bg-black/45 px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.18em] text-white/85 backdrop-blur-md transition-colors duration-200"
            style={{ borderColor: isOpen ? `${current.accent}88` : "rgba(255,255,255,0.16)" }}
          >
            {isOpen ? `${current.code} · ${current.label}` : "Core Intact"}
          </span>
        </div>

        <h1 className="mt-1.5 text-2xl font-medium tracking-tight text-white">
          Connect with RGB
        </h1>

        <p className="mt-2 text-[10px] font-medium uppercase tracking-[0.18em] text-white/45">
          {isOpen ? "Switch toggle or tap logo to open" : "Switch toggle or tap core to reveal"}
        </p>
      </header>

      {/* Three logos nestled inside the center of the fractal */}
      <div className="pointer-events-none fixed inset-0 z-10 flex items-center justify-center">
        <div className="relative flex h-36 w-36 items-center justify-center">
          {CHANNELS.map((ch, idx) => {
            const isSelected = idx === activeIndex;
            // When closed/intact, all 3 logos sit dimly clustered inside the fractal core.
            // When open, the selected logo blooms brightly at center while the others tuck away.
            const closedOffsets = [
              "translate(-22px, -10px) scale(0.54)",
              "translate(0px, 14px) scale(0.54)",
              "translate(22px, -10px) scale(0.54)",
            ];
            const transformStyle = !isOpen
              ? closedOffsets[idx]
              : isSelected
                ? "translate(0px, 0px) scale(1)"
                : "translate(0px, 0px) scale(0.4)";

            const opacity = !isOpen ? 0.24 : isSelected ? 1 : 0;

            return (
              <a
                key={ch.code}
                href={ch.href}
                target={ch.external ? "_blank" : undefined}
                rel={ch.external ? "noopener noreferrer" : undefined}
                onClick={(e) => {
                  if (!isOpen) {
                    e.preventDefault();
                    revealChannel(idx, true);
                  }
                }}
                aria-label={`${ch.label} — ${ch.handle}`}
                className="pointer-events-auto absolute flex flex-col items-center justify-center transition-all duration-500 ease-out"
                style={{
                  color: ch.accent,
                  opacity,
                  transform: transformStyle,
                  filter: isOpen && isSelected
                    ? `drop-shadow(0 0 18px ${ch.accent}aa)`
                    : "blur(0.6px)",
                  pointerEvents: !isOpen || isSelected ? "auto" : "none",
                }}
              >
                <ChannelLogo index={idx} size={58} />
                {isOpen && isSelected && (
                  <span className="mt-2 whitespace-nowrap text-[10px] font-medium uppercase tracking-[0.2em] text-white/80">
                    {ch.handle}
                  </span>
                )}
              </a>
            );
          })}
        </div>
      </div>
    </main>
  );
}
