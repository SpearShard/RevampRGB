import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import ProjectsDashboard from "../ui/ProjectsDashboard";
import { getAdminSessionRole, ADMIN_SESSION_COOKIE } from "@/app/lib/admin-session";

export const dynamic = "force-dynamic";

export default async function AdminProjectsPage() {
  const jar = await cookies();
  const token = jar.get(ADMIN_SESSION_COOKIE)?.value;
  const role = getAdminSessionRole(token);
  const hasSupabaseSession = Boolean(
    jar.get("rgb-cms-access")?.value || jar.get("rgb-cms-refresh")?.value
  );
  if (!role || !hasSupabaseSession) redirect("/admin");
  return <ProjectsDashboard email={process.env.ADMIN_LOGIN_ID || "CMS user"} role={role} />;
}
