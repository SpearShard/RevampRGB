import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { isAdminSessionValid, ADMIN_SESSION_COOKIE } from "@/app/lib/admin-session";
import { getDriveAccessToken } from "@/app/lib/google-drive";

export const runtime = "nodejs";

export async function GET() {
  const jar = await cookies();
  if (!isAdminSessionValid(jar.get(ADMIN_SESSION_COOKIE)?.value)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const encryptedRefreshToken = jar.get("rgb-drive-refresh")?.value;
  const folderId = process.env.GOOGLE_DRIVE_FOLDER_ID;
  if (!encryptedRefreshToken) {
    return NextResponse.json({ error: "Connect Google Drive first." }, { status: 401 });
  }
  if (!folderId) {
    return NextResponse.json({ error: "GOOGLE_DRIVE_FOLDER_ID is not configured." }, { status: 503 });
  }

  try {
    const accessToken = await getDriveAccessToken(encryptedRefreshToken);
    const response = await fetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(folderId)}?fields=id,name,mimeType,trashed,capabilities(canAddChildren)&supportsAllDrives=true`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
        cache: "no-store",
      },
    );
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      return NextResponse.json(
        { error: data.error?.message || "Google Drive could not access the configured folder.", connected: true, folderConfigured: true },
        { status: response.status === 404 ? 404 : 502 },
      );
    }
    if (data.mimeType !== "application/vnd.google-apps.folder" || data.trashed) {
      return NextResponse.json({ error: "The configured Drive destination is not an active folder." }, { status: 422 });
    }
    if (data.capabilities?.canAddChildren === false) {
      return NextResponse.json({ error: "Google Drive can see the folder but cannot upload into it. Check its sharing permissions." }, { status: 403 });
    }

    return NextResponse.json({
      ok: true,
      connected: true,
      folder: { id: data.id, name: data.name, canUpload: data.capabilities?.canAddChildren !== false },
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not verify Google Drive access." },
      { status: 502 },
    );
  }
}
