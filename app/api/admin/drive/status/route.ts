import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getCmsAdmin } from "@/app/lib/cms-session";

export const runtime = "nodejs";

export async function GET() {
  if (!await getCmsAdmin()) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const jar = await cookies();
  return NextResponse.json({
    connected: !!jar.get("rgb-drive-refresh")?.value,
    folderConfigured: !!process.env.GOOGLE_DRIVE_FOLDER_ID,
  });
}
