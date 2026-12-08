import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import ProjectsDashboard from "../ui/ProjectsDashboard";
import { isAdminSessionValid, ADMIN_SESSION_COOKIE } from "@/app/lib/admin-session";

export const dynamic = "force-dynamic";

export default async function AdminProjectsPage() {
  const token = (await cookies()).get(ADMIN_SESSION_COOKIE)?.value;
  if (!isAdminSessionValid(token)) redirect("/admin");
  return <ProjectsDashboard email={process.env.ADMIN_LOGIN_ID || "Admin"} role="admin" />;
}