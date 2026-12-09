import { createHmac, randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getCmsAdmin } from "@/app/lib/cms-session";

export const runtime = "nodejs";

export async function GET() {
  const admin = await getCmsAdmin();
  if (!admin) return NextResponse.redirect(new URL("/admin", process.env.NEXT_PUBLIC_SITE_URL || "https://revamp-rgb.vercel.app"));

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const secret = process.env.ADMIN_SESSION_SECRET;
  const redirectUri = process.env.GOOGLE_REDIRECT_URI || "https://revamp-rgb.vercel.app/api/admin/drive/callback";
  if (!clientId || !secret) {
    return NextResponse.json({ error: "Google Drive OAuth is not configured. Check GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and ADMIN_SESSION_SECRET." }, { status: 503 });
  }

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
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax",
    path: "/api/admin/drive", maxAge: 600,
  });
  return response;
}
