import type { CartLine, Order, RiwaData } from "@/lib/types";
import { checkoutSchema, fieldErrors, normalizePhone, type CheckoutInput } from "@/lib/checkout";
import { computeTotals, evaluateCoupon, resolveCart, shippingCharge, subtotalOf, toOrderItems } from "@/lib/pricing";

export type BuildOrderResult =
  | { ok: true; order: Order }
  | { ok: false; error: string; fields?: Record<string, string> };

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function generateOrderNumber(existing: string[], now: Date, rnd: () => number = Math.random): string {
  const d = now.toISOString().slice(2, 10).replace(/-/g, "");
  for (let i = 0; i < 20; i++) {
    let s = "";
    for (let j = 0; j < 5; j++) s += ALPHABET[Math.floor(rnd() * ALPHABET.length)];
    const n = `RW-${d}-${s}`;
    if (!existing.includes(n)) return n;
  }
  return `RW-${d}-${now.getTime().toString(36).toUpperCase()}`;
}

/**
 * Pure order construction + validation. Called by the server route; the browser never decides final prices.
 */
export function buildOrder(data: RiwaData, cart: CartLine[], input: unknown, now = new Date()): BuildOrderResult {
  const schema = checkoutSchema(data.settings.phonePattern, data.shipping.zones.map((z) => z.id));
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Please check the highlighted fields.", fields: fieldErrors(parsed.error) };
  const v: CheckoutInput = parsed.data;
  if (!cart.length) return { ok: false, error: "Your cart is empty." };
  const cod = data.payment.find((p) => p.id === "cod");
  if (!cod || !cod.enabled) return { ok: false, error: "Cash on Delivery is currently unavailable." };

  const lines = resolveCart(cart, data.products, data.attributes, now);
  // A "reduced" line is sold at the available quantity (resolveCart has already capped it);
  // only items that cannot be sold at all block the order.
  const bad = lines.find((line) => line.issue === "unavailable" || line.issue === "soldout");
  if (bad) {
    return { ok: false, error: `${bad.product.title} is no longer available. Remove it from your cart to continue.` };
  }
  const subtotal = subtotalOf(lines);
  if (subtotal <= 0) return { ok: false, error: "Your cart is empty." };

  let discount = 0;
  let freeShipping = false;
  let couponCode = "";
  if (v.couponCode) {
    const r = evaluateCoupon(v.couponCode, data.coupons, lines, data.categories, now);
    if (!r.ok) return { ok: false, error: r.reason, fields: { couponCode: r.reason } };
    discount = r.discount; freeShipping = r.freeShipping; couponCode = r.coupon.code;
  }
  const zone = data.shipping.zones.find((z) => z.id === v.zoneId)!;
  const ship = shippingCharge(zone, subtotal - discount, freeShipping);
  const t = computeTotals(subtotal, discount, ship);

  const order: Order = {
    id: `o-${now.getTime().toString(36)}-${Math.random().toString(36).slice(2, 10)}`,
    orderNumber: generateOrderNumber(data.orders.map((o) => o.orderNumber), now),
    createdAt: now.toISOString(), status: "pending",
    customer: { name: v.name, phone: normalizePhone(v.phone), email: v.email, address: v.address, zoneId: zone.id, zoneLabel: zone.label },
    items: toOrderItems(lines), subtotal: t.subtotal, discount: t.discount, shipping: t.shipping, total: t.total,
    couponCode, paymentMethod: "cod", notes: (v.notes ?? "").slice(0, 500), courier: { provider: "", reference: "", dispatchDate: "", trackingUrl: "" },
    customerId: null,
  };
  return { ok: true, order };
}
