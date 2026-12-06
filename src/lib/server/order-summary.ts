import type { Category, Order, OrderStatus, Product } from "@/lib/types";

/**
 * A compact, queryable copy of the fields admin screens need. The full order remains gzipped in
 * `riwa_orders.payload`; this summary lets Postgres paginate, filter and aggregate orders without
 * decompressing every row or sending order history to the browser.
 */
export interface OrderSummaryItem {
  productId: string;
  qty: number;
  unitPrice: number;
  categoryId: string;
}

export interface OrderSummary {
  status: OrderStatus;
  total: number;
  subtotal: number;
  discount: number;
  shipping: number;
  phone: string;
  name: string;
  email: string;
  zoneId: string;
  zoneLabel: string;
  note: string;
  items: OrderSummaryItem[];
}

const MAX_NAME = 160;
const MAX_EMAIL = 200;
const MAX_NOTE = 180;

function topCategory(categories: Category[], categoryId: string): Category | undefined {
  let current = categories.find((category) => category.id === categoryId);
  const seen = new Set<string>();
  while (current?.parentId && !seen.has(current.id)) {
    seen.add(current.id);
    const parent = categories.find((category) => category.id === current!.parentId);
    if (!parent) break;
    current = parent;
  }
  return current;
}

export function buildOrderSummary(order: Order, products: Product[], categories: Category[]): OrderSummary {
  const productsById = new Map(products.map((product) => [product.id, product]));
  return {
    status: order.status,
    total: order.total,
    subtotal: order.subtotal,
    discount: order.discount,
    shipping: order.shipping,
    phone: order.customer.phone,
    name: order.customer.name.slice(0, MAX_NAME),
    email: (order.customer.email || "").slice(0, MAX_EMAIL),
    zoneId: order.customer.zoneId,
    zoneLabel: order.customer.zoneLabel,
    note: (order.notes || "").slice(0, MAX_NOTE),
    items: order.items.map((item) => {
      const product = productsById.get(item.productId);
      const category = product ? topCategory(categories, product.categoryId) : undefined;
      return {
        productId: item.productId,
        qty: item.qty,
        unitPrice: item.unitPrice,
        categoryId: category?.id ?? "other",
      };
    }),
  };
}

export function parseOrderSummary(value: unknown): OrderSummary | null {
  if (!value || typeof value !== "object") return null;
  const summary = value as Partial<OrderSummary>;
  if (typeof summary.status !== "string" || typeof summary.phone !== "string") return null;
  if (!Array.isArray(summary.items)) return null;
  return summary as OrderSummary;
}
