import { describe, expect, it } from "vitest";
import { seedData } from "@/data/seed";
import type { Category, Order } from "@/lib/types";
import { buildOrderSummary, parseOrderSummary } from "@/lib/server/order-summary";

function topCategory(categories: Category[], categoryId: string): Category | undefined {
  let current = categories.find((category) => category.id === categoryId);
  const seen = new Set<string>();
  while (current?.parentId && !seen.has(current.id)) {
    seen.add(current.id);
    current = categories.find((category) => category.id === current!.parentId);
  }
  return current;
}

const store = seedData();
const product = store.products[0];

function order(): Order {
  return {
    id: "o-summary",
    orderNumber: "RW-SUMMARY",
    createdAt: "2026-01-02T10:00:00.000Z",
    status: "confirmed",
    customer: { name: "A".repeat(200), phone: "01700000001", email: "e".repeat(240), address: "Dhaka", zoneId: "dhaka", zoneLabel: "Dhaka" },
    items: [
      { productId: product.id, variantId: null, title: product.title, variantLabel: "", sku: product.sku, qty: 2, unitPrice: 500, image: "" },
      { productId: "missing-product", variantId: null, title: "Gone", variantLabel: "", sku: "X", qty: 1, unitPrice: 100, image: "" },
    ],
    subtotal: 1100,
    discount: 100,
    shipping: 60,
    total: 1060,
    couponCode: "TEST",
    paymentMethod: "cod",
    notes: "n".repeat(300),
    courier: { provider: "", reference: "", dispatchDate: "", trackingUrl: "" },
    customerId: null,
  };
}

describe("order summary for admin queries", () => {
  it("keeps the fields admin screens need without the full gzipped order", () => {
    const summary = buildOrderSummary(order(), store.products, store.categories);
    expect(summary.status).toBe("confirmed");
    expect(summary.total).toBe(1060);
    expect(summary.subtotal).toBe(1100);
    expect(summary.discount).toBe(100);
    expect(summary.shipping).toBe(60);
    expect(summary.phone).toBe("01700000001");
    expect(summary.zoneLabel).toBe("Dhaka");
    expect(summary.name).toHaveLength(160);
    expect(summary.email).toHaveLength(200);
    expect(summary.note).toHaveLength(180);
    expect(summary.items).toHaveLength(2);
  });

  it("stores the top-level category for performance reports", () => {
    const summary = buildOrderSummary(order(), store.products, store.categories);
    const expected = topCategory(store.categories, product.categoryId);
    expect(summary.items[0].categoryId).toBe(expected?.id);
    expect(summary.items[1].categoryId).toBe("other");
  });

  it("rejects malformed summaries so callers can repair them", () => {
    expect(parseOrderSummary({})).toBeNull();
    expect(parseOrderSummary({ status: "pending", phone: "017", items: [] })).toBeTruthy();
  });
});
