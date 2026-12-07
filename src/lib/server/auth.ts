import { createHmac, timingSafeEqual } from "node:crypto";

const COOKIE = "riwa_owner_session";
// The admin panel is used on the Owner's own devices, so a session lasts 30 days instead of
// expiring mid-work every 12 hours (which used to leave the dashboard and reports on a 401).
const SESSION_MS = 30 * 24 * 60 * 60 * 1000;

function safeEqual(a: string, b: string): boolean {
  const aa = Buffer.from(a);
  const bb = Buffer.from(b);
  return aa.length === bb.length && timingSafeEqual(aa, bb);
}
function secret() {
  const value = process.env.RIWA_ADMIN_SECRET;
  if (!value || value.length < 32) throw new Error("RIWA_ADMIN_SECRET must be at least 32 characters.");
  return value;
}
function sign(payload: string) {
  return createHmac("sha256", secret()).update(payload).digest("base64url");
}

export function validateOwnerCredentials(email: unknown, password: unknown): boolean {
  const expectedEmail = process.env.RIWA_ADMIN_EMAIL;
  const expectedPassword = process.env.RIWA_ADMIN_PASSWORD;
  if (!expectedEmail || !expectedPassword || expectedPassword.length < 14 || typeof email !== "string" || typeof password !== "string") return false;
  try { secret(); } catch { return false; }
  return safeEqual(email.trim().toLowerCase(), expectedEmail.trim().toLowerCase()) && safeEqual(password, expectedPassword);
}

export function createOwnerToken(): string {
  const payload = Buffer.from(JSON.stringify({ sub: process.env.RIWA_ADMIN_EMAIL, exp: Date.now() + SESSION_MS })).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export function isOwnerRequest(request: Request): boolean {
  try {
    const cookieHeader = request.headers.get("cookie") ?? "";
    const cookie = cookieHeader.split(";").map((x) => x.trim()).find((x) => x.startsWith(`${COOKIE}=`));
    if (!cookie) return false;
    const token = decodeURIComponent(cookie.slice(COOKIE.length + 1));
    const [payload, signature] = token.split(".");
    if (!payload || !signature || !safeEqual(signature, sign(payload))) return false;
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { sub?: string; exp?: number };
    return data.sub === process.env.RIWA_ADMIN_EMAIL && typeof data.exp === "number" && data.exp > Date.now();
  } catch { return false; }
}

export function ownerCookie(token: string, maxAge = SESSION_MS / 1000): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure}`;
}

export function sameOriginRequest(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    const originUrl = new URL(origin);
    if (originUrl.origin === new URL(request.url).origin) return true;
    // Behind a proxy or custom domain the request URL can carry an internal host, so compare the
    // forwarded/host header too. Without this, valid admin writes were rejected with a 403.
    const forwarded = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
    const host = forwarded || request.headers.get("host");
    return !!host && originUrl.host === host;
  } catch { return false; }
}
