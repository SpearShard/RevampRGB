import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { isAdminSessionValid, ADMIN_SESSION_COOKIE } from "@/app/lib/admin-session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function session() {
  const jar = await cookies();
  if (!isAdminSessionValid(jar.get(ADMIN_SESSION_COOKIE)?.value)) {
    return { error: NextResponse.json({ error: "Your admin session has expired." }, { status: 401 }) };
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const accessToken = jar.get("rgb-cms-access")?.value;
  if (!url || !key || !accessToken) return { error: NextResponse.json({ error: "Supabase session is missing." }, { status: 401 }) };
  const check = await fetch(url + "/auth/v1/user", {
    headers: { apikey: key, Authorization: "Bearer " + accessToken }, cache: "no-store",
  });
  if (!check.ok) return { error: NextResponse.json({ error: "Your Supabase session is no longer valid." }, { status: 401 }) };
  return { url, key, accessToken };
}

export async function GET() {
  const auth = await session();
  if ("error" in auth) return auth.error;
  const response = await fetch(auth.url + "/rest/v1/categories?select=slug,title,sort_order&order=sort_order.asc,title.asc", {
    headers: { apikey: auth.key, Authorization: "Bearer " + auth.accessToken }, cache: "no-store",
  });
  const data = await response.json().catch(() => []);
  if (!response.ok) return NextResponse.json({ error: data.message || "Could not load categories." }, { status: response.status });
  return NextResponse.json({ categories: data });
}

export async function POST(request: NextRequest) {
  const auth = await session();
  if ("error" in auth) return auth.error;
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
  if (!response.ok) return NextResponse.json({ error: data.message || data.details || "Could not create category." }, { status: response.status });
  return NextResponse.json({ category: data[0] }, { status: 201 });
}
