import { createHmac, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getCmsAdmin } from "@/app/lib/cms-session";
import { encryptDriveRefreshToken } from "@/app/lib/google-drive";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const jar = await cookies();
  const admin = await getCmsAdmin();
  if (!admin) return NextResponse.redirect(new URL("/admin", request.url));

  const oauthError = request.nextUrl.searchParams.get("error");
  if (oauthError) return NextResponse.redirect(new URL("/admin/drive?drive=denied", request.url));

  const code = request.nextUrl.searchParams.get("code");
  const returnedState = request.nextUrl.searchParams.get("state") || "";
  const savedState = jar.get("rgb-drive-oauth-state")?.value || "";
  const [state, signature] = savedState.split(".");
  const secret = process.env.ADMIN_SESSION_SECRET || "";
  const expected = createHmac("sha256", secret).update(state || "").digest("hex");
  const validSignature = !!signature && Buffer.from(signature).length === Buffer.from(expected).length &&
    timingSafeEqual(Buffer.from(signature), Buffer.from(expected));

  if (!code || !state || returnedState !== state || !validSignature) {
    return NextResponse.redirect(new URL("/admin/drive?drive=error", request.url));
  }

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const redirectUri = process.env.GOOGLE_REDIRECT_URI || "https://revamp-rgb.vercel.app/api/admin/drive/callback";
  if (!clientId || !clientSecret) {
    return NextResponse.json({ error: "Google OAuth credentials are missing." }, { status: 503 });
  }

  const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ code, client_id: clientId, client_secret: clientSecret, redirect_uri: redirectUri, grant_type: "authorization_code" }),
    cache: "no-store",
  });
  const tokenData = await tokenResponse.json().catch(() => ({}));
  if (!tokenResponse.ok || typeof tokenData.refresh_token !== "string") {
    const response = NextResponse.redirect(new URL("/admin/drive?drive=token-error", request.url));
    response.cookies.set("rgb-drive-oauth-state", "", { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/api/admin/drive", maxAge: 0 });
    return response;
  }

  const response = NextResponse.redirect(new URL("/admin/drive?drive=connected", request.url));
  response.cookies.set("rgb-drive-refresh", encryptDriveRefreshToken(tokenData.refresh_token), {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax",
    path: "/", maxAge: 60 * 60 * 24 * 365,
  });
  response.cookies.set("rgb-drive-oauth-state", "", {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax",
    path: "/api/admin/drive", maxAge: 0,
  });
  return response;
}
