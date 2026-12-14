import { createHash } from "node:crypto";

type ProjectMediaRow = { id: string; cover?: string | null; images?: string[] | null };

function cloudinaryPublicId(value: string): string | null {
  try {
    const url = new URL(value);
    if (url.hostname !== "res.cloudinary.com") return null;
    const marker = "/image/upload/";
    const index = url.pathname.indexOf(marker);
    if (index < 0) return null;
    const parts = url.pathname.slice(index + marker.length).split("/").filter(Boolean);
    const versionIndex = parts.findIndex((part) => /^v\\d+$/.test(part));
    if (versionIndex < 0 || versionIndex === parts.length - 1) return null;
    const assetPath = parts.slice(versionIndex + 1).join("/");
    return decodeURIComponent(assetPath.replace(/\\.[^.]+$/, ""));
  } catch {
    return null;
  }
}

function signature(params: Record<string, string>, secret: string) {
  const payload = Object.keys(params).sort().map((key) => key + "=" + params[key]).join("&");
  return createHash("sha1").update(payload + secret).digest("hex");
}

export async function deleteCloudinaryImage(url: string): Promise<boolean> {
  const publicId = cloudinaryPublicId(url);
  if (!publicId) return false;
  const cloud = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const secret = process.env.CLOUDINARY_API_SECRET;
  if (!cloud || !apiKey || !secret) throw new Error("Cloudinary credentials are not configured.");
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const params = { public_id: publicId, timestamp };
  const body = new URLSearchParams({
    public_id: publicId,
    timestamp,
    api_key: apiKey,
    signature: signature(params, secret),
  });
  const response = await fetch("https://api.cloudinary.com/v1_1/" + encodeURIComponent(cloud) + "/image/destroy", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
    cache: "no-store",
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || (result.result !== "ok" && result.result !== "not found")) {
    throw new Error(typeof result.error?.message === "string" ? result.error.message : "Cloudinary could not delete " + publicId);
  }
  return result.result === "ok";
}

export async function cleanupUnreferencedCloudinaryImages(
  urls: string[],
  loadProjects: () => Promise<ProjectMediaRow[]>,
) {
  const candidates = [...new Set(urls.filter((url) => typeof url === "string" && cloudinaryPublicId(url)))];
  if (!candidates.length) return { deleted: 0, skipped: 0, errors: [] as string[] };
  let projects: ProjectMediaRow[];
  try {
    projects = await loadProjects();
  } catch (error) {
    return { deleted: 0, skipped: candidates.length, errors: [error instanceof Error ? error.message : "Could not verify remaining image references; media was kept for safety."] };
  }
  const referenced = new Set<string>();
  for (const project of projects) {
    for (const url of [project.cover, ...(Array.isArray(project.images) ? project.images : [])]) {
      if (typeof url === "string") {
        const id = cloudinaryPublicId(url);
        if (id) referenced.add(id);
      }
    }
  }
  let deleted = 0;
  let skipped = 0;
  const errors: string[] = [];
  for (const url of candidates) {
    const id = cloudinaryPublicId(url);
    if (!id || referenced.has(id)) { skipped++; continue; }
    try {
      if (await deleteCloudinaryImage(url)) deleted++;
      else skipped++;
    } catch (error) {
      errors.push(error instanceof Error ? error.message : "Cloudinary deletion failed.");
    }
  }
  return { deleted, skipped, errors };
}
