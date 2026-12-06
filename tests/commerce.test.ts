import { describe, expect, it } from "vitest";
import { seedData } from "@/data/seed";
import { discountPercent, formatMoney, hasValidCompare, toMoneyInt } from "@/lib/money";
import { addLine, mergeCarts, removeLine, setLineQty } from "@/lib/cart";
import { computeTotals, evaluateCoupon, resolveCart, shippingCharge, subtotalOf } from "@/lib/pricing";
import { filterProducts, findVariant, optionState, priceRange, sortProducts } from "@/lib/catalog";
import { checkoutSchema, isValidPhone, normalizePhone } from "@/lib/checkout";
import { buildOrder, generateOrderNumber } from "@/services/orders";
import { summary } from "@/services/analytics";
import { nextProductSku, skuCode } from "@/lib/sku";
import type { AttributeDef, Coupon, Product, RiwaData } from "@/lib/types";

const store = seedData();
const attributes: AttributeDef[] = [
  { id: "size", name: "Size", type: "select", filterable: true, values: [{ value: "M" }, { value: "L" }] },
  { id: "color", name: "Color", type: "color", filterable: true, values: [{ value: "Black", swatch: "#111111" }, { value: "White", swatch: "#ffffff" }] },
  { id: "volume", name: "Volume", type: "select", filterable: false, values: [{ value: "3ml" }, { value: "6ml" }] },
];
function product(id: string, slug: string, title: string, categoryId: string, price: number, extra: Partial<Product> = {}): Product {
  return {
    id, slug, title, sku: `SKU-${id}`, categoryId, description: `${title} description`, specs: [], care: "", tags: [],
    status: "active", publishAt: null, price, compareAtPrice: null, stock: 8, images: [], optionGroups: [],
    attributeValues: {}, variants: [], badge: null, featured: false, createdAt: "2026-01-01T00:00:00.000Z",
    seo: { title, description: `${title} description` }, ...extra,
  };
}
const plain = product("plain", "cotton-punjabi", "Classic পাঞ্জাবি", "punjabi", 1000);
const withVariants = product("variant", "everyday-sweatshirt", "Everyday Sweatshirt", "sweatshirts", 1500, {
  optionGroups: [{ attributeId: "size", values: ["M", "L"] }, { attributeId: "color", values: ["Black", "White"] }],
  variants: [
    { id: "v-m-black", sku: "V-M-B", options: { size: "M", color: "Black" }, price: 1450, stock: 4, image: null, active: true },
    { id: "v-m-white", sku: "V-M-W", options: { size: "M", color: "White" }, price: 1500, stock: 3, image: null, active: true },
    { id: "v-l-black", sku: "V-L-B", options: { size: "L", color: "Black" }, price: 1550, stock: 2, image: null, active: true },
    { id: "v-l-white", sku: "V-L-W", options: { size: "L", color: "White" }, price: 1600, stock: 2, image: null, active: true },
  ],
});
const attar = product("attar", "oud-attar", "Oud Attar", "attar", 1290, {
  optionGroups: [{ attributeId: "volume", values: ["3ml", "6ml"] }],
  variants: [
    { id: "attar-3", sku: "ATTAR-3", options: { volume: "3ml" }, price: 1290, stock: 6, image: null, active: true },
    { id: "attar-6", sku: "ATTAR-6", options: { volume: "6ml" }, price: 3990, stock: 3, image: null, active: true },
  ],
});
const hoodieBlack = product("hoodie-black", "black-hoodie", "Black Hoodie", "hoodies", 2200, { attributeValues: { color: "Black" } });
const hoodieWhite = product("hoodie-white", "white-hoodie", "White Hoodie", "hoodies", 1800, { attributeValues: { color: "White" } });
const audio = product("audio", "wireless-earbuds", "Wireless Earbuds", "audio", 2500);
const wearable = product("wearable", "smart-watch", "Smart Watch", "wearables", 4500);
const data: RiwaData = { ...store, attributes, products: [plain, withVariants, attar, hoodieBlack, hoodieWhite, audio, wearable] };
const goodInput = { name: "Rafiq Ahmed", phone: "01712345678", email: "", address: "House 1, Road 2, Dhanmondi, Dhaka", zoneId: "inside_dhaka" };
const promo: Coupon = { id: "welcome", code: "WELCOME10", type: "percent", value: 10, minSpend: 1500, maxDiscount: 500, startsAt: null, endsAt: null, usageLimit: null, used: 0, productIds: [], categoryIds: [], freeShipping: false, active: true };

