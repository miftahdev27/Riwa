import { describe, expect, it } from "vitest";
import { seedData } from "@/data/seed";
import { seedSalesData } from "@/data/seed-sales.server";

describe("RIWA starter content", () => {
  it("retains the complete starter catalogue and storefront configuration", () => {
    const data = seedData();
    expect(data.products).toHaveLength(50);
    expect(data.categories).toHaveLength(11);
    expect(data.coupons).toHaveLength(3);
    expect(data.homepage.length).toBeGreaterThanOrEqual(8);
    expect(data.settings.announcement.visible).toBe(false);
    expect(data.settings.marketing.metaPixelEnabled).toBe(false);
  });

  it("creates editable initial sales records linked to the seeded products", () => {
    const data = seedData();
    const { orders } = seedSalesData(data, new Date("2026-12-04T00:00:00.000Z"));
    const productIds = new Set(data.products.map((product) => product.id));
    expect(orders).toHaveLength(90);
    expect(new Set(orders.map((order) => order.orderNumber)).size).toBe(90);
    expect(orders.every((order) => order.items.every((item) => productIds.has(item.productId)))).toBe(true);
    expect(orders.every((order) => !order.orderNumber.includes("DEMO"))).toBe(true);
  });
});
