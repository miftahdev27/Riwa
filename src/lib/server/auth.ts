import { createHmac, timingSafeEqual } from "node:crypto";

const COOKIE = "riwa_owner_session";
const SESSION_MS = 12 * 60 * 60 * 1000;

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
  try { return new URL(origin).origin === new URL(request.url).origin; } catch { return false; }
}
