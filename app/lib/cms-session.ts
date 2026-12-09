import { cookies } from "next/headers";

export type CmsAdmin = { id: string; email: string | null; role: string };

export async function getCmsAdmin(): Promise<CmsAdmin | null> {
  const token = (await cookies()).get("rgb-cms-access")?.value;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!token || !url || !key) return null;

  try {
    const userResponse = await fetch(`${url}/auth/v1/user`, {
      headers: { apikey: key, Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    if (!userResponse.ok) return null;
    const user = await userResponse.json();

    const roleResponse = await fetch(
      `${url}/rest/v1/cms_admins?select=email,role&user_id=eq.${encodeURIComponent(user.id)}&limit=1`,
      { headers: { apikey: key, Authorization: `Bearer ${token}` }, cache: "no-store" },
    );
    if (!roleResponse.ok) return null;
    const roles = await roleResponse.json();
    if (!roles.length || !["admin", "editor"].includes(roles[0].role)) return null;

    return { id: user.id, email: user.email || roles[0].email || null, role: roles[0].role };
  } catch {
    return null;
  }
}
