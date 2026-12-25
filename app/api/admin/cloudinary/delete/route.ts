import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getAdminSessionRole, ADMIN_SESSION_COOKIE } from "@/app/lib/admin-session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function signature(params: Record<string, string>, secret: string) {
  const canonical = Object.keys(params).sort().map((key) => key + "=" + params[key]).join("&");
  return createHash("sha1").update(canonical + secret).digest("hex");
}

function cloudinaryPublicId(url: string, cloudName: string): { publicId: string; resourceType: "image" | "video" } | null {
  try {
    const parsed = new URL(url);
    if (parsed.hostname !== "res.cloudinary.com") return null;
    const segments = parsed.pathname.split("/").filter(Boolean);
    if (segments[0] !== cloudName || !["image", "video"].includes(segments[1]) || segments[2] !== "upload") return null;

    // Skip optional transformation components and the version segment.
    const versionIndex = segments.findIndex((segment, index) => index >= 3 && /^v\d+$/.test(segment));
    if (versionIndex < 0 || versionIndex + 1 >= segments.length) return null;
    const publicIdWithExtension = segments.slice(versionIndex + 1).join("/");
    const publicId = publicIdWithExtension.replace(/\.[a-zA-Z0-9]+$/, "");
    // Only allow assets created inside this CMS-managed folder.
    if (!publicId.startsWith("revamprgb/") || publicId.includes("..")) return null;
    return { publicId, resourceType: segments[1] as "image" | "video" };
  } catch {
    return null;
  }
}

export async function POST(request: NextRequest) {
  const jar = await cookies();
  if (getAdminSessionRole(jar.get(ADMIN_SESSION_COOKIE)?.value) !== "admin") {
    return NextResponse.json({ error: "Administrator sign-in required." }, { status: 401 });
  }

  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const secret = process.env.CLOUDINARY_API_SECRET;
  if (!cloudName || !apiKey || !secret) {
    return NextResponse.json({ error: "Cloudinary is not configured for this deployment." }, { status: 503 });
  }

  try {
    const { url } = await request.json();
    if (typeof url !== "string") {
      return NextResponse.json({ error: "A Cloudinary image URL is required." }, { status: 400 });
    }
    const asset = cloudinaryPublicId(url, cloudName);
    if (!asset) {
      return NextResponse.json({ error: "This URL is not a CMS-managed Cloudinary asset." }, { status: 400 });
    }

    const { publicId, resourceType } = asset;
    const timestamp = Math.floor(Date.now() / 1000).toString();
    const params = { public_id: publicId, timestamp };
    const form = new FormData();
    form.set("public_id", publicId);
    form.set("timestamp", timestamp);
    form.set("api_key", apiKey);
    form.set("signature", signature(params, secret));

    const response = await fetch(
      "https://api.cloudinary.com/v1_1/" + encodeURIComponent(cloudName) + "/" + resourceType + "/destroy",
      { method: "POST", body: form, cache: "no-store" }
    );
    const result = await response.json().catch(() => ({}));
    if (!response.ok || (result.result !== "ok" && result.result !== "not found")) {
      return NextResponse.json(
        { error: typeof result.error?.message === "string" ? result.error.message : "Cloudinary deletion failed." },
        { status: 502 }
      );
    }
    return NextResponse.json({ ok: true, result: result.result, publicId });
  } catch {
    return NextResponse.json({ error: "Invalid media-deletion request." }, { status: 400 });
  }
}
