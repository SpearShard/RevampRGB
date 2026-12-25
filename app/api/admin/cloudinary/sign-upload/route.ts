import { createHash, randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getAdminSessionRole, ADMIN_SESSION_COOKIE } from "@/app/lib/admin-session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function signature(params: Record<string, string>, secret: string) {
  const canonical = Object.keys(params)
    .sort()
    .map((key) => key + "=" + params[key])
    .join("&");
  return createHash("sha1").update(canonical + secret).digest("hex");
}

function safeSegment(value: string) {
  return value.normalize("NFKD").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "project";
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
    const body = await request.json();
    const project = String(body.project || "studio-project");
    const filename = String(body.filename || "image");\n    const resourceType = body.resourceType === "video" ? "video" : "image";
    const folder = "revamprgb/" + safeSegment(project);
    const name = safeSegment(filename.replace(/\.[^.]+$/, ""));
    const publicId = name + "-" + createHash("sha256").update(randomUUID()).digest("hex").slice(0, 16);
    const timestamp = Math.floor(Date.now() / 1000).toString();
    const params = { folder, overwrite: "false", public_id: publicId, timestamp };

    return NextResponse.json({
      cloudName,
      apiKey,
      folder,
      publicId,
      timestamp,
      signature: signature(params, secret),
    });
  } catch {
    return NextResponse.json({ error: "Invalid upload-signature request." }, { status: 400 });
  }
}