describe("starter store content", () => {
  it("keeps the editable starter catalogue and store defaults", () => {
    expect(store.products).toHaveLength(50);
    expect(store.categories).toHaveLength(11);
    expect(store.coupons).toHaveLength(3);
    expect(store.homepage.length).toBeGreaterThanOrEqual(8);
    expect(store.orders).toHaveLength(0); // Sales history is seeded server-side during the first database bootstrap.
    expect(store.customers).toHaveLength(0);
    expect(store.reviews).toHaveLength(0);
    expect(store.settings.announcement.visible).toBe(false);
  });
});

describe("money", () => {
  it("formats integer taka with grouping", () => {
    expect(formatMoney(1890)).toBe("৳1,890");
    expect(formatMoney(1234567)).toBe("৳1,234,567");
    expect(formatMoney(-5)).toBe("৳0");
  });
  it("rounds and sanitises", () => {
    expect(toMoneyInt(10.6)).toBe(11);
    expect(toMoneyInt(NaN)).toBe(0);
  });
  it("validates compare-at and discount percent", () => {
    expect(hasValidCompare(100, 100)).toBe(false);
    expect(hasValidCompare(100, 80)).toBe(false);
    expect(hasValidCompare(100, 125)).toBe(true);
    expect(discountPercent(75, 100)).toBe(25);
    expect(discountPercent(100, null)).toBe(0);
  });
});

describe("variants", () => {
  it("never selects a variant without a full explicit selection", () => {
    const g = withVariants.optionGroups;
    expect(findVariant(withVariants, {})).toBeNull();
    expect(findVariant(withVariants, { [g[0].attributeId]: g[0].values[0] })).toBeNull();
  });
  it("finds the matching active variant", () => {
    const v = withVariants.variants[0];
    expect(findVariant(withVariants, v.options)?.id).toBe(v.id);
  });
  it("ignores inactive variants and reports invalid combinations", () => {
    const p = JSON.parse(JSON.stringify(withVariants)) as Product;
    p.variants[0].active = false;
    expect(findVariant(p, withVariants.variants[0].options)).toBeNull();
    expect(optionState(p, {}, "size", "NOPE")).toBe("invalid");
  });
  it("uses variant price overrides for ranges", () => {
    const r = priceRange(attar);
    expect(r.min).toBe(1290);
    expect(r.max).toBe(3990);
  });
});

describe("catalogue filtering", () => {
  it("includes subcategory products when filtering by parent", () => {
    const res = filterProducts(data.products, data.categories, { categoryId: "gadgets", attrs: {} });
    expect(res.length).toBe(2);
  });
  it("filters by attribute, price, and sorts", () => {
    const res = filterProducts(data.products, data.categories, { categoryId: "hoodies", attrs: { color: ["Black"] }, max: 2500 });
    expect(res).toHaveLength(1);
    expect(res[0].id).toBe(hoodieBlack.id);
    const sorted = sortProducts([plain, hoodieBlack, hoodieWhite], "price-asc");
    expect(priceRange(sorted[0]).min).toBeLessThanOrEqual(priceRange(sorted[sorted.length - 1]).min);
  });
  it("supports Bangla text search as authored", () => {
    expect(filterProducts(data.products, data.categories, { q: "পাঞ্জাবি", attrs: {} }).length).toBeGreaterThan(0);
  });
});

