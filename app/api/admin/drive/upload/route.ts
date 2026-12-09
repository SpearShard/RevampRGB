import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { isAdminSessionValid, ADMIN_SESSION_COOKIE } from "@/app/lib/admin-session";
import { uploadToGoogleDrive } from "@/app/lib/google-drive";

export const runtime = "nodejs";

const MAX_FILE_SIZE = 25 * 1024 * 1024;

export async function POST(request: NextRequest) {
  const jar = await cookies();
  if (!isAdminSessionValid(jar.get(ADMIN_SESSION_COOKIE)?.value)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Choose a file to upload." }, { status: 400 });
    }
    if (file.size === 0) return NextResponse.json({ error: "The selected file is empty." }, { status: 400 });
    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json({ error: "Files must be 25 MB or smaller." }, { status: 413 });
    }
    const uploaded = await uploadToGoogleDrive(file);
    return NextResponse.json({ ok: true, file: uploaded });
  } catch (error) {
    return NextResponse.json({
      error: error instanceof Error ? error.message : "Upload failed.",
    }, { status: 502 });
  }
}
