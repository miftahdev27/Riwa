import { describe, expect, it } from "vitest";
import { categoryPerformance, customerGrowth, filterByRange, lowStock, orderFrequency, salesSeries, summary, toCsv, topProducts } from "@/services/analytics";
import { seedData } from "@/data/seed";
import type { Order } from "@/lib/types";

const store = seedData();

function order(id: string, createdAt: string, total: number, phone: string, status: Order["status"] = "delivered"): Order {
  return {
    id, orderNumber: `RW-${id}`, createdAt, status,
    customer: { name: `Customer ${phone.slice(-2)}`, phone, email: "", address: "Dhaka", zoneId: "dhaka", zoneLabel: "Dhaka" },
    customerId: `cu-${phone}`, paymentMethod: "cod",
    items: [{ productId: store.products[0].id, variantId: null, title: store.products[0].title, variantLabel: "", sku: store.products[0].sku, qty: 2, unitPrice: total / 2, image: "" }],
    subtotal: total, discount: 0, shipping: 0, total, couponCode: "",
    notes: "", courier: { provider: "", reference: "", dispatchDate: "", trackingUrl: "" },
  };
}

describe("analytics used by Admin → Dashboard and Reports", () => {
  const orders = [
    order("a", "2026-01-02T10:00:00.000Z", 1000, "01700000001"),
    order("b", "2026-02-03T10:00:00.000Z", 2000, "01700000001"),
    order("c", "2026-02-04T10:00:00.000Z", 500, "01700000002"),
    order("d", "2026-02-05T10:00:00.000Z", 900, "01700000003", "cancelled"),
  ];

  it("summarises only non-cancelled revenue but counts every order", () => {
    const s = summary(orders);
    expect(s.revenue).toBe(3500);
    expect(s.orders).toBe(4);
    expect(s.liveOrders).toBe(3);
    expect(s.aov).toBe(Math.round(3500 / 3));
    expect(s.byStatus.cancelled).toBe(1);
    expect(s.byStatus.delivered).toBe(3);
  });

  it("builds a sales series with one bucket per period, including empty days", () => {
    const daily = salesSeries(orders, "day", new Date("2026-02-05T12:00:00.000Z"), 5);
    expect(daily).toHaveLength(5);
    expect(daily.at(-1)?.label).toBe("02-05");
    expect(daily.at(-1)?.revenue).toBe(0); // the only 5 Feb order is cancelled, so revenue is zero
    expect(daily.find((d) => d.label === "02-03")?.revenue).toBe(2000);
    expect(daily.filter((d) => d.revenue === 0).length).toBeGreaterThan(0);

    const monthly = salesSeries(orders, "month", new Date("2026-02-20T12:00:00.000Z"), 3);
    expect(monthly.map((m) => m.label)).toEqual(["2025-12", "2026-01", "2026-02"]);
    expect(monthly.at(-1)?.revenue).toBe(2500);
    expect(monthly.find((m) => m.label === "2026-01")?.revenue).toBe(1000);

    const weekly = salesSeries(orders, "week", new Date("2026-02-08T12:00:00.000Z"), 4);
    expect(weekly).toHaveLength(4);
    expect(weekly.at(-1)?.revenue).toBe(2500);
  });

  it("ranks top products and category revenue from real order lines", () => {
    const top = topProducts(orders, 5);
    expect(top[0].qty).toBe(6);
    expect(top[0].revenue).toBe(3500);
    const cats = categoryPerformance(orders, store.products, store.categories);
    expect(cats.reduce((sum, c) => sum + c.revenue, 0)).toBe(3500);
  });

  it("filters reports by inclusive date range", () => {
    const feb = filterByRange(orders, "2026-02-01", "2026-02-04");
    expect(feb.map((o) => o.id)).toEqual(["b", "c"]);
    expect(filterByRange(orders, "", "").length).toBe(4);
    expect(filterByRange(orders, "", "2026-01-31").map((o) => o.id)).toEqual(["a"]);
  });

  it("counts repeat purchases per phone number in chronological order", () => {
    const freq = orderFrequency(orders);
    expect(freq.get("a")).toEqual({ total: 2, position: 1 });
    expect(freq.get("b")).toEqual({ total: 2, position: 2 });
    expect(freq.get("c")).toEqual({ total: 1, position: 1 });
    expect(freq.get("d")).toEqual({ total: 1, position: 1 });
  });

  it("shows customer growth buckets and low stock", () => {
    const customers = [
      { id: "cu1", name: "A", phone: "1", email: "", createdAt: "2026-01-10T00:00:00.000Z" },
      { id: "cu2", name: "B", phone: "2", email: "", createdAt: "2026-02-10T00:00:00.000Z" },
    ];
    const growth = customerGrowth(customers, new Date("2026-02-20T00:00:00.000Z"), 3);
    expect(growth.map((g) => g.total)).toEqual([0, 1, 2]);
    expect(growth.at(-1)?.added).toBe(1);
    const stock = lowStock(store.products, 5);
    expect(stock.every((row) => row.stock <= 5)).toBe(true);
  });

  it("escapes CSV cells that contain quotes, commas or newlines", () => {
    expect(toCsv([["Name", "Note"], ["A, B", 'He said "hi"'], ["Plain", "x"]])).toBe('Name,Note\n"A, B","He said ""hi"""\nPlain,x');
  });
});
