import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { isAdminSessionValid, ADMIN_SESSION_COOKIE } from "@/app/lib/admin-session";

export const runtime = "nodejs";

export async function GET() {
  const jar = await cookies();
  if (!isAdminSessionValid(jar.get(ADMIN_SESSION_COOKIE)?.value)) {
    return NextResponse.json({ error: "Your admin session has expired. Please sign in again." }, { status: 401 });
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  let accessToken = jar.get("rgb-cms-access")?.value;
  const refreshToken = jar.get("rgb-cms-refresh")?.value;
  if (!url || !key || !accessToken) {
    return NextResponse.json({ error: "Supabase session is missing. Please sign in again." }, { status: 401 });
  }

  let authCheck = await fetch(`${url}/auth/v1/user`, {
    headers: { apikey: key, Authorization: `Bearer ${accessToken}` }, cache: "no-store",
  });
  let refreshed: { access_token?: string; refresh_token?: string; expires_in?: number } | null = null;

  if (!authCheck.ok && refreshToken) {
    const refreshResponse = await fetch(`${url}/auth/v1/token?grant_type=refresh_token`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: key },
      body: JSON.stringify({ refresh_token: refreshToken }),
      cache: "no-store",
    });
    if (refreshResponse.ok) {
      refreshed = await refreshResponse.json();
      if (refreshed?.access_token) {
        accessToken = refreshed.access_token;
        authCheck = await fetch(`${url}/auth/v1/user`, {
          headers: { apikey: key, Authorization: `Bearer ${accessToken}` }, cache: "no-store",
        });
      }
    }
  }

  if (!authCheck.ok) {
    const response = NextResponse.json({ error: "Your Supabase session is no longer valid. Please sign in again." }, { status: 401 });
    response.cookies.set("rgb-cms-access", "", { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 0 });
    response.cookies.set("rgb-cms-refresh", "", { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 0 });
    return response;
  }

  try {
    const projectsResponse = await fetch(
      `${url}/rest/v1/projects?select=id,title,category,category_title,published,year,client&order=category.asc,sort_order.asc,title.asc`,
      { headers: { apikey: key, Authorization: `Bearer ${accessToken}` }, cache: "no-store" },
    );
    const data = await projectsResponse.json().catch(() => []);
    if (!projectsResponse.ok) {
      return NextResponse.json({ error: data.message || data.hint || "Could not load projects. Check the projects table permissions in Supabase." }, { status: projectsResponse.status });
    }
    const response = NextResponse.json({ projects: data });
    if (refreshed?.access_token && refreshed.refresh_token) {
      const secure = process.env.NODE_ENV === "production";
      response.cookies.set("rgb-cms-access", refreshed.access_token, { httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: Math.max(60, Number(refreshed.expires_in) || 3600) });
      response.cookies.set("rgb-cms-refresh", refreshed.refresh_token, { httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 30 });
    }
    return response;
  } catch {
    return NextResponse.json({ error: "Could not connect to the project database." }, { status: 502 });
  }
}
