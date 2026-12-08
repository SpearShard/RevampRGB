import { createHmac, timingSafeEqual } from "node:crypto";

const COOKIE = "rgb-cms-session";
const MAX_AGE = 60 * 60 * 24 * 7;

function signature(value: string) {
  const secret = process.env.ADMIN_SESSION_SECRET;
  if (!secret) throw new Error("ADMIN_SESSION_SECRET is not configured.");
  return createHmac("sha256", secret).update(value).digest("hex");
}

export function createAdminSession() {
  const payload = `admin:${Date.now() + MAX_AGE * 1000}`;
  return `${payload}.${signature(payload)}`;
}

export function isAdminSessionValid(token?: string) {
  if (!token) return false;
  const splitAt = token.lastIndexOf(".");
  if (splitAt < 0) return false;
  const payload = token.slice(0, splitAt);
  const supplied = token.slice(splitAt + 1);
  const expected = signature(payload);
  const a = Buffer.from(supplied);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return false;
  const match = /^admin:(\d+)$/.exec(payload);
  return !!match && Number(match[1]) > Date.now();
}

export const ADMIN_SESSION_COOKIE = COOKIE;
export const ADMIN_SESSION_MAX_AGE = MAX_AGE;
