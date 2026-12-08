import { createHmac, randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { isAdminSessionValid, ADMIN_SESSION_COOKIE } from "@/app/lib/admin-session";

export const runtime = "nodejs";

export async function GET(_request: NextRequest) {
  const session = (await cookies()).get(ADMIN_SESSION_COOKIE)?.value;
  if (!isAdminSessionValid(session)) return NextResponse.redirect(new URL("/admin", process.env.NEXT_PUBLIC_SITE_URL || "https://revamp-rgb.vercel.app"));

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const redirectUri = process.env.GOOGLE_REDIRECT_URI || "https://revamp-rgb.vercel.app/api/admin/drive/callback";
  const secret = process.env.ADMIN_SESSION_SECRET;
  if (!clientId || !secret) return NextResponse.json({ error: "Google Drive OAuth is not configured." }, { status: 503 });

  const state = randomBytes(24).toString("hex");
  const signature = createHmac("sha256", secret).update(state).digest("hex");
  const response = NextResponse.redirect("https://accounts.google.com/o/oauth2/v2/auth?" + new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "https://www.googleapis.com/auth/drive",
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "true",
    state,
  }).toString());
  response.cookies.set("rgb-drive-oauth-state", state + "." + signature, {
    httpOnly: true, secure: true, sameSite: "lax", path: "/api/admin/drive", maxAge: 600,
  });
  return response;
}