describe("cart", () => {
  it("merges duplicate lines and caps at stock", () => {
    let c = addLine([], { productId: "a", variantId: null, qty: 2 }, 3);
    c = addLine(c, { productId: "a", variantId: null, qty: 5 }, 3);
    expect(c).toEqual([{ productId: "a", variantId: null, qty: 3 }]);
  });
  it("refuses to add sold-out items", () => {
    expect(addLine([], { productId: "a", variantId: null, qty: 1 }, 0)).toEqual([]);
  });
  it("sets, clamps and removes lines", () => {
    const base = [{ productId: "a", variantId: "v", qty: 1 }];
    expect(setLineQty(base, "a::v", 9, 4)[0].qty).toBe(4);
    expect(setLineQty(base, "a::v", 0, 4)).toEqual([]);
    expect(removeLine(base, "a::v")).toEqual([]);
  });
  it("merges guest and account carts by summing", () => {
    const m = mergeCarts([{ productId: "a", variantId: null, qty: 1 }], [{ productId: "a", variantId: null, qty: 2 }, { productId: "b", variantId: null, qty: 1 }]);
    expect(m.find((l) => l.productId === "a")?.qty).toBe(3);
    expect(m).toHaveLength(2);
  });
  it("flags unavailable and reduced lines when resolving", () => {
    const v = withVariants.variants.find((x) => x.stock > 1)!;
    const r = resolveCart([{ productId: withVariants.id, variantId: v.id, qty: v.stock + 5 }], data.products, data.attributes);
    expect(r[0].issue).toBe("reduced");
    expect(r[0].qty).toBe(v.stock);
    const missing = resolveCart([{ productId: withVariants.id, variantId: null, qty: 1 }], data.products, data.attributes);
    expect(missing[0].issue).toBe("unavailable");
  });
  it("prices a reduced line at the available quantity instead of zero", () => {
    const v = withVariants.variants.find((x) => x.stock > 1)!;
    const r = resolveCart([{ productId: withVariants.id, variantId: v.id, qty: v.stock + 5 }], data.products, data.attributes);
    expect(r[0].lineTotal).toBe((v.price ?? withVariants.price) * v.stock);
    expect(subtotalOf(r)).toBe(r[0].lineTotal);
    const dead = resolveCart([{ productId: withVariants.id, variantId: null, qty: 1 }], data.products, data.attributes);
    expect(dead[0].lineTotal).toBe(0);
  });
});

describe("coupons, shipping and totals", () => {
  const lines = () => resolveCart([{ productId: plain.id, variantId: null, qty: 2 }], data.products, data.attributes);
  const base: Coupon = { ...promo, minSpend: 0 };
  it("applies percentage with max cap", () => {
    const sub = subtotalOf(lines());
    const r = evaluateCoupon(base.code, [{ ...base, maxDiscount: 50 }], lines(), data.categories);
    expect(r.ok && r.discount).toBe(Math.min(50, Math.floor(sub / 10)));
  });
  it("applies fixed amounts but never above the subtotal", () => {
    const r = evaluateCoupon(base.code, [{ ...base, type: "fixed", value: 999999, maxDiscount: null }], lines(), data.categories);
    expect(r.ok && r.discount).toBe(subtotalOf(lines()));
  });
  it("rejects min-spend, dates, limits, inactive and unknown codes", () => {
    const now = new Date("2026-06-01T00:00:00Z");
    expect(evaluateCoupon("TEST", [{ ...base, minSpend: 10_000_000 }], lines(), data.categories).ok).toBe(false);
    expect(evaluateCoupon("TEST", [{ ...base, endsAt: "2026-01-01T00:00:00Z" }], lines(), data.categories, now).ok).toBe(false);
    expect(evaluateCoupon("TEST", [{ ...base, startsAt: "2027-01-01T00:00:00Z" }], lines(), data.categories, now).ok).toBe(false);
    expect(evaluateCoupon("TEST", [{ ...base, usageLimit: 1, used: 1 }], lines(), data.categories).ok).toBe(false);
    expect(evaluateCoupon("TEST", [{ ...base, active: false }], lines(), data.categories).ok).toBe(false);
    expect(evaluateCoupon("NOPE", [base], lines(), data.categories).ok).toBe(false);
  });
  it("respects product and category eligibility", () => {
    expect(evaluateCoupon(base.code, [{ ...base, productIds: ["other"] }], lines(), data.categories).ok).toBe(false);
    expect(evaluateCoupon(base.code, [{ ...base, categoryIds: [plain.categoryId] }], lines(), data.categories).ok).toBe(true);
  });
  it("computes shipping by zone, thresholds and free-shipping coupons", () => {
    const [inside, outside] = data.shipping.zones;
    expect(shippingCharge(inside, 1000, false)).toBe(70);
    expect(shippingCharge(outside, 1000, false)).toBe(130);
    expect(shippingCharge({ ...inside, freeAbove: 1000 }, 1000, false)).toBe(0);
    expect(shippingCharge(inside, 10, true)).toBe(0);
    expect(shippingCharge(undefined, 10, false)).toBe(0);
  });
  it("totals add up", () => {
    expect(computeTotals(2000, 200, 70)).toEqual({ subtotal: 2000, discount: 200, shipping: 70, total: 1870 });
    expect(computeTotals(100, 500, 0).total).toBe(0);
  });
});

