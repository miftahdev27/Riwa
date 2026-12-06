import type { AttributeDef, CartLine, Category, Coupon, OrderItem, Product, ShippingZone, Variant } from "./types";
import { categoryDescendants, inStock, isPublished, variantLabel, variantPrice } from "./catalog";

export interface ResolvedLine {
  key: string; line: CartLine; product: Product; variant: Variant | null; unitPrice: number; stock: number; qty: number;
  lineTotal: number; label: string; image: string; issue: "" | "unavailable" | "soldout" | "reduced";
}

export function resolveCart(lines: CartLine[], products: Product[], attrs: AttributeDef[], now = new Date()): ResolvedLine[] {
  const out: ResolvedLine[] = [];
  for (const line of lines) {
    const product = products.find((p) => p.id === line.productId);
    if (!product) continue;
    const variant = line.variantId ? product.variants.find((v) => v.id === line.variantId) ?? null : null;
    const missingVariant = !!line.variantId && (!variant || !variant.active);
    const stock = variant ? variant.stock : product.variants.length ? 0 : product.stock;
    const published = isPublished(product, now);
    let issue: ResolvedLine["issue"] = "";
    if (!published || missingVariant || (!line.variantId && product.variants.length > 0)) issue = "unavailable";
    else if (stock <= 0) issue = "soldout";
    else if (line.qty > stock) issue = "reduced";
    // "reduced" is still buyable at the available quantity, so it keeps a price. Only lines that
    // cannot be sold at all are priced at zero and left out of the subtotal.
    const blocked = issue === "unavailable" || issue === "soldout";
    const qty = blocked ? line.qty : Math.min(line.qty, stock);
    const unitPrice = variantPrice(product, variant);
    out.push({
      key: `${line.productId}::${line.variantId ?? "-"}`, line, product, variant, unitPrice, stock, qty,
      lineTotal: blocked ? 0 : unitPrice * qty, label: variantLabel(product, variant, attrs),
      image: variant?.image || product.images[0]?.url || "", issue,
    });
  }
  return out;
}

export const subtotalOf = (lines: ResolvedLine[]) => lines.reduce((a, l) => a + l.lineTotal, 0);

export type CouponResult =
  | { ok: true; coupon: Coupon; discount: number; freeShipping: boolean }
  | { ok: false; reason: string };

export function evaluateCoupon(
  code: string, coupons: Coupon[], lines: ResolvedLine[], categories: Category[], now = new Date(),
): CouponResult {
  const c = coupons.find((x) => x.code.toLowerCase() === code.trim().toLowerCase());
  if (!code.trim()) return { ok: false, reason: "Enter a coupon code." };
  if (!c || !c.active) return { ok: false, reason: "This coupon code is not valid." };
  if (c.startsAt && new Date(c.startsAt) > now) return { ok: false, reason: "This coupon is not active yet." };
  if (c.endsAt && new Date(c.endsAt) < now) return { ok: false, reason: "This coupon has expired." };
  if (c.usageLimit != null && c.used >= c.usageLimit) return { ok: false, reason: "This coupon has reached its usage limit." };
  // A reduced line is still sold at the available quantity, so it counts towards coupon spend;
  // only unavailable/out-of-stock lines are excluded.
  const buyable = lines.filter((l) => l.issue !== "unavailable" && l.issue !== "soldout");
  const subtotal = subtotalOf(buyable);
  if (subtotal < c.minSpend) return { ok: false, reason: `Spend at least ${c.minSpend} to use this coupon.` };
  const restricted = c.productIds.length > 0 || c.categoryIds.length > 0;
  const catIds = c.categoryIds.flatMap((id) => categoryDescendants(categories, id));
  const eligible = restricted
    ? buyable.filter((l) => c.productIds.includes(l.product.id) || catIds.includes(l.product.categoryId))
    : buyable;
  const eligibleTotal = subtotalOf(eligible);
  if (restricted && eligibleTotal <= 0) return { ok: false, reason: "This coupon does not apply to the items in your cart." };
  let discount = c.type === "percent" ? Math.floor((eligibleTotal * c.value) / 100) : Math.round(c.value);
  if (c.maxDiscount != null) discount = Math.min(discount, c.maxDiscount);
  discount = Math.max(0, Math.min(discount, eligibleTotal));
  return { ok: true, coupon: c, discount, freeShipping: c.freeShipping };
}

export function shippingCharge(zone: ShippingZone | undefined, subtotalAfterDiscount: number, freeShipping: boolean): number {
  if (!zone || freeShipping) return 0;
  if (zone.freeAbove != null && subtotalAfterDiscount >= zone.freeAbove) return 0;
  return Math.max(0, Math.round(zone.charge));
}

export interface Totals { subtotal: number; discount: number; shipping: number; total: number }
export function computeTotals(subtotal: number, discount: number, shipping: number): Totals {
  const d = Math.min(Math.max(0, discount), subtotal);
  return { subtotal, discount: d, shipping, total: subtotal - d + shipping };
}

export function toOrderItems(lines: ResolvedLine[]): OrderItem[] {
  return lines.filter((l) => l.issue !== "unavailable" && l.issue !== "soldout").map((l) => ({
    productId: l.product.id, variantId: l.variant?.id ?? null, title: l.product.title, variantLabel: l.label,
    sku: l.variant?.sku ?? l.product.sku, unitPrice: l.unitPrice, qty: l.qty, image: l.image,
  }));
}

export { inStock };
