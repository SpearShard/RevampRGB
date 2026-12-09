import { NextResponse } from "next/server";
import { ADMIN_SESSION_COOKIE } from "@/app/lib/admin-session";

export async function POST() {
  const response = NextResponse.json({ ok: true });
  const options = { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" as const, path: "/", maxAge: 0 };
  response.cookies.set(ADMIN_SESSION_COOKIE, "", options);
  response.cookies.set("rgb-cms-access", "", options);
  response.cookies.set("rgb-cms-refresh", "", options);
  return response;
}
