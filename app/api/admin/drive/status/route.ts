import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { isAdminSessionValid, ADMIN_SESSION_COOKIE } from "@/app/lib/admin-session";

export const runtime = "nodejs";

export async function GET() {
  const jar = await cookies();
  if (!isAdminSessionValid(jar.get(ADMIN_SESSION_COOKIE)?.value)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json({ connected: !!jar.get("rgb-drive-refresh")?.value, folderConfigured: !!process.env.GOOGLE_DRIVE_FOLDER_ID });
}
