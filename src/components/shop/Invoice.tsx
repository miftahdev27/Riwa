"use client";
import type { Order, StoreSettings } from "@/lib/types";
import { Logo } from "@/components/brand/Logo";
import { useMoney } from "./Price";

/**
 * Printable customer invoice. It is generated from the order record itself, so the customer sees the
 * same totals, address and note that the Owner sees in the admin. The browser's print dialog provides
 * "Save as PDF" without adding a paid PDF service or a large client library.
 */
export function Invoice({ order, settings }: { order: Order; settings: StoreSettings }) {
  const money = useMoney();
  const issued = new Date(order.createdAt).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
  const wordmark = settings.logoTextMode === "image" && settings.logoTextImage ? settings.logoTextImage : "";

  return (
    <section className="invoice card mt-10 overflow-hidden" aria-label={`Invoice ${order.orderNumber}`}>
      <div className="flex flex-wrap items-start justify-between gap-6 border-b border-sand p-6 sm:p-8">
        <div className="min-w-0">
          <Logo name={settings.storeName} image={settings.logoImage} textImage={wordmark} />
          <address className="mt-3 max-w-xs not-italic text-sm leading-relaxed text-mocha">
            {settings.address && <>{settings.address}<br /></>}
            {settings.supportPhone && <>{settings.supportPhone}<br /></>}
            {settings.supportEmail && <>{settings.supportEmail}</>}
          </address>
        </div>
        <div className="text-left sm:text-right">
          <p className="eyebrow">Invoice</p>
          <p className="mt-1 font-display text-2xl font-semibold tracking-wide">{order.orderNumber}</p>
          <p className="mt-1 text-sm text-mocha">Issued {issued}</p>
          <p className="mt-1 text-xs text-taupe">Payment: Cash on Delivery</p>
        </div>
      </div>

      <div className="grid gap-6 border-b border-sand p-6 text-sm sm:grid-cols-2 sm:p-8">
        <div>
          <p className="eyebrow mb-2">Billed to</p>
          <p className="font-semibold">{order.customer.name}</p>
          <p className="text-mocha">{order.customer.phone}</p>
          {order.customer.email && <p className="break-all text-mocha">{order.customer.email}</p>}
        </div>
        <div>
          <p className="eyebrow mb-2">Deliver to</p>
          <address className="not-italic leading-relaxed text-mocha">{order.customer.address}</address>
          <p className="mt-1 text-mocha">{order.customer.zoneLabel}</p>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[280px] text-sm sm:min-w-[560px]">
          <thead>
            <tr className="border-b border-sand text-left text-xs uppercase tracking-[0.12em] text-taupe">
              <th scope="col" className="px-4 py-3 font-semibold sm:px-8">Item</th>
              <th scope="col" className="px-3 py-3 text-center font-semibold">Qty</th>
              <th scope="col" className="hidden px-3 py-3 text-right font-semibold sm:table-cell">Unit price</th>
              <th scope="col" className="px-4 py-3 text-right font-semibold sm:px-8">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-sand">
            {order.items.map((item, index) => (
              <tr key={`${item.productId}-${item.variantId ?? "base"}-${index}`} className="invoice-break">
                <td className="px-4 py-3 sm:px-8">
                  <span className="block font-medium">{item.title}</span>
                  <span className="block text-xs text-taupe">
                    {[item.variantLabel, item.sku].filter(Boolean).join(" · ")}
                  </span>
                </td>
                <td className="px-3 py-3 text-center">{item.qty}</td>
                <td className="hidden px-3 py-3 text-right sm:table-cell">{money(item.unitPrice)}</td>
                <td className="px-4 py-3 text-right font-medium sm:px-8">{money(item.unitPrice * item.qty)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="grid gap-6 border-t border-sand p-6 sm:grid-cols-[1fr_280px] sm:p-8">
        <div className="space-y-3 text-sm">
          {order.notes && (
            <div>
              <p className="eyebrow mb-1">Order note</p>
              <p className="whitespace-pre-wrap text-mocha">{order.notes}</p>
            </div>
          )}
          {order.couponCode && <p className="text-xs text-taupe">Coupon applied: {order.couponCode}</p>}
          <p className="max-w-md text-xs leading-relaxed text-taupe">
            This invoice is generated from the order recorded at checkout. Please keep it for your records. Payment is due in cash when the order is delivered.
          </p>
        </div>
        <dl className="space-y-2 text-sm">
          <div className="flex justify-between gap-4">
            <dt className="text-mocha">Subtotal</dt>
            <dd>{money(order.subtotal)}</dd>
          </div>
          {order.discount > 0 && (
            <div className="flex justify-between gap-4 text-ok">
              <dt>Discount{order.couponCode ? ` (${order.couponCode})` : ""}</dt>
              <dd>−{money(order.discount)}</dd>
            </div>
          )}
          <div className="flex justify-between gap-4">
            <dt className="text-mocha">Delivery ({order.customer.zoneLabel})</dt>
            <dd>{order.shipping ? money(order.shipping) : "Free"}</dd>
          </div>
          <div className="flex justify-between gap-4 border-t border-sand pt-2 text-base font-semibold">
            <dt>Total</dt>
            <dd>{money(order.total)}</dd>
          </div>
        </dl>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-sand bg-sand/40 p-4 sm:px-8">
        <p className="text-xs text-taupe">Thank you for shopping with {settings.storeName}.</p>
        <button type="button" className="btn btn-primary btn-sm print-hide" onClick={() => window.print()}>
          Print / Save as PDF
        </button>
      </div>
    </section>
  );
}
