import type { Metadata } from "next";
import { Inter } from "next/font/google";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "RGB Studio — CMS",
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div
      className={`cms-shell ${inter.variable} min-h-screen bg-[#0B0C0E] font-[family-name:var(--font-inter)] text-[#F2F4F7] antialiased selection:bg-white/15 selection:text-white`}
    >
      {children}
    </div>
  );
}
