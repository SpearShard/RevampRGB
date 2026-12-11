import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { isAdminSessionValid, ADMIN_SESSION_COOKIE } from "@/app/lib/admin-session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RefreshedSession = { access_token: string; refresh_token: string; expires_in?: number };

async function session() {
  const jar = await cookies();
  if (!isAdminSessionValid(jar.get(ADMIN_SESSION_COOKIE)?.value)) {
    return { error: NextResponse.json({ error: "Your admin session has expired." }, { status: 401 }) };
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  let accessToken = jar.get("rgb-cms-access")?.value;
  const refreshToken = jar.get("rgb-cms-refresh")?.value;
  if (!url || !key || !accessToken) {
    return { error: NextResponse.json({ error: "Supabase session is missing. Please sign in again." }, { status: 401 }) };
  }

  let check = await fetch(url + "/auth/v1/user", {
    headers: { apikey: key, Authorization: "Bearer " + accessToken }, cache: "no-store",
  });
  let refreshed: RefreshedSession | null = null;
  if (!check.ok && refreshToken) {
    const response = await fetch(url + "/auth/v1/token?grant_type=refresh_token", {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: key },
      body: JSON.stringify({ refresh_token: refreshToken }), cache: "no-store",
    });
    if (response.ok) {
      refreshed = await response.json();
      accessToken = refreshed?.access_token || accessToken;
      check = await fetch(url + "/auth/v1/user", {
        headers: { apikey: key, Authorization: "Bearer " + accessToken }, cache: "no-store",
      });
    }
  }
  if (!check.ok) {
    return { error: NextResponse.json({ error: "Your Supabase session is no longer valid. Please sign in again." }, { status: 401 }) };
  }
  return { url, key, accessToken, refreshed };
}

function withRefreshedCookies(response: NextResponse, refreshed: RefreshedSession | null) {
  if (!refreshed?.access_token || !refreshed.refresh_token) return response;
  const secure = process.env.NODE_ENV === "production";
  response.cookies.set("rgb-cms-access", refreshed.access_token, {
    httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: Math.max(60, Number(refreshed.expires_in) || 3600),
  });
  response.cookies.set("rgb-cms-refresh", refreshed.refresh_token, {
    httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 30,
  });
  return response;
}

export async function GET() {
  const auth = await session();
  if ("error" in auth) return auth.error;
  try {
    const response = await fetch(auth.url + "/rest/v1/categories?select=slug,title,sort_order&order=sort_order.asc,title.asc", {
      headers: { apikey: auth.key, Authorization: "Bearer " + auth.accessToken }, cache: "no-store",
    });
    const data = await response.json().catch(() => []);
    if (!response.ok) {
      const result = NextResponse.json({ error: data.message || "Could not load categories." }, { status: response.status });
      return withRefreshedCookies(result, auth.refreshed);
    }
    return withRefreshedCookies(NextResponse.json({ categories: data }), auth.refreshed);
  } catch {
    return NextResponse.json({ error: "Could not connect to the category database." }, { status: 502 });
  }
}

export async function POST(request: NextRequest) {
  const auth = await session();
  if ("error" in auth) return auth.error;
  try {
    const body = await request.json().catch(() => null);
    const title = typeof body?.title === "string" ? body.title.trim() : "";
    const slug = typeof body?.slug === "string" ? body.slug.trim().toLowerCase() : "";
    const sort_order = Number.isInteger(body?.sort_order) ? body.sort_order : 0;
    if (!title || !slug || !/^[a-z0-9]+(?:_[a-z0-9]+)*$/.test(slug)) {
      return NextResponse.json({ error: "Enter a category title and a slug using lowercase letters, numbers and underscores." }, { status: 400 });
    }
    const response = await fetch(auth.url + "/rest/v1/categories?select=slug,title,sort_order", {
      method: "POST",
      headers: { apikey: auth.key, Authorization: "Bearer " + auth.accessToken, "Content-Type": "application/json", Prefer: "return=representation" },
      body: JSON.stringify({ title, slug, sort_order }), cache: "no-store",
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const result = NextResponse.json({ error: data.message || data.details || "Could not create category." }, { status: response.status });
      return withRefreshedCookies(result, auth.refreshed);
    }
    return withRefreshedCookies(NextResponse.json({ category: data[0] }, { status: 201 }), auth.refreshed);
  } catch {
    return NextResponse.json({ error: "Could not create category." }, { status: 502 });
  }
}
