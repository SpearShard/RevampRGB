import type { Metadata } from "next";
import localFont from "next/font/local";
import RgbAuraBackground from "@/app/components/bgwebglshaders/RgbAuraBackground";

const panchang = localFont({
  src: "../fonts/Panchang-Bold.woff2",
  variable: "--font-panchang",
  display: "swap",
});

export const metadata: Metadata = {
  title: "RGB Studio — CMS",
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`${panchang.variable} relative min-h-screen bg-[#050507] text-[#f2f2f5] antialiased`}>
      <div className="pointer-events-none fixed inset-0 z-0">
        <RgbAuraBackground />
      </div>
      <div className="relative z-10">{children}</div>
    </div>
  );
}
