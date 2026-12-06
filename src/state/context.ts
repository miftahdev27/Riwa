"use client";
import { createContext, useContext } from "react";
import type { CartLine, Order, RiwaData } from "@/lib/types";
import type { ResolvedLine } from "@/lib/pricing";
import type { BuildOrderResult } from "@/services/orders";

export interface StoreCtx {
  data: RiwaData;
  ready: boolean;
  cart: CartLine[];
  resolved: ResolvedLine[];
  cartCount: number;
  wishlist: string[];
  anonymousId: string;
  addToCart: (productId: string, variantId: string | null, qty: number) => { ok: boolean; message: string };
  setQty: (key: string, qty: number) => void;
  removeLine: (key: string) => void;
  clearCart: () => void;
  toggleWishlist: (productId: string) => void;
  update: <K extends keyof RiwaData>(key: K, value: RiwaData[K]) => Promise<boolean>;
  placeOrder: (input: unknown) => Promise<BuildOrderResult>;
  openQuickAdd: (productId: string, intent?: "add" | "buy") => void;
  cartOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
  toast: (message: string, link?: { href: string; label: string }) => void;
  orderNumbers: string[];
  lastOrder: Order | null;
  /** Optional note started on a product page and carried into checkout. */
  orderNote: string;
  setOrderNote: (note: string) => void;
}

export const StoreContext = createContext<StoreCtx | null>(null);

export function useStore(): StoreCtx {
  const c = useContext(StoreContext);
  if (!c) throw new Error("useStore must be used inside <StoreProvider>");
  return c;
}
