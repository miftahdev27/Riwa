"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { Order } from "@/lib/types";
import { useStore } from "@/state/context";
import { RichText } from "@/components/ui/RichText";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { ProductGrid } from "./ProductCard";
import { useMoney } from "./Price";
import { Invoice } from "./Invoice";
import { isPublished } from "@/lib/catalog";
import { t } from "@/lib/messages";

const Loading = () => <div className="container-x py-24 text-center text-taupe">{t.common.loading}</div>;

export function OrderConfirmation({ orderNumber }: { orderNumber: string }) {
  const { data, ready, lastOrder } = useStore();
  const [fetchedOrder, setFetchedOrder] = useState<Order | null>(null);
  const [lookupDone, setLookupDone] = useState(false);
  const localOrder = data.orders.find((o) => o.orderNumber === orderNumber) ?? (lastOrder?.orderNumber === orderNumber ? lastOrder : null);
  useEffect(() => {
    if (!ready || localOrder || fetchedOrder || lookupDone) return;
    let active = true;
    fetch(`/api/orders/${encodeURIComponent(orderNumber)}`, { cache: "no-store" })
      .then(async (response) => response.ok ? response.json() as Promise<{ order?: Order }> : null)
      .then((payload) => { if (active && payload?.order) setFetchedOrder(payload.order); })
      .catch(() => undefined)
      .finally(() => { if (active) setLookupDone(true); });
    return () => { active = false; };
  }, [ready, localOrder, fetchedOrder, lookupDone, orderNumber]);
  const order = localOrder ?? fetchedOrder;
  if (!order) {
    if (!ready || !lookupDone) return <Loading />;
    return (
      <div className="container-x py-24 text-center">
        <h1 className="text-4xl font-semibold">Order not found</h1>
        <p className="mx-auto mt-3 max-w-md text-mocha">We could not find order {orderNumber}. Please check the order number or contact RIWA support.</p>
        <Link href="/" className="btn btn-primary mt-6">Back to home</Link>
      </div>
    );
  }
  return (
    <div className="container-x max-w-3xl py-10 md:py-16">
      <div className="text-center">
        <p className="eyebrow">Thank you, {order.customer.name.split(" ")[0]}</p>
        <h1 className="mt-2 text-4xl font-semibold md:text-5xl">Order received</h1>
        <p className="mt-4 text-mocha">Your order number is</p>
        <p className="mt-1 font-display text-3xl font-semibold tracking-wider" data-testid="order-number">{order.orderNumber}</p>
        <p className="mx-auto mt-4 max-w-lg text-sm text-mocha">Please keep this number for reference. You will pay in cash on delivery.{order.customer.email ? ` If courier details are added to your order, they may be emailed to ${order.customer.email}.` : ""}</p>
        <p className="mx-auto mt-2 max-w-lg text-xs text-taupe">{t.checkout.orderNote}</p>
      </div>
      <Invoice order={order} settings={data.settings} />
      <div className="mt-8 text-center"><Link href="/" className="btn btn-primary">{t.common.continueShopping}</Link></div>
    </div>
  );
}

export function WishlistView() {
  const { data, wishlist, ready } = useStore();
  if (!ready) return <Loading />;
  const items = wishlist.map((id) => data.products.find((p) => p.id === id)).filter((p): p is NonNullable<typeof p> => !!p && isPublished(p));
  return (
    <div className="container-x py-8 md:py-12">
      <h1 className="text-4xl font-semibold md:text-5xl">Wishlist</h1>
      <p className="mt-2 text-sm text-taupe">Saved in this browser. No account needed.</p>
      <div className="mt-8">
        {items.length === 0 ? (
          <div className="rounded-card border border-dashed border-beige py-20 text-center"><p>Your wishlist is empty.</p><Link href="/search" className="btn btn-primary mt-5">Browse products</Link></div>
        ) : <ProductGrid products={items} />}
      </div>
    </div>
  );
}

