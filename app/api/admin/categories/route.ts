import { NextRequest, NextResponse } from "next/server";
import { requireCmsAccess, withRefreshedCookies } from "@/app/lib/cms-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireCmsAccess();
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
  const auth = await requireCmsAccess();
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
