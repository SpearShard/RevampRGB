import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getAdminSessionRole, ADMIN_SESSION_COOKIE } from "@/app/lib/admin-session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

function signature(params: Record<string, string>, secret: string) {
  return createHash("sha1").update(Object.keys(params).sort().map((key) => key + "=" + params[key]).join("&") + secret).digest("hex");
}
function safeSegment(value: string) {
  return value.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "project";
}

export async function POST(request: NextRequest) {
  const jar = await cookies();
  if (getAdminSessionRole(jar.get(ADMIN_SESSION_COOKIE)?.value) !== "admin") {
    return NextResponse.json({ error: "Administrator sign-in required." }, { status: 401 });
  }
  const cloud = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const secret = process.env.CLOUDINARY_API_SECRET;
  if (!cloud || !apiKey || !secret) return NextResponse.json({ error: "Cloudinary is not configured for this deployment." }, { status: 503 });

  try {
    const data = await request.formData();
    const files = data.getAll("files").filter((item): item is File => item instanceof File);
    const project = String(data.get("project") || "untitled-project");
    if (!files.length) return NextResponse.json({ error: "Choose at least one image." }, { status: 400 });
    if (files.length > 20) return NextResponse.json({ error: "Upload up to 20 images at a time." }, { status: 400 });
    const folder = "revamprgb/" + safeSegment(project);
    const uploaded: Array<{ url: string; name: string }> = [];
    for (const file of files) {
      if (!file.type.startsWith("image/")) return NextResponse.json({ error: file.name + " is not an image." }, { status: 400 });
      if (file.size > 20 * 1024 * 1024) return NextResponse.json({ error: file.name + " exceeds the 20 MB limit." }, { status: 413 });
      const timestamp = Math.floor(Date.now() / 1000).toString();
      const publicId = createHash("sha256").update(project + "|" + file.name + "|" + file.size + "|" + timestamp).digest("hex").slice(0, 24);
      const params = { folder, overwrite: "false", public_id: publicId, timestamp };
      const body = new FormData();
      body.set("file", file);
      body.set("api_key", apiKey);
      body.set("timestamp", timestamp);
      body.set("folder", folder);
      body.set("public_id", publicId);
      body.set("overwrite", "false");
      body.set("signature", signature(params, secret));
      const response = await fetch("https://api.cloudinary.com/v1_1/" + encodeURIComponent(cloud) + "/image/upload", { method: "POST", body, cache: "no-store" });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || typeof result.secure_url !== "string") throw new Error(typeof result.error?.message === "string" ? result.error.message : "Cloudinary upload failed for " + file.name);
      uploaded.push({ url: result.secure_url, name: file.name });
    }
    return NextResponse.json({ ok: true, uploaded });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Image upload failed." }, { status: 502 });
  }
}
