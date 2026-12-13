import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getAdminSessionRole, ADMIN_SESSION_COOKIE } from "@/app/lib/admin-session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

type Project = { id: string; dir: string; title: string; cover: string; images: string[] };

async function authorize() {
  const jar = await cookies();
  if (getAdminSessionRole(jar.get(ADMIN_SESSION_COOKIE)?.value) !== "admin") {
    return { error: NextResponse.json({ error: "Admin session expired. Sign in again." }, { status: 401 }) };
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const access = jar.get("rgb-cms-access")?.value;
  const refresh = jar.get("rgb-cms-refresh")?.value;
  if (!url || !key || !access) return { error: NextResponse.json({ error: "Supabase session missing. Sign in again." }, { status: 401 }) };
  let token = access;
  let check = await fetch(url + "/auth/v1/user", { headers: { apikey: key, Authorization: "Bearer " + token }, cache: "no-store" });
  if (!check.ok && refresh) {
    const renewed = await fetch(url + "/auth/v1/token?grant_type=refresh_token", {
      method: "POST", headers: { apikey: key, "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token: refresh }), cache: "no-store",
    });
    if (renewed.ok) {
      const session = await renewed.json();
      token = session.access_token;
      check = await fetch(url + "/auth/v1/user", { headers: { apikey: key, Authorization: "Bearer " + token }, cache: "no-store" });
    }
  }
  if (!check.ok) return { error: NextResponse.json({ error: "Supabase session invalid. Sign in again." }, { status: 401 }) };
  return { url, key, token };
}

function cloudinarySignature(params: Record<string, string>, secret: string) {
  const body = Object.keys(params).sort().map((key) => key + "=" + params[key]).join("&") + secret;
  return createHash("sha1").update(body).digest("hex");
}

function safeSegment(value: string) {
  return value.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "project";
}

async function uploadToCloudinary(source: string, projectDir: string) {
  const cloud = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const secret = process.env.CLOUDINARY_API_SECRET;
  if (!cloud || !apiKey || !secret) throw new Error("Cloudinary environment variables are not configured for this deployment.");

  const parsed = new URL(source);
  if (parsed.protocol !== "https:" || parsed.hostname !== "ik.imagekit.io") throw new Error("Skipped unsupported image source host.");
  const digest = createHash("sha256").update(source).digest("hex").slice(0, 24);
  const folder = "revamprgb/" + safeSegment(projectDir);
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const params = { folder, overwrite: "false", public_id: digest, timestamp };
  const form = new FormData();
  form.set("file", source);
  form.set("api_key", apiKey);
  form.set("timestamp", timestamp);
  form.set("folder", folder);
  form.set("public_id", digest);
  form.set("overwrite", "false");
  form.set("signature", cloudinarySignature(params, secret));

  const response = await fetch("https://api.cloudinary.com/v1_1/" + encodeURIComponent(cloud) + "/image/upload", {
    method: "POST", body: form, cache: "no-store",
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || typeof payload.secure_url !== "string") {
    const message = typeof payload.error?.message === "string" ? payload.error.message : "Cloudinary upload failed.";
    throw new Error(message);
  }
  return payload.secure_url as string;
}

export async function POST() {
  const auth = await authorize();
  if ("error" in auth) return auth.error;

  try {
    const cloudVars = ["CLOUDINARY_CLOUD_NAME", "CLOUDINARY_API_KEY", "CLOUDINARY_API_SECRET"];
    if (cloudVars.some((name) => !process.env[name])) {
      return NextResponse.json({ error: "Cloudinary configuration is missing on this deployment. Redeploy the feature branch after setting Preview variables." }, { status: 503 });
    }

    const query = await fetch(auth.url + "/rest/v1/projects?select=id,dir,title,cover,images&order=sort_order.asc", {
      headers: { apikey: auth.key, Authorization: "Bearer " + auth.token }, cache: "no-store",
    });
    const projects = await query.json().catch(() => []);
    if (!query.ok || !Array.isArray(projects)) {
      return NextResponse.json({ error: "Could not read project records.", details: projects }, { status: query.status || 502 });
    }

    const sourceMap = new Map<string, string>();
    const failures: Array<{ project: string; source: string; error: string }> = [];
    for (const project of projects as Project[]) {
      for (const source of [project.cover, ...(Array.isArray(project.images) ? project.images : [])]) {
        if (typeof source === "string" && source.startsWith("https://ik.imagekit.io/") && !sourceMap.has(project.id + "|" + source)) {
          sourceMap.set(project.id + "|" + source, "");
        }
      }
    }

    const entries = Array.from(sourceMap.keys());
    let cursor = 0;
    const workers = Array.from({ length: 4 }, async () => {
      while (cursor < entries.length) {
        const key = entries[cursor++];
        const [projectId, source] = key.split("|");
        const project = (projects as Project[]).find((item) => item.id === projectId)!;
        try {
          sourceMap.set(key, await uploadToCloudinary(source, project.dir || project.title));
        } catch (error) {
          failures.push({ project: project.title, source, error: error instanceof Error ? error.message : "Upload failed" });
        }
      }
    });
    await Promise.all(workers);

    if (failures.length) {
      return NextResponse.json({
        ok: false, phase: "upload", message: "No Supabase image references were changed because at least one upload failed.",
        projects: projects.length, attempted: entries.length, uploaded: entries.length - failures.length, failures,
      }, { status: 502 });
    }

    const replacements = new Map<string, string>();
    for (const key of entries) replacements.set(key, sourceMap.get(key)!);
    const updated: string[] = [];
    const updateFailures: Array<{ project: string; error: string }> = [];

    for (const project of projects as Project[]) {
      const replace = (source: string) => replacements.get(project.id + "|" + source) || source;
      const cover = replace(project.cover);
      const images = (Array.isArray(project.images) ? project.images : []).map(replace);
      if (cover === project.cover && images.every((image, index) => image === project.images[index])) continue;
      const response = await fetch(auth.url + "/rest/v1/projects?id=eq." + encodeURIComponent(project.id), {
        method: "PATCH",
        headers: { apikey: auth.key, Authorization: "Bearer " + auth.token, "Content-Type": "application/json", Prefer: "return=minimal" },
        body: JSON.stringify({ cover, images }), cache: "no-store",
      });
      if (response.ok) updated.push(project.title);
      else updateFailures.push({ project: project.title, error: (await response.text()).slice(0, 500) });
    }

    return NextResponse.json({
      ok: updateFailures.length === 0, phase: updateFailures.length ? "partial_database_update" : "complete",
      projects: projects.length, assetsUploaded: entries.length, projectsUpdated: updated.length,
      updated, updateFailures,
      rollbackNote: "Original ImageKit assets were not modified or deleted. Restore prior cover/images URLs from the migration response or ImageKit source paths if rollback is required.",
    }, { status: updateFailures.length ? 207 : 200 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Cloudinary migration failed." }, { status: 500 });
  }
}
