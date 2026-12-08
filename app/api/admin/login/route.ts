import { NextRequest, NextResponse } from "next/server";
import { createAdminSession, ADMIN_SESSION_COOKIE, ADMIN_SESSION_MAX_AGE } from "@/app/lib/admin-session";

export async function POST(request: NextRequest) {
  const loginId = process.env.ADMIN_LOGIN_ID;
  const password = process.env.ADMIN_LOGIN_PASSWORD;
  if (!loginId || !password || !process.env.ADMIN_SESSION_SECRET) {
    return NextResponse.json({ error: "Admin login is not configured. Add the three ADMIN environment variables in Vercel." }, { status: 503 });
  }

  const body = await request.json().catch(() => null);
  const submittedId = typeof body?.loginId === "string" ? body.loginId.trim() : "";
  const submittedPassword = typeof body?.password === "string" ? body.password : "";
  if (submittedId !== loginId || submittedPassword !== password) {
    return NextResponse.json({ error: "Incorrect login ID or password." }, { status: 401 });
  }

  const response = NextResponse.json({ ok: true });
  response.cookies.set(ADMIN_SESSION_COOKIE, createAdminSession(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: ADMIN_SESSION_MAX_AGE,
  });
  return response;
}
