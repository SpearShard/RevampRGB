import { NextRequest, NextResponse } from "next/server";
import { requireCmsAccess, withRefreshedCookies } from "@/app/lib/cms-auth";
import { cleanupUnreferencedCloudinaryImages } from "@/app/lib/cloudinary-media-cleanup";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function projectPayload(body: Record<string, unknown>, partial = false) {
  const fields = ["category_slug", "title", "subtitle", "dir", "cover", "images", "description", "video", "sort_order", "published"] as const;
  const payload: Record<string, unknown> = {};
  for (const field of fields) {
    if (partial && !(field in body)) continue;
    if (field in body) payload[field] = body[field];
  }
  if (!partial) {
    if (typeof payload.category_slug !== "string" || !payload.category_slug.trim()) throw new Error("Choose a category.");
    if (typeof payload.title !== "string" || !payload.title.trim()) throw new Error("Project title is required.");
    if (typeof payload.dir !== "string" || !payload.dir.trim()) throw new Error("Project directory key is required.");
    if (typeof payload.cover !== "string" || !payload.cover.trim()) throw new Error("Add a cover image URL.");
  }
  if ("images" in payload && (!Array.isArray(payload.images) || !payload.images.every((item) => typeof item === "string"))) {
    throw new Error("Images must be a list of URLs.");
  }
  if ("description" in payload && (!Array.isArray(payload.description) || !payload.description.every((item) => typeof item === "string"))) {
    throw new Error("Descriptions must be a list of text paragraphs.");
  }
  return payload;
}

async function supabaseRequest(url: string, key: string, accessToken: string, path: string, init: RequestInit = {}) {
  return fetch(url + "/rest/v1/" + path, {
    ...init,
    headers: {
      apikey: key,
      Authorization: "Bearer " + accessToken,
      "Content-Type": "application/json",
      ...(init.headers || {}),
    },
    cache: "no-store",
  });
}