describe("checkout validation", () => {
  const schema = checkoutSchema(data.settings.phonePattern, ["inside_dhaka", "outside_dhaka"]);
  it("accepts a valid guest checkout with optional email empty", () => {
    expect(schema.safeParse(goodInput).success).toBe(true);
  });
  it("validates Bangladesh mobile numbers", () => {
    for (const ok of ["01712345678", "+8801712345678", "8801912345678", "017-1234 5678"]) expect(isValidPhone(ok)).toBe(true);
    for (const bad of ["12345", "01212345678", "0171234567", "abc"]) expect(isValidPhone(bad)).toBe(false);
    expect(normalizePhone("+88 01712-345678")).toBe("01712345678");
  });
  it("requires name, address and zone, and validates optional email", () => {
    const r = schema.safeParse({ ...goodInput, name: "", address: "x", zoneId: "mars", email: "bad" });
    expect(r.success).toBe(false);
    if (!r.success) expect(new Set(r.error.issues.map((i) => i.path[0]))).toEqual(new Set(["name", "address", "zoneId", "email"]));
  });
  it("accepts an optional order note up to 500 characters and rejects longer notes", () => {
    expect(schema.safeParse({ ...goodInput, notes: "Call before delivery" }).success).toBe(true);
    expect(schema.safeParse({ ...goodInput, notes: "" }).success).toBe(true);
    expect(schema.safeParse({ ...goodInput, notes: "x".repeat(500) }).success).toBe(true);
    expect(schema.safeParse({ ...goodInput, notes: "x".repeat(501) }).success).toBe(false);
  });
  it("bounds customer text fields so oversized input is rejected", () => {
    expect(schema.safeParse({ ...goodInput, name: "x".repeat(81) }).success).toBe(false);
    expect(schema.safeParse({ ...goodInput, address: "x".repeat(501) }).success).toBe(false);
    expect(schema.safeParse({ ...goodInput, email: `${"x".repeat(190)}@example.com` }).success).toBe(false);
    expect(schema.safeParse({ ...goodInput, name: "x".repeat(80) }).success).toBe(true);
  });
});

