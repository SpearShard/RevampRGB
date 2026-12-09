import { redirect } from "next/navigation";
import { getCmsAdmin } from "@/app/lib/cms-session";
import DriveConnectionCard from "../ui/DriveConnectionCard";

export const dynamic = "force-dynamic";

export default async function AdminDrivePage() {
  const admin = await getCmsAdmin();
  if (!admin) redirect("/admin");
  return (
    <main className="min-h-screen bg-[#08090a] px-5 py-12 text-[#f3f2ee] sm:px-8">
      <div className="mx-auto max-w-2xl">
        <a href="/admin/projects" className="text-xs uppercase tracking-[0.16em] text-white/40 hover:text-white">← Back to CMS</a>
        <p className="mt-12 text-[10px] uppercase tracking-[0.22em] text-white/35">CMS / Storage</p>
        <h1 className="mt-3 text-4xl font-medium tracking-[-0.06em]">Google Drive</h1>
        <p className="mt-3 max-w-lg text-sm leading-6 text-white/45">Connect the studio's Drive account and verify that the configured media folder is accessible for uploads.</p>
        <div className="mt-10"><DriveConnectionCard /></div>
      </div>
    </main>
  );
}
