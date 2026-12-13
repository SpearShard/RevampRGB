import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "RGB CMS",
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <div className="min-h-screen bg-[#f7f7f5] text-[#171815]">{children}</div>;
}
