import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import AdminLogin from "./ui/AdminLogin";
import { isAdminSessionValid, ADMIN_SESSION_COOKIE } from "@/app/lib/admin-session";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const token = (await cookies()).get(ADMIN_SESSION_COOKIE)?.value;
  if (isAdminSessionValid(token)) redirect("/admin/projects");
  return <AdminLogin />;
}