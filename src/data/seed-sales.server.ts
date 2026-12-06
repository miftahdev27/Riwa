import type { Order, OrderStatus, RiwaData } from "@/lib/types";
import { computeTotals } from "@/lib/pricing";

// Deterministic starter sales records. These are inserted as editable database records during first setup.
const NAMES = ["Rafiq Ahmed", "Nusrat Jahan", "Tanvir Hasan", "Farhana Akter", "Imran Hossain", "Sadia Rahman", "Mahmudul Karim", "Tasnim Sultana", "Arif Chowdhury", "Mitu Islam", "Shakil Mia", "Rima Begum", "Sabbir Khan", "Anika Tabassum", "Nayeem Uddin", "Jui Das", "Habib Sarker", "Lamia Noor"];
const AREAS = ["House 12, Road 5, Dhanmondi, Dhaka", "Flat 4B, Mirpur 10, Dhaka", "Uttara Sector 7, Dhaka", "Agrabad, Chattogram", "Zindabazar, Sylhet", "Station Road, Rajshahi", "Khulna Sadar, Khulna", "Sector 11, Mirpur, Dhaka", "Bashundhara R/A, Dhaka", "Cox's Bazar Sadar"];

function random(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function seedSalesData(data: RiwaData, now = new Date()): { orders: Order[] } {
  const r = random(77);
  const day = 86_400_000;
  const customers = NAMES.map((name, i) => ({
    id: `cu-${i + 1}`,
    name,
    phone: `01${[7, 8, 9, 5, 6][i % 5]}${String(10_000_000 + Math.floor(r() * 89_999_999))}`,
    email: i % 3 === 0 ? `${name.split(" ")[0].toLowerCase()}@example.com` : "",
  }));
  const available = data.products.filter((p) => p.status === "active" && (p.variants.some((v) => v.active && v.stock > 0) || p.stock > 0));
  if (!available.length) return { orders: [] };
  const statuses: OrderStatus[] = ["delivered", "delivered", "delivered", "shipped", "processing", "confirmed", "pending", "cancelled"];
  const orders: Order[] = [];

  for (let i = 0; i < 90; i++) {
    const created = new Date(now.getTime() - Math.floor(Math.pow(r(), 1.3) * 75 * day) - Math.floor(r() * day));
    const customer = customers[Math.floor(r() * customers.length)];
    const count = 1 + Math.floor(r() * 3);
    const items = Array.from({ length: count }, () => {
      const product = available[Math.floor(r() * available.length)];
      const inStockVariants = product.variants.filter((v) => v.active && v.stock > 0);
      const variant = inStockVariants.length ? inStockVariants[Math.floor(r() * inStockVariants.length)] : null;
      const unitPrice = variant?.price ?? product.price;
      return {
        productId: product.id,
        variantId: variant?.id ?? null,
        title: product.title,
        variantLabel: variant ? Object.values(variant.options).join(" / ") : "",
        sku: variant?.sku ?? product.sku,
        unitPrice,
        qty: 1 + Math.floor(r() * 2),
        image: product.images[0]?.url ?? "",
      };
    });
    const subtotal = items.reduce((sum, item) => sum + item.unitPrice * item.qty, 0);
    const zone = data.shipping.zones[r() < 0.6 ? 0 : 1];
    const totals = computeTotals(subtotal, 0, zone.charge);
    const status = statuses[Math.floor(r() * statuses.length)];
    orders.push({
      id: `seed-order-${i + 1}`,
      orderNumber: `RW-${String(1000 + i)}`,
      createdAt: created.toISOString(),
      status,
      customer: {
        name: customer.name,
        phone: customer.phone,
        email: customer.email,
        address: AREAS[Math.floor(r() * AREAS.length)],
        zoneId: zone.id,
        zoneLabel: zone.label,
      },
      items,
      subtotal: totals.subtotal,
      discount: 0,
      shipping: totals.shipping,
      total: totals.total,
      couponCode: "",
      paymentMethod: "cod",
      notes: "",
      courier: { provider: "", reference: "", dispatchDate: "", trackingUrl: "" },
      customerId: customer.id,
    });
  }
  return { orders: orders.sort((a, b) => b.createdAt.localeCompare(a.createdAt)) };
}