export function AccountView() {
  const { data, orderNumbers, anonymousId, ready, lastOrder } = useStore();
  const money = useMoney();
  if (!ready) return <Loading />;
  const mine = lastOrder && orderNumbers.includes(lastOrder.orderNumber) ? [lastOrder] : [];
  return (
    <div className="container-x max-w-3xl py-8 md:py-12">
      <h1 className="text-4xl font-semibold md:text-5xl">Account</h1>
      <p className="mt-3 text-mocha">You do not need an account to shop. Your cart and wishlist stay in this browser{anonymousId ? " under a random, non-identifying ID" : ""}.</p>
      {data.settings.accountEnabled ? (
        <p className="mt-4 text-mocha">Customer accounts are not available in this version. <Link className="underline" href="/account/orders">View orders</Link></p>
      ) : (
        <p className="mt-4 text-sm text-taupe">Customer accounts are not enabled for this store.</p>
      )}
      <h2 className="mt-10 text-2xl font-semibold">Latest order</h2>
      {mine.length === 0 ? <p className="mt-3 text-mocha">No orders yet.</p> : (
        <ul className="mt-4 divide-y divide-sand rounded-card border border-sand bg-ivory">
          {mine.map((o) => (
            <li key={o.id} className="flex flex-wrap items-center justify-between gap-2 p-4 text-sm">
              <Link href={`/order-confirmation/${o.orderNumber}`} className="font-semibold underline underline-offset-4">{o.orderNumber}</Link>
              <span className="text-taupe">{new Date(o.createdAt).toLocaleDateString("en-GB")}</span><span className="capitalize">{o.status}</span><span className="font-medium">{money(o.total)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function AccountOrdersView() {
  const { data, ready } = useStore();
  if (!ready) return <Loading />;
  if (!data.settings.accountEnabled) {
    return (
      <div className="container-x py-24 text-center">
        <h1 className="text-4xl font-semibold">Accounts are not enabled</h1>
        <p className="mt-2 text-mocha">Customer accounts are optional; recent order confirmation is available immediately after checkout.</p>
        <Link href="/account" className="btn btn-primary mt-6">Go to account</Link>
      </div>
    );
  }
  return <AccountView />;
}

export function CmsPageView({ slug }: { slug: string }) {
  const { data, ready } = useStore();
  const page = data.pages.find((p) => p.slug === slug && p.status === "published");
  const s = data.settings;
  if (!page) {
    if (!ready) return <Loading />;
    return <div className="container-x py-24 text-center"><h1 className="text-4xl font-semibold">Page not found</h1><Link href="/" className="btn btn-primary mt-6">Back to home</Link></div>;
  }
  return (
    <div className="container-x max-w-3xl py-8 md:py-14">
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: page.title }]} />
      <h1 className="mt-4 text-4xl font-semibold md:text-5xl">{page.title}</h1>
      <RichText body={page.body} className="mt-8" />
      {slug === "contact" && (
        <dl className="card mt-10 grid gap-5 p-6 text-sm sm:grid-cols-2">
          {s.supportPhone && <div><dt className="font-semibold">Phone</dt><dd><a className="underline" href={`tel:${s.supportPhone.replace(/\s/g, "")}`}>{s.supportPhone}</a></dd></div>}
          {s.supportEmail && <div><dt className="font-semibold">Email</dt><dd><a className="underline" href={`mailto:${s.supportEmail}`}>{s.supportEmail}</a></dd></div>}
          {s.whatsapp && <div><dt className="font-semibold">WhatsApp</dt><dd><a className="underline" href={`https://wa.me/${s.whatsapp.replace(/\D/g, "")}`} target="_blank" rel="noopener noreferrer">{s.whatsapp}</a></dd></div>}
          {s.address && <div><dt className="font-semibold">Address</dt><dd className="prose-copy">{s.address}</dd></div>}
        </dl>
      )}
    </div>
  );
}
