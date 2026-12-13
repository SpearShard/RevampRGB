import type { Metadata } from "next";
import type { CSSProperties } from "react";

export const metadata: Metadata = {
  title: "RGB Studio — CMS",
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="relative min-h-screen overflow-x-hidden bg-[#09090b] text-[#f4f4f5] antialiased selection:bg-white/20 selection:text-white"
      style={{ "--font-chillax": "'Chillax', var(--font-ranade), sans-serif" } as CSSProperties}
    >
      <link rel="preconnect" href="https://api.fontshare.com" />
      <link
        rel="stylesheet"
        href="https://api.fontshare.com/v2/css?f[]=chillax@400,500,600,700&display=swap"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0"
        style={{
          backgroundImage: [
            "radial-gradient(65% 45% at 50% 0%, rgba(255, 255, 255, 0.045), transparent 70%)",
            "radial-gradient(50% 50% at 85% 90%, rgba(255, 255, 255, 0.02), transparent 70%)",
          ].join(", "),
        }}
      />
      <div className="relative z-10">{children}</div>
    </div>
  );
}
