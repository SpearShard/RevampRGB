import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { isAdminSessionValid, ADMIN_SESSION_COOKIE } from "@/app/lib/admin-session";
import { getGoogleDriveAccessToken } from "@/app/lib/google-drive";

export const runtime = "nodejs";

export async function GET() {
  const jar = await cookies();
  if (!isAdminSessionValid(jar.get(ADMIN_SESSION_COOKIE)?.value)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const accessToken = await getGoogleDriveAccessToken();
    const response = await fetch("https://www.googleapis.com/drive/v3/about?fields=user(displayName,emailAddress)", {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error?.message || "Google Drive verification failed.");
    return NextResponse.json({
      connected: true,
      folderConfigured: !!process.env.GOOGLE_DRIVE_FOLDER_ID,
      account: data.user?.emailAddress || data.user?.displayName || "Google account",
    });
  } catch (error) {
    return NextResponse.json({
      connected: false,
      folderConfigured: !!process.env.GOOGLE_DRIVE_FOLDER_ID,
      error: error instanceof Error ? error.message : "Could not verify Google Drive.",
    }, { status: 200 });
  }
}
