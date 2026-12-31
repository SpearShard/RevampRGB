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

export async function PATCH(request: NextRequest) {
  const auth = await requireCmsAccess();
  if ("error" in auth) return auth.error;
  try {
    const body = await request.json().catch(() => null);
    const slug = typeof body?.slug === "string" ? body.slug.trim().toLowerCase() : "";
    const payload: Record<string, unknown> = {};
    if (typeof body?.title === "string") {
      const title = body.title.trim();
      if (!title) return NextResponse.json({ error: "Category title cannot be empty." }, { status: 400 });
      payload.title = title;
    }
    if ("sort_order" in (body || {})) {
      if (!Number.isInteger(body.sort_order) || body.sort_order < 0) return NextResponse.json({ error: "Sort order must be a non-negative integer." }, { status: 400 });
      payload.sort_order = body.sort_order;
    }
    if (!slug || !/^[a-z0-9]+(?:_[a-z0-9]+)*$/.test(slug) || !Object.keys(payload).length) {
      return NextResponse.json({ error: "Provide a valid category slug and a title or sort order to update." }, { status: 400 });
    }
    const response = await fetch(auth.url + "/rest/v1/categories?slug=eq." + encodeURIComponent(slug) + "&select=slug,title,sort_order", {
      method: "PATCH",
      headers: { apikey: auth.key, Authorization: "Bearer " + auth.accessToken, "Content-Type": "application/json", Prefer: "return=representation" },
      body: JSON.stringify(payload), cache: "no-store",
    });
    const data = await response.json().catch(() => []);
    if (!response.ok) {
      const result = NextResponse.json({ error: data.message || data.details || "Could not update category." }, { status: response.status });
      return withRefreshedCookies(result, auth.refreshed);
    }
    if (!data.length) return NextResponse.json({ error: "Category not found." }, { status: 404 });
    return withRefreshedCookies(NextResponse.json({ category: data[0] }), auth.refreshed);
  } catch {
    return NextResponse.json({ error: "Could not update category." }, { status: 502 });
  }
}

export async function DELETE(request: NextRequest) {
  const auth = await requireCmsAccess();
  if ("error" in auth) return auth.error;
  const slug = request.nextUrl.searchParams.get("slug")?.trim().toLowerCase();
  if (!slug || !/^[a-z0-9]+(?:_[a-z0-9]+)*$/.test(slug)) return NextResponse.json({ error: "A valid category slug is required." }, { status: 400 });
  try {
    const projectsResponse = await fetch(auth.url + "/rest/v1/projects?select=id&category_slug=eq." + encodeURIComponent(slug), {
      headers: { apikey: auth.key, Authorization: "Bearer " + auth.accessToken }, cache: "no-store",
    });
    const projects = await projectsResponse.json().catch(() => null);
    if (!projectsResponse.ok || !Array.isArray(projects)) return NextResponse.json({ error: "Could not verify category projects. Deletion was blocked." }, { status: 502 });
    if (projects.length) return NextResponse.json({ error: "Move or delete all projects in this category before deleting it." }, { status: 409 });
    const response = await fetch(auth.url + "/rest/v1/categories?slug=eq." + encodeURIComponent(slug), {
      method: "DELETE", headers: { apikey: auth.key, Authorization: "Bearer " + auth.accessToken, Prefer: "return=minimal" }, cache: "no-store",
    });
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      const result = NextResponse.json({ error: data.message || data.details || "Could not delete category." }, { status: response.status });
      return withRefreshedCookies(result, auth.refreshed);
    }
    return withRefreshedCookies(NextResponse.json({ ok: true }), auth.refreshed);
  } catch {
    return NextResponse.json({ error: "Could not delete category." }, { status: 502 });
  }
}
