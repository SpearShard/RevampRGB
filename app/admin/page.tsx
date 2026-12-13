import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import AdminLogin from "./ui/AdminLogin";
import { isAdminSessionValid, ADMIN_SESSION_COOKIE } from "@/app/lib/admin-session";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const jar = await cookies();
  const token = jar.get(ADMIN_SESSION_COOKIE)?.value;
  const hasSupabaseSession = Boolean(
    jar.get("rgb-cms-access")?.value || jar.get("rgb-cms-refresh")?.value
  );
  if (isAdminSessionValid(token) && hasSupabaseSession) {
    redirect("/admin/projects");
  }
  return <AdminLogin />;
}
