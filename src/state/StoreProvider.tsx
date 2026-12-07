"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { CartLine, Order, RiwaData } from "@/lib/types";
import { seedData } from "@/data/seed";
import { LocalGuestStorage } from "@/repo/guest";
import { addLine, cartCount, removeLine as removeLineFn, setLineQty } from "@/lib/cart";
import { resolveCart } from "@/lib/pricing";
import type { BuildOrderResult } from "@/services/orders";
import { QuickAddDialog } from "@/components/shop/QuickAdd";
import { CartDrawer } from "@/components/shop/CartDrawer";
import { StoreContext, type StoreCtx } from "./context";
import { trackMetaEvent } from "@/lib/meta-pixel";
import { variantPrice } from "@/lib/catalog";

const guest = new LocalGuestStorage();

export function StoreProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const isAdmin = pathname.startsWith("/admin");
  const [data, setData] = useState<RiwaData>(seedData);
  const [ready, setReady] = useState(false);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [wishlist, setWishlist] = useState<string[]>([]);
  const [anonymousId, setAnon] = useState("");
  const [orderNumbers, setOrderNumbers] = useState<string[]>([]);
  const [lastOrder, setLastOrder] = useState<Order | null>(null);
  const [orderNote, setOrderNoteValue] = useState("");
  const [quick, setQuick] = useState<{ id: string; intent: "add" | "buy" } | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const openCart = useCallback(() => setCartOpen(true), []);
  const closeCart = useCallback(() => setCartOpen(false), []);
  const [toastState, setToast] = useState<{ id: number; message: string; link?: { href: string; label: string } } | null>(null);
  const cartRef = useRef<CartLine[]>([]);
  const dataRef = useRef<RiwaData>(data);
  // Catalogue version last downloaded, so a returning tab can check a ~30-byte endpoint
  // instead of downloading the whole catalogue again.
  const versionRef = useRef<string | null>(null);
  // Which catalogue (storefront vs admin) the current `data` belongs to.
  const loadedScope = useRef<"public" | "admin" | null>(null);
  // Returning from Admin can start two catalogue reads (the path change and the refresh event).
  // Only the newest read may apply its result, so an older cached response cannot overwrite it.
  const loadSeq = useRef(0);
  useEffect(() => { dataRef.current = data; }, [data]);

  /** Current catalogue version, cheap enough to ask before every storefront read. */
  const readPublicVersion = useCallback(async (): Promise<string | null> => {
    try {
      const response = await fetch("/api/store/version", { cache: "no-store" });
      if (!response.ok) return null;
      const body = await response.json() as { version?: string | null };
      return typeof body.version === "string" && body.version ? body.version : null;
    } catch { return null; }
  }, []);

  const loadStore = useCallback(async (force = false, knownVersion?: string) => {
    const scope = isAdmin ? "admin" : "public";
    // Switching between the storefront and the admin panel swaps which catalogue is in memory.
    // Hide the old one (seed data, or the admin copy with drafts) until the new one has arrived.
    if (loadedScope.current !== scope) {
      loadedScope.current = scope;
      setReady(false);
    }
    const seq = ++loadSeq.current;
    try {
      // The public catalogue is addressed by its state version, so a cached copy can never be
      // older than the version the visitor just asked about: every owner save bumps the version
      // and therefore the URL. This removes the stale "saved but not visible" window the plain
      // /api/store CDN cache used to have. Admin data always bypasses caches.
      let url: string;
      if (isAdmin) {
        url = "/api/admin/store?scope=catalogue";
      } else {
        const version = knownVersion ?? (await readPublicVersion());
        if (version) versionRef.current = version;
        url = version
          ? `/api/store?v=${encodeURIComponent(version)}`
          : force
            ? `/api/store?refresh=${Date.now()}`
            : "/api/store";
      }
      const response = await fetch(url, isAdmin ? { cache: "no-store" } : undefined);
      if (!response.ok) {
        if (isAdmin && response.status === 401) {
          // The owner cookie expired: let the admin shell show the sign-in form instead of a stuck page.
          window.dispatchEvent(new Event("riwa-admin-unauthorized"));
          return;
        }
        throw new Error((await response.json().catch(() => ({}))).error || "Store data could not be loaded.");
      }
      const next = await response.json() as RiwaData;
      // A newer load has started; ignore this older response so it cannot restore a stale catalogue.
      if (seq !== loadSeq.current) return;
      if (!isAdmin && !versionRef.current) {
        const match = /store-(\d+)/.exec(response.headers.get("etag") ?? "");
        if (match) versionRef.current = match[1];
      }
      dataRef.current = next;
      setData(next);
    } catch (error) {
      // Keep the storefront renderable before the Owner adds DATABASE_URL; no writes fall back to browser storage.
      if (seq === loadSeq.current && !isAdmin) setData(seedData());
      console.error("RIWA store load failed:", error);
    } finally {
      if (seq === loadSeq.current) setReady(true);
    }
  }, [isAdmin, readPublicVersion]);

  /* Guest state lives in localStorage, which only exists in the browser. Reading it after mount is
     deliberate: the server renders an empty cart and the browser then hydrates the saved one. */
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    const c = guest.getCart();
    cartRef.current = c;
    setCart(c);
    setWishlist(guest.getWishlist());
    setAnon(guest.getAnonymousId());
    setOrderNumbers(guest.getLastOrderNumbers());
    setOrderNoteValue(guest.getOrderNote());
    void loadStore();
  }, [loadStore]);
  /* eslint-enable react-hooks/set-state-in-effect */

  useEffect(() => {
    // Only fired when returning from the admin panel (see the path effect below), so this is a
    // deliberate re-read rather than a download on every storefront navigation.
    const refresh = () => { void loadStore(true); };
    window.addEventListener("riwa-store-refresh", refresh);
    return () => window.removeEventListener("riwa-store-refresh", refresh);
  }, [loadStore]);

  // Owner edits must show up without repeated manual reloads. Checking the version first keeps this
  // cheap: a tab switch costs one tiny request, and the catalogue is re-downloaded only when it changed.
  const refreshIfChanged = useCallback(async () => {
    if (isAdmin) { void loadStore(); return; }
    try {
      const response = await fetch("/api/store/version", { cache: "no-store" });
      if (!response.ok) { void loadStore(); return; }
      const { version } = await response.json() as { version?: string | null };
      if (!version) { void loadStore(true); return; }
      if (version !== versionRef.current) void loadStore(true, version);
    } catch {
      // Offline or blocked request: keep the catalogue already on screen.
    }
  }, [isAdmin, loadStore]);

  useEffect(() => {
    const refresh = () => { if (document.visibilityState === "visible") void refreshIfChanged(); };
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => { window.removeEventListener("focus", refresh); document.removeEventListener("visibilitychange", refresh); };
  }, [refreshIfChanged]);

  // Re-read the catalogue only when the visitor comes *back from the admin panel*. Normal page
  // navigation reuses the catalogue already in memory, so browsing the shop is not a download per click.
  const previousPath = useRef(pathname);
  useEffect(() => {
    const cameFromAdmin = previousPath.current.startsWith("/admin");
    previousPath.current = pathname;
    if (cameFromAdmin && !isAdmin) window.dispatchEvent(new Event("riwa-store-refresh"));
  }, [pathname, isAdmin]);

  useEffect(() => {
    if (!toastState) return;
    const id = setTimeout(() => setToast(null), 4200);
    return () => clearTimeout(id);
  }, [toastState]);

  const toast = useCallback((message: string, link?: { href: string; label: string }) => setToast({ id: Date.now(), message, link }), []);
  const commitCart = useCallback((next: CartLine[]) => { cartRef.current = next; setCart(next); guest.setCart(next); }, []);

  const addToCart: StoreCtx["addToCart"] = useCallback((productId, variantId, qty) => {
    const product = dataRef.current.products.find((x) => x.id === productId);
    if (!product) return { ok: false, message: "Product not found." };
    const variant = variantId ? product.variants.find((x) => x.id === variantId) : null;
    if (product.variants.length && !variant) return { ok: false, message: "Please choose your options first." };
    const stock = variant ? (variant.active ? variant.stock : 0) : product.stock;
    const existing = cartRef.current.find((line) => line.productId === productId && line.variantId === variantId)?.qty ?? 0;
    if (stock <= existing || stock <= 0) return { ok: false, message: stock <= 0 ? "This item is sold out." : `You already have all ${stock} available in your cart.` };
    commitCart(addLine(cartRef.current, { productId, variantId, qty }, stock));
    trackMetaEvent("AddToCart", {
      content_ids: [product.id], content_type: "product", currency: dataRef.current.settings.currencyCode || "BDT",
      value: variant ? variantPrice(product, variant) * qty : product.price * qty, num_items: qty,
    });
    return { ok: true, message: "Added to cart" };
  }, [commitCart]);

  const setQty: StoreCtx["setQty"] = useCallback((key, qty) => {
    const line = cartRef.current.find((item) => `${item.productId}::${item.variantId ?? "-"}` === key);
    if (!line) return;
    const product = dataRef.current.products.find((item) => item.id === line.productId);
    const variant = line.variantId ? product?.variants.find((item) => item.id === line.variantId) : null;
    const stock = variant ? variant.stock : product?.stock ?? 1;
    commitCart(setLineQty(cartRef.current, key, qty, stock));
  }, [commitCart]);

  const removeLine = useCallback((key: string) => commitCart(removeLineFn(cartRef.current, key)), [commitCart]);
  const clearCart = useCallback(() => commitCart([]), [commitCart]);

  const toggleWishlist = useCallback((id: string) => {
    setWishlist((current) => {
      const next = current.includes(id) ? current.filter((item) => item !== id) : [...current, id];
      guest.setWishlist(next);
      return next;
    });
  }, []);

  const setOrderNote = useCallback((note: string) => {
    const next = note.slice(0, 500);
    setOrderNoteValue(next);
    guest.setOrderNote(next);
  }, []);

  // Saves run one after another. Two quick edits used to race: the slower response could arrive last
  // and write its older copy of the catalogue, which looked like "the change was not saved".
  const saveChain = useRef<Promise<unknown>>(Promise.resolve());
  const update: StoreCtx["update"] = useCallback((key, value) => {
    const task = saveChain.current.then(async () => {
      try {
        const response = await fetch("/api/admin/store", {
          method: "PUT", headers: { "content-type": "application/json" },
          body: JSON.stringify({ key, value }),
        });
        const result = await response.json().catch(() => null) as { error?: string } | null;
        if (response.status === 401) {
          window.dispatchEvent(new Event("riwa-admin-unauthorized"));
          throw new Error("Your session expired. Please sign in again.");
        }
        if (!response.ok) throw new Error(result?.error || `Could not save changes (HTTP ${response.status}).`);
        const next = { ...dataRef.current, [key]: value } as RiwaData;
        dataRef.current = next;
        setData(next);
        return true;
      } catch (error) {
        toast(error instanceof Error ? error.message : "Could not save changes.");
        return false;
      }
    });
    saveChain.current = task.then(() => undefined, () => undefined);
    return task;
  }, [toast]);

  const placeOrder: StoreCtx["placeOrder"] = useCallback(async (input) => {
    try {
      const response = await fetch("/api/orders", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ cart: cartRef.current, input }),
      });
      const payload = await response.json() as { ok?: boolean; order?: import("@/lib/types").Order; error?: string; fields?: Record<string, string> };
      if (!response.ok || !payload.order) return { ok: false, error: payload.error || "Your order could not be placed.", fields: payload.fields };
      const order = payload.order;
      setLastOrder(order);
      guest.rememberOrder(order.orderNumber);
      setOrderNumbers(guest.getLastOrderNumbers());
      // The note now lives on the order, so the next order starts with a clean note.
      guest.clearOrderNote();
      setOrderNoteValue("");
      commitCart([]);
      trackMetaEvent("Purchase", {
        content_ids: order.items.map((item) => item.productId), content_type: "product", currency: dataRef.current.settings.currencyCode || "BDT",
        value: order.total, num_items: order.items.reduce((sum, item) => sum + item.qty, 0),
      }, order.id);
      // Stock and coupon usage changed: bypass any cached catalogue for this one refresh.
      void loadStore(true);
      return { ok: true, order };
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : "The order could not be placed. Please try again." };
    }
  }, [commitCart, loadStore]);

  const resolved = useMemo(() => resolveCart(cart, data.products, data.attributes), [cart, data.products, data.attributes]);
  const count = useMemo(() => cartCount(cart), [cart]);

  const value: StoreCtx = {
    data, ready, cart, resolved, cartCount: count, wishlist, anonymousId, addToCart, setQty, removeLine, clearCart, toggleWishlist,
    update, placeOrder, openQuickAdd: (productId, intent = "add") => setQuick({ id: productId, intent }), cartOpen, openCart, closeCart,
    toast, orderNumbers, lastOrder, orderNote, setOrderNote,
  };

  const quickProduct = quick ? data.products.find((product) => product.id === quick.id) ?? null : null;

  // The initial state is the design seed. Rendering it would flash demo products and photos before
  // the real catalogue arrives, so the storefront waits for the first read (the admin panel already
  // gates each screen on `ready`). Reaching here without data would mean showing the wrong shop.
  if (!isAdmin && !ready) return <StoreBoot />;

  return (
    <StoreContext.Provider value={value}>
      {children}
      <QuickAddDialog product={quickProduct} intent={quick?.intent ?? "add"} onClose={() => setQuick(null)} />
      <CartDrawer />
      <div aria-live="polite" role="status" className="pointer-events-none fixed inset-x-0 bottom-24 z-[100] flex justify-center px-4 lg:bottom-6">
        {toastState && (
          <div key={toastState.id} className="pointer-events-auto flex items-center gap-4 rounded-ctl bg-espresso px-4 py-3 text-sm text-cream shadow-xl">
            <span>{toastState.message}</span>
            {toastState.link && <Link href={toastState.link.href} className="font-semibold text-beige underline underline-offset-2">{toastState.link.label}</Link>}
          </div>
        )}
      </div>
    </StoreContext.Provider>
  );
}

/** Neutral first paint for the storefront: no demo products, no placeholder photos, no layout jump. */
function StoreBoot() {
  return (
    <div role="status" aria-busy="true" aria-label="Loading store" className="min-h-screen bg-cream">
      <div className="container-x py-6">
        <div className="h-7 w-24 animate-pulse rounded-full bg-sand" />
        <div className="mt-6 h-[46vw] max-h-[420px] min-h-56 animate-pulse rounded-card bg-sand" />
        <div className="mt-5 grid grid-cols-2 gap-4 md:grid-cols-4">
          {[0, 1, 2, 3].map((i) => <div key={i} className="aspect-[3/4] animate-pulse rounded-card bg-sand" />)}
        </div>
      </div>
    </div>
  );
}
