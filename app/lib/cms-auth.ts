import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { isAdminSessionValid, ADMIN_SESSION_COOKIE } from "./admin-session";

export type RefreshedSession = {
  access_token: string;
  refresh_token: string;
  expires_in?: number;
};

function unauthorizedWithClearedCookies(message: string) {
  const response = NextResponse.json({ error: message }, { status: 401 });
  const options = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: 0,
  };
  response.cookies.set(ADMIN_SESSION_COOKIE, "", options);
  response.cookies.set("rgb-cms-access", "", options);
  response.cookies.set("rgb-cms-refresh", "", options);
  return response;
}

export async function requireCmsAccess() {
  const jar = await cookies();
  if (!isAdminSessionValid(jar.get(ADMIN_SESSION_COOKIE)?.value)) {
    return {
      error: unauthorizedWithClearedCookies(
        "Your admin session has expired. Please sign in again."
      ),
    };
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  let accessToken = jar.get("rgb-cms-access")?.value;
  const refreshToken = jar.get("rgb-cms-refresh")?.value;

  if (!url || !key || (!accessToken && !refreshToken)) {
    return {
      error: unauthorizedWithClearedCookies(
        "Supabase session is missing. Please sign in again."
      ),
    };
  }

  let checkOk = false;
  if (accessToken) {
    const check = await fetch(`${url}/auth/v1/user`, {
      headers: { apikey: key, Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
    });
    checkOk = check.ok;
  }

  let refreshed: RefreshedSession | null = null;

  if (!checkOk && refreshToken) {
    const response = await fetch(`${url}/auth/v1/token?grant_type=refresh_token`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: key },
      body: JSON.stringify({ refresh_token: refreshToken }),
      cache: "no-store",
    });
    if (response.ok) {
      refreshed = (await response.json()) as RefreshedSession;
      if (refreshed?.access_token) {
        accessToken = refreshed.access_token;
        const recheck = await fetch(`${url}/auth/v1/user`, {
          headers: { apikey: key, Authorization: `Bearer ${accessToken}` },
          cache: "no-store",
        });
        checkOk = recheck.ok;
      }
    }
  }

  if (!checkOk || !accessToken) {
    return {
      error: unauthorizedWithClearedCookies(
        "Your Supabase session is no longer valid. Please sign in again."
      ),
    };
  }

  return { url, key, accessToken, refreshed };
}

export function withRefreshedCookies(
  response: NextResponse,
  refreshed: RefreshedSession | null
) {
  if (!refreshed?.access_token || !refreshed.refresh_token) return response;
  const secure = process.env.NODE_ENV === "production";
  response.cookies.set("rgb-cms-access", refreshed.access_token, {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/",
    maxAge: Math.max(60, Number(refreshed.expires_in) || 3600),
  });
  response.cookies.set("rgb-cms-refresh", refreshed.refresh_token, {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return response;
}