describe("order creation", () => {
  const withCoupon: RiwaData = { ...data, coupons: [promo] };
  it("builds a COD order with correct money and snapshot", () => {
    const res = buildOrder(data, [{ productId: plain.id, variantId: null, qty: 2 }], { ...goodInput, couponCode: "" }, new Date("2026-02-03T10:00:00Z"));
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.order.paymentMethod).toBe("cod");
      expect(res.order.total).toBe(plain.price * 2 + 70);
      expect(res.order.orderNumber).toMatch(/^RW-260203-[A-Z0-9]{5}$/);
      expect(res.order.customer.zoneLabel).toBe("Inside Dhaka");
    }
  });
  it("keeps the customer's checkout note on the order", () => {
    const res = buildOrder(data, [{ productId: plain.id, variantId: null, qty: 1 }], { ...goodInput, notes: "Call before delivery" });
    expect(res.ok && res.order.notes).toBe("Call before delivery");
    const silent = buildOrder(data, [{ productId: plain.id, variantId: null, qty: 1 }], goodInput);
    expect(silent.ok && silent.order.notes).toBe("");
  });
  it("trims order notes and rejects notes longer than 500 characters", () => {
    const trimmed = buildOrder(data, [{ productId: plain.id, variantId: null, qty: 1 }], { ...goodInput, notes: "  gift wrap  " });
    expect(trimmed.ok && trimmed.order.notes).toBe("gift wrap");
    expect(buildOrder(data, [{ productId: plain.id, variantId: null, qty: 1 }], { ...goodInput, notes: "n".repeat(501) }).ok).toBe(false);
  });
  it("charges outside-Dhaka delivery from settings", () => {
    const res = buildOrder(data, [{ productId: plain.id, variantId: null, qty: 1 }], { ...goodInput, zoneId: "outside_dhaka" });
    expect(res.ok && res.order.shipping).toBe(130);
  });
  it("rejects empty carts, invalid input, sold-out items and disabled COD", () => {
    expect(buildOrder(data, [], goodInput).ok).toBe(false);
    expect(buildOrder(data, [{ productId: plain.id, variantId: null, qty: 1 }], { ...goodInput, phone: "1" }).ok).toBe(false);
    const sold = { ...data, products: data.products.map((p) => (p.id === plain.id ? { ...p, stock: 0 } : p)) };
    expect(buildOrder(sold, [{ productId: plain.id, variantId: null, qty: 1 }], goodInput).ok).toBe(false);
    const off = { ...data, payment: data.payment.map((m) => (m.id === "cod" ? { ...m, enabled: false } : m)) };
    expect(buildOrder(off, [{ productId: plain.id, variantId: null, qty: 1 }], goodInput).ok).toBe(false);
  });
  it("requires an explicit variant for products with options", () => {
    expect(buildOrder(data, [{ productId: withVariants.id, variantId: null, qty: 1 }], goodInput).ok).toBe(false);
  });
  it("places a reduced line at the available quantity with matching money", () => {
    const v = withVariants.variants.find((x) => x.stock > 1)!;
    const res = buildOrder(data, [{ productId: withVariants.id, variantId: v.id, qty: v.stock + 5 }], goodInput);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.order.items[0].qty).toBe(v.stock);
      expect(res.order.subtotal).toBe((v.price ?? withVariants.price) * v.stock);
    }
  });
  it("applies a valid coupon and reports an invalid one", () => {
    const cart = [{ productId: plain.id, variantId: null, qty: 2 }];
    const ok = buildOrder(withCoupon, cart, { ...goodInput, couponCode: "WELCOME10" });
    expect(ok.ok && ok.order.discount).toBeGreaterThan(0);
    expect(buildOrder(withCoupon, cart, { ...goodInput, couponCode: "BOGUS" }).ok).toBe(false);
  });
  it("generates unique order numbers", () => {
    const n = generateOrderNumber(["RW-260203-AAAAA"], new Date("2026-02-03T00:00:00Z"), () => 0);
    expect(n).not.toBe("RW-260203-AAAAA");
  });
});

describe("analytics", () => {
  it("excludes cancelled orders from revenue and computes AOV", () => {
    const mk = (status: "delivered" | "cancelled", total: number) => ({ status, total }) as never;
    const s = summary([mk("delivered", 1000), mk("delivered", 3000), mk("cancelled", 9999)]);
    expect(s.revenue).toBe(4000);
    expect(s.aov).toBe(2000);
    expect(s.byStatus.cancelled).toBe(1);
  });
});

describe("automatic product SKUs", () => {
  it("derives the three-letter code from the category slug", () => {
    expect(skuCode(store.categories, "punjabi")).toBe("PUN");
    expect(skuCode(store.categories, "boxy-t-shirts")).toBe("BOX");
    expect(skuCode([], "missing")).toBe("GEN");
  });
  it("continues the per-category sequence", () => {
    const products = [
      product("a", "a", "A", "punjabi", 1, { sku: "RW-PUN-001" }),
      product("b", "b", "B", "punjabi", 1, { sku: "RW-PUN-007" }),
      product("c", "c", "C", "punjabi", 1, { sku: "RW-PUN-008" }),
    ];
    expect(nextProductSku(products, store.categories, "punjabi")).toBe("RW-PUN-009");
  });
  it("skips a number already used by a variant SKU", () => {
    const products = [product("v", "v", "V", "punjabi", 1, {
      sku: "RW-PUN-001",
      variants: [{ id: "v1", sku: "RW-PUN-002", options: {}, price: null, stock: 1, image: null, active: true }],
    })];
    expect(nextProductSku(products, store.categories, "punjabi")).toBe("RW-PUN-003");
  });
  it("starts a new category at 001", () => {
    expect(nextProductSku([], store.categories, "jackets")).toBe("RW-JAC-001");
  });
});
