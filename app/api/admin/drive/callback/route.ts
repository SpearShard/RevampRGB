import { createCipheriv, createDecipheriv, createHmac, createHash, randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { isAdminSessionValid, ADMIN_SESSION_COOKIE } from "@/app/lib/admin-session";

export const runtime = "nodejs";

function encryptionKey() {
  const secret = process.env.ADMIN_SESSION_SECRET;
  if (!secret) throw new Error("ADMIN_SESSION_SECRET is not configured.");
  return createHash("sha256").update(secret).digest();
}

function seal(value: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return [iv.toString("base64url"), cipher.getAuthTag().toString("base64url"), encrypted.toString("base64url")].join(".");
}

function open(value: string) {
  const [iv, tag, data] = value.split(".");
  const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), Buffer.from(iv, "base64url"));
  decipher.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(data, "base64url")), decipher.final()]).toString("utf8");
}

export async function GET(request: NextRequest) {
  const jar = await cookies();
  if (!isAdminSessionValid(jar.get(ADMIN_SESSION_COOKIE)?.value)) return NextResponse.redirect(new URL("/admin", request.url));

  const code = request.nextUrl.searchParams.get("code");
  const returnedState = request.nextUrl.searchParams.get("state") || "";
  const savedState = jar.get("rgb-drive-oauth-state")?.value || "";
  const [state, signature] = savedState.split(".");
  const secret = process.env.ADMIN_SESSION_SECRET || "";
  const expected = createHmac("sha256", secret).update(state || "").digest("hex");
  if (!code || !state || returnedState !== state || signature !== expected) {
    return NextResponse.redirect(new URL("/admin/projects?drive=error", request.url));
  }

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const redirectUri = process.env.GOOGLE_REDIRECT_URI || "https://revamp-rgb.vercel.app/api/admin/drive/callback";
  if (!clientId || !clientSecret) return NextResponse.json({ error: "Google OAuth credentials are missing." }, { status: 503 });

  const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ code, client_id: clientId, client_secret: clientSecret, redirect_uri: redirectUri, grant_type: "authorization_code" }),
    cache: "no-store",
  });
  const tokenData = await tokenResponse.json();
  if (!tokenResponse.ok || !tokenData.refresh_token) {
    return NextResponse.json({ error: tokenData.error_description || "Google did not return a refresh token. Revoke the app's access in Google Account settings and reconnect." }, { status: 400 });
  }

  const response = NextResponse.redirect(new URL("/admin/projects?drive=connected", request.url));
  response.cookies.set("rgb-drive-refresh", seal(tokenData.refresh_token), {
    httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 365,
  });
  response.cookies.set("rgb-drive-oauth-state", "", { httpOnly: true, secure: true, sameSite: "lax", path: "/api/admin/drive", maxAge: 0 });
  return response;
}

export { open as decryptDriveRefreshToken };