export async function GET() {
  const auth = await requireCmsAccess();
  if ("error" in auth) return auth.error;
  try {
    const result = await supabaseRequest(
      auth.url, auth.key, auth.accessToken,
      "projects?select=id,category_slug,title,subtitle,dir,cover,images,description,video,sort_order,published,categories(title)&order=category_slug.asc,sort_order.asc,title.asc",
    );
    const data = await result.json().catch(() => []);
    if (!result.ok) {
      const response = NextResponse.json({ error: data.message || data.hint || "Could not load projects." }, { status: result.status });
      return withRefreshedCookies(response, auth.refreshed);
    }
    return withRefreshedCookies(NextResponse.json({ projects: data }), auth.refreshed);
  } catch {
    return NextResponse.json({ error: "Could not connect to the project database." }, { status: 502 });
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireCmsAccess();
  if ("error" in auth) return auth.error;
  try {
    const body = await request.json() as Record<string, unknown>;
    const payload = projectPayload(body);
    const result = await supabaseRequest(auth.url, auth.key, auth.accessToken,
      "projects?select=id,category_slug,title,subtitle,dir,cover,images,description,video,sort_order,published",
      { method: "POST", headers: { Prefer: "return=representation" }, body: JSON.stringify(payload) });
    const data = await result.json().catch(() => ({}));
    if (!result.ok) {
      const response = NextResponse.json({ error: data.message || data.details || "Could not create project." }, { status: result.status });
      return withRefreshedCookies(response, auth.refreshed);
    }
    return withRefreshedCookies(NextResponse.json({ project: data[0] }, { status: 201 }), auth.refreshed);
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Invalid project data." }, { status: 400 });
  }
}

export async function PATCH(request: NextRequest) {
  const auth = await requireCmsAccess();
  if ("error" in auth) return auth.error;
  try {
    const body = await request.json() as Record<string, unknown>;
    if (Array.isArray(body.updates)) {
      const updates = body.updates as Array<Record<string, unknown>>;
      if (!updates.length || updates.length > 100) return NextResponse.json({ error: "Provide between 1 and 100 project updates." }, { status: 400 });
      const updated: unknown[] = []; const failed: Array<{ id: string; title: string; error: string }> = [];
      for (const item of updates) {
        const id = typeof item.id === "string" ? item.id : "";
        const title = typeof item.title === "string" ? item.title : id;
        if (!id) { failed.push({ id, title, error: "Project id is required." }); continue; }
        try {
          const payload = projectPayload(item, true);
          const result = await supabaseRequest(auth.url, auth.key, auth.accessToken,
            "projects?id=eq." + encodeURIComponent(id) + "&select=id,category_slug,title,subtitle,dir,cover,images,description,video,sort_order,published",
            { method: "PATCH", headers: { Prefer: "return=representation" }, body: JSON.stringify(payload) });
          const data = await result.json().catch(() => []);
          if (!result.ok || !data.length) failed.push({ id, title, error: data.message || data.details || "Project not found or access denied." });
          else updated.push(data[0]);
        } catch (error) { failed.push({ id, title, error: error instanceof Error ? error.message : "Invalid project data." }); }
      }
      const response = NextResponse.json({ updated, failed, ok: failed.length === 0 }, { status: failed.length ? 207 : 200 });
      return withRefreshedCookies(response, auth.refreshed);
    }
    const id = typeof body.id === "string" ? body.id : "";
    if (!id) return NextResponse.json({ error: "Project id is required." }, { status: 400 });
    const payload = projectPayload(body, true);
    const beforeResponse = await supabaseRequest(auth.url, auth.key, auth.accessToken,
      "projects?id=eq." + encodeURIComponent(id) + "&select=id,cover,images");
    const beforeRows = await beforeResponse.json().catch(() => []);
    if (!beforeResponse.ok || !beforeRows.length) return NextResponse.json({ error: "Project not found or access denied." }, { status: beforeResponse.ok ? 404 : beforeResponse.status });
    const previous = beforeRows[0] as { cover?: string; images?: string[] };
    const result = await supabaseRequest(auth.url, auth.key, auth.accessToken,
      "projects?id=eq." + encodeURIComponent(id) + "&select=id,category_slug,title,subtitle,dir,cover,images,description,video,sort_order,published",
      { method: "PATCH", headers: { Prefer: "return=representation" }, body: JSON.stringify(payload) });
    const data = await result.json().catch(() => []);
    if (!result.ok) {
      const response = NextResponse.json({ error: data.message || data.details || "Could not update project." }, { status: result.status });
      return withRefreshedCookies(response, auth.refreshed);
    }
    if (!data.length) return NextResponse.json({ error: "Project not found or access denied." }, { status: 404 });
    const saved = data[0] as { cover?: string; images?: string[] };
    const nextUrls = new Set([saved.cover, ...(Array.isArray(saved.images) ? saved.images : [])].filter((url): url is string => typeof url === "string"));
    const removedUrls = [previous.cover, ...(Array.isArray(previous.images) ? previous.images : [])].filter((url): url is string => typeof url === "string" && !nextUrls.has(url));
    let mediaCleanup = { deleted: 0, skipped: 0, errors: [] as string[] };
    if (removedUrls.length) {
      mediaCleanup = await cleanupUnreferencedCloudinaryImages(removedUrls, async () => {
        const all = await supabaseRequest(auth.url, auth.key, auth.accessToken, "projects?select=id,cover,images");
        if (!all.ok) throw new Error("Could not verify remaining project references; media was kept for safety.");
        return await all.json();
      });
    }
    const response = NextResponse.json({ project: data[0], mediaCleanup, warning: mediaCleanup.errors.length ? "Project saved, but one or more Cloudinary assets could not be deleted. Retry cleanup before assuming storage was reclaimed." : undefined });
    return withRefreshedCookies(response, auth.refreshed);
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Invalid project data." }, { status: 400 });
  }
}

export async function DELETE(request: NextRequest) {
  const auth = await requireCmsAccess();
  if ("error" in auth) return auth.error;
  const id = request.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Project id is required." }, { status: 400 });
  const existingResponse = await supabaseRequest(auth.url, auth.key, auth.accessToken,
    "projects?id=eq." + encodeURIComponent(id) + "&select=id,cover,images");
  const existingRows = await existingResponse.json().catch(() => []);
  if (!existingResponse.ok || !existingRows.length) return NextResponse.json({ error: "Project not found or access denied." }, { status: existingResponse.ok ? 404 : existingResponse.status });
  const existing = existingRows[0] as { cover?: string; images?: string[] };
  const result = await supabaseRequest(auth.url, auth.key, auth.accessToken,
    "projects?id=eq." + encodeURIComponent(id),
    { method: "DELETE", headers: { Prefer: "return=minimal" } });
  if (!result.ok) {
    const data = await result.json().catch(() => ({}));
    const response = NextResponse.json({ error: data.message || data.details || "Could not delete project." }, { status: result.status });
    return withRefreshedCookies(response, auth.refreshed);
  }
  const mediaUrls = [existing.cover, ...(Array.isArray(existing.images) ? existing.images : [])].filter((url): url is string => typeof url === "string");
  let mediaCleanup = { deleted: 0, skipped: 0, errors: [] as string[] };
  if (mediaUrls.length) {
    mediaCleanup = await cleanupUnreferencedCloudinaryImages(mediaUrls, async () => {
      const all = await supabaseRequest(auth.url, auth.key, auth.accessToken, "projects?select=id,cover,images");
      if (!all.ok) throw new Error("Could not verify remaining project references; media was kept for safety.");
      return await all.json();
    });
  }
  const response = NextResponse.json({ ok: true, mediaCleanup, warning: mediaCleanup.errors.length ? "Project deleted, but one or more Cloudinary assets could not be deleted. Run orphan cleanup." : undefined });
  return withRefreshedCookies(response, auth.refreshed);
}
