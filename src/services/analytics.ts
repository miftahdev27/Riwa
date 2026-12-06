import type { Category, Customer, Order, OrderStatus, Product } from "@/lib/types";
import { categoryPath } from "@/lib/catalog";

// Analytics are computed from persisted order records. Before the first real order, totals remain zero.
// and must never be presented as real production results.

export const countable = (o: Order) => o.status !== "cancelled";

export function summary(orders: Order[]) {
  const live = orders.filter(countable);
  const revenue = live.reduce((a, o) => a + o.total, 0);
  const byStatus = {} as Record<OrderStatus, number>;
  for (const s of ["pending", "confirmed", "processing", "shipped", "delivered", "cancelled"] as OrderStatus[]) byStatus[s] = 0;
  for (const o of orders) byStatus[o.status]++;
  return { revenue, orders: orders.length, liveOrders: live.length, aov: live.length ? Math.round(revenue / live.length) : 0, byStatus };
}

export type Period = "day" | "week" | "month";

function bucketStart(d: Date, period: Period): Date {
  const x = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  if (period === "week") x.setUTCDate(x.getUTCDate() - ((x.getUTCDay() + 6) % 7));
  if (period === "month") x.setUTCDate(1);
  return x;
}

export function salesSeries(orders: Order[], period: Period, now: Date, buckets: number) {
  const starts: Date[] = [];
  let cur = bucketStart(now, period);
  for (let i = 0; i < buckets; i++) {
    starts.unshift(new Date(cur));
    const prev = new Date(cur);
    if (period === "day") prev.setUTCDate(prev.getUTCDate() - 1);
    else if (period === "week") prev.setUTCDate(prev.getUTCDate() - 7);
    else prev.setUTCMonth(prev.getUTCMonth() - 1);
    cur = prev;
  }
  const map = new Map(starts.map((s) => [s.getTime(), { label: s.toISOString().slice(period === "month" ? 0 : 5, period === "month" ? 7 : 10), revenue: 0, orders: 0 }]));
  for (const o of orders.filter(countable)) {
    const b = bucketStart(new Date(o.createdAt), period).getTime();
    const e = map.get(b);
    if (e) { e.revenue += o.total; e.orders++; }
  }
  return starts.map((s) => map.get(s.getTime())!);
}

export function topProducts(orders: Order[], n = 5) {
  const m = new Map<string, { productId: string; title: string; qty: number; revenue: number }>();
  for (const o of orders.filter(countable)) for (const i of o.items) {
    const e = m.get(i.productId) ?? { productId: i.productId, title: i.title, qty: 0, revenue: 0 };
    e.qty += i.qty; e.revenue += i.qty * i.unitPrice; m.set(i.productId, e);
  }
  return [...m.values()].sort((a, b) => b.qty - a.qty).slice(0, n);
}

export function lowStock(products: Product[], threshold: number) {
  const out: { product: Product; sku: string; label: string; stock: number }[] = [];
  for (const p of products) {
    if (p.status === "archived") continue;
    if (p.variants.length) {
      for (const v of p.variants.filter((x) => x.active && x.stock <= threshold)) out.push({ product: p, sku: v.sku, label: Object.values(v.options).join(" / "), stock: v.stock });
    } else if (p.stock <= threshold) out.push({ product: p, sku: p.sku, label: "", stock: p.stock });
  }
  return out.sort((a, b) => a.stock - b.stock);
}

export function categoryPerformance(orders: Order[], products: Product[], categories: Category[]) {
  const m = new Map<string, { name: string; revenue: number; units: number }>();
  for (const o of orders.filter(countable)) for (const i of o.items) {
    const p = products.find((x) => x.id === i.productId);
    if (!p) continue;
    const top = categoryPath(categories, p.categoryId)[0];
    const key = top?.id ?? "other";
    const e = m.get(key) ?? { name: top?.name ?? "Other", revenue: 0, units: 0 };
    e.revenue += i.qty * i.unitPrice; e.units += i.qty; m.set(key, e);
  }
  return [...m.values()].sort((a, b) => b.revenue - a.revenue);
}

export function customerGrowth(customers: Customer[], now: Date, months = 6) {
  const out: { label: string; total: number; added: number }[] = [];
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i + 1, 1));
    const start = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 1, 1));
    out.push({
      label: start.toISOString().slice(0, 7),
      total: customers.filter((c) => new Date(c.createdAt) < d).length,
      added: customers.filter((c) => new Date(c.createdAt) >= start && new Date(c.createdAt) < d).length,
    });
  }
  return out;
}

/**
 * How many orders each phone number has placed, and where a given order sits in that
 * customer's history (1 = their first order). Used to flag repeat customers in Admin → Orders.
 */
export function orderFrequency(orders: Order[]) {
  const byPhone = new Map<string, Order[]>();
  for (const order of orders) {
    const list = byPhone.get(order.customer.phone) ?? [];
    list.push(order);
    byPhone.set(order.customer.phone, list);
  }
  const meta = new Map<string, { total: number; position: number }>();
  for (const list of byPhone.values()) {
    list.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    list.forEach((order, index) => meta.set(order.id, { total: list.length, position: index + 1 }));
  }
  return meta;
}

export function filterByRange(orders: Order[], from: string, to: string): Order[] {
  const f = from ? new Date(from + "T00:00:00Z").getTime() : -Infinity;
  const t = to ? new Date(to + "T23:59:59Z").getTime() : Infinity;
  return orders.filter((o) => { const x = new Date(o.createdAt).getTime(); return x >= f && x <= t; });
}

export function toCsv(rows: (string | number)[][]): string {
  return rows.map((r) => r.map((c) => { const s = String(c); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }).join(",")).join("\n");
}
