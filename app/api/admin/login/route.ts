import { NextRequest, NextResponse } from "next/server";
import { createAdminSession, ADMIN_SESSION_COOKIE, ADMIN_SESSION_MAX_AGE } from "@/app/lib/admin-session";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const allowedAdmins = (process.env.CMS_ADMIN_EMAILS || "")
    .split(",").map(value => value.trim().toLowerCase()).filter(Boolean);

  if (!url || !key) {
    return NextResponse.json({ error: "Supabase Auth is not configured. Check the CMS Supabase URL and publishable/anon key in Vercel." }, { status: 503 });
  }
  if (!allowedAdmins.length) {
    return NextResponse.json({ error: "Admin access is not configured. Add CMS_ADMIN_EMAILS in Vercel with the permitted Supabase Auth email address(es)." }, { status: 503 });
  }

  const body = await request.json().catch(() => null);
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body?.password === "string" ? body.password : "";
  if (!email || !password) return NextResponse.json({ error: "Enter your email and password." }, { status: 400 });
  if (!allowedAdmins.includes(email)) return NextResponse.json({ error: "This Supabase account is not authorized for the admin workspace." }, { status: 403 });

  try {
    const authResponse = await fetch(`${url.replace(/\/$/, "")}/auth/v1/token?grant_type=password`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: key },
      body: JSON.stringify({ email, password }),
      cache: "no-store",
    });
    const auth = await authResponse.json();
    if (!authResponse.ok || !auth.access_token || !auth.refresh_token) {
      return NextResponse.json({ error: auth.msg || auth.message || auth.error_description || "Supabase sign-in failed. Check your email and password." }, { status: 401 });
    }

    const userResponse = await fetch(`${url.replace(/\/$/, "")}/auth/v1/user`, {
      headers: { apikey: key, Authorization: `Bearer ${auth.access_token}` },
      cache: "no-store",
    });
    const user = await userResponse.json();
    if (!userResponse.ok || user.email?.toLowerCase() !== email) {
      return NextResponse.json({ error: "Supabase could not verify this account." }, { status: 401 });
    }

    const response = NextResponse.json({ ok: true, email: user.email });
    const secure = process.env.NODE_ENV === "production";
    response.cookies.set(ADMIN_SESSION_COOKIE, createAdminSession(), {
      httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: ADMIN_SESSION_MAX_AGE,
    });
    response.cookies.set("rgb-cms-access", auth.access_token, {
      httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: Math.max(60, Number(auth.expires_in) || 3600),
    });
    response.cookies.set("rgb-cms-refresh", auth.refresh_token, {
      httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 30,
    });
    return response;
  } catch {
    return NextResponse.json({ error: "Could not reach Supabase Auth. Please try again." }, { status: 502 });
  }
}
