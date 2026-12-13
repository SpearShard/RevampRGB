import type { Metadata } from "next";
import type { CSSProperties } from "react";

export const metadata: Metadata = {
  title: "RGB Studio — CMS",
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="relative min-h-screen overflow-x-hidden bg-[#050507] text-[#f2f2f5] antialiased"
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
            "radial-gradient(60% 45% at 12% 8%, rgba(255, 46, 85, 0.08), transparent 65%)",
            "radial-gradient(50% 40% at 52% 0%, rgba(38, 242, 112, 0.05), transparent 65%)",
            "radial-gradient(60% 50% at 88% 12%, rgba(47, 123, 255, 0.09), transparent 65%)",
            "radial-gradient(70% 55% at 50% 100%, rgba(255, 255, 255, 0.025), transparent 70%)",
          ].join(", "),
        }}
      />
      <div className="relative z-10">{children}</div>
    </div>
  );
}
