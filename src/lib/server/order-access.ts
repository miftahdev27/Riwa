import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import type { Order } from "@/lib/types";

const MAX_AGE_SECONDS = 60 * 60 * 24 * 7;

function secret() {
  const value = process.env.RIWA_ADMIN_SECRET;
  if (!value || value.length < 32) throw new Error("RIWA_ADMIN_SECRET must be at least 32 characters.");
  return value;
}

function sign(payload: string) {
  return createHmac("sha256", secret()).update(payload).digest("base64url");
}

export function orderAccessCookieName(orderNumber: string) {
  const digest = createHash("sha256").update(orderNumber).digest("hex").slice(0, 20);
  return `riwa_order_${digest}`;
}

export function createOrderAccessToken(order: Order) {
  const payload = Buffer.from(JSON.stringify({ orderId: order.id, orderNumber: order.orderNumber, exp: Date.now() + MAX_AGE_SECONDS * 1000 })).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export function verifyOrderAccessToken(token: string, orderNumber: string): boolean {
  try {
    const [payload, signature] = token.split(".");
    if (!payload || !signature) return false;
    const expected = sign(payload);
    const actualBuffer = Buffer.from(signature);
    const expectedBuffer = Buffer.from(expected);
    if (actualBuffer.length !== expectedBuffer.length || !timingSafeEqual(actualBuffer, expectedBuffer)) return false;
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { orderId?: string; orderNumber?: string; exp?: number };
    return typeof data.orderId === "string" && data.orderNumber === orderNumber && typeof data.exp === "number" && data.exp > Date.now();
  } catch {
    return false;
  }
}

export function orderAccessCookie(order: Order) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  const path = `/api/orders/${encodeURIComponent(order.orderNumber)}`;
  return `${orderAccessCookieName(order.orderNumber)}=${encodeURIComponent(createOrderAccessToken(order))}; Path=${path}; HttpOnly; SameSite=Strict; Max-Age=${MAX_AGE_SECONDS}${secure}`;
}
