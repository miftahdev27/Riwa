import { z } from "zod";
import type { CartLine } from "@/lib/types";

const cartSchema = z.array(z.object({ productId: z.string(), variantId: z.string().nullable(), qty: z.number().int().min(1) }));

export class LocalGuestStorage {
  private get<T>(key: string, fallback: T, schema?: z.ZodType<T>): T {
    try {
      const raw = window.localStorage.getItem(key);
      if (!raw) return fallback;
      const value = JSON.parse(raw);
      if (schema) { const parsed = schema.safeParse(value); return parsed.success ? parsed.data : fallback; }
      return value as T;
    } catch { return fallback; }
  }
  private set(key: string, value: unknown) { try { window.localStorage.setItem(key, JSON.stringify(value)); } catch { /* Browser storage is optional. */ } }
  getAnonymousId(): string {
    let id = this.get<string>("riwa.anon.v1", "");
    if (!id) { id = `anon-${Array.from(crypto.getRandomValues(new Uint8Array(12))).map((b) => b.toString(16).padStart(2, "0")).join("")}`; this.set("riwa.anon.v1", id); }
    return id;
  }
  getCart(): CartLine[] { return this.get<CartLine[]>("riwa.cart.v1", [], cartSchema as unknown as z.ZodType<CartLine[]>); }
  setCart(lines: CartLine[]) { this.set("riwa.cart.v1", lines); }
  getWishlist(): string[] { return this.get<string[]>("riwa.wishlist.v1", [], z.array(z.string())); }
  setWishlist(ids: string[]) { this.set("riwa.wishlist.v1", ids); }
  getLastOrderNumbers(): string[] { return this.get<string[]>("riwa.orders.v1", [], z.array(z.string())); }
  rememberOrder(orderNumber: string) { this.set("riwa.orders.v1", [orderNumber, ...this.getLastOrderNumbers()].slice(0, 20)); }
  /**
   * An order note can be started on a product page and finished at checkout, so it is kept in this
   * browser tab until the order is placed. 500 characters mirrors the checkout/server limit.
   */
  getOrderNote(): string { return this.get<string>("riwa.note.v1", "", z.string().max(500)); }
  setOrderNote(note: string) { this.set("riwa.note.v1", note.slice(0, 500)); }
  clearOrderNote() { try { window.localStorage.removeItem("riwa.note.v1"); } catch { /* Browser storage is optional. */ } }
}
