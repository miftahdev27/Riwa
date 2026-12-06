"use client";
import Link from "next/link";
import { useStore } from "@/state/context";
import { subtotalOf } from "@/lib/pricing";
import { Img } from "@/components/ui/Img";
import { MinusIcon, PlusIcon, TrashIcon } from "@/components/ui/icons";
import { Modal } from "@/components/ui/Modal";
import { useMoney } from "./Price";
import { t } from "@/lib/messages";

export function CartDrawer() {
  const { cartOpen, closeCart, resolved, setQty, removeLine, cartCount } = useStore();
  const money = useMoney();
  const subtotal = subtotalOf(resolved);
  const blocked = resolved.some((l) => l.issue === "unavailable" || l.issue === "soldout");

  return (
    <Modal open={cartOpen} onClose={closeCart} title={`${t.cart.title}${cartCount ? ` (${cartCount})` : ""}`} variant="right">
      {!resolved.length ? (
        <div className="flex flex-1 flex-col items-center justify-center py-14 text-center">
          <p className="text-mocha">{t.cart.empty}</p>
          <Link href="/search" onClick={closeCart} className="btn btn-primary mt-5">{t.common.continueShopping}</Link>
        </div>
      ) : (
        <div className="flex flex-1 flex-col">
          <ul className="-mx-1 flex-1 divide-y divide-sand">
            {resolved.map((l) => (
              <li key={l.key} className="flex gap-3 py-4">
                <Link href={`/product/${l.product.slug}`} onClick={closeCart} className="relative aspect-[4/5] w-16 shrink-0 overflow-hidden rounded-[8px] bg-sand">
                  <Img src={l.image} alt={l.product.title} sizes="64px" />
                </Link>
                <div className="flex min-w-0 flex-1 flex-col">
                  <div className="flex justify-between gap-2">
                    <div className="min-w-0">
                      <Link href={`/product/${l.product.slug}`} onClick={closeCart} className="line-clamp-2 text-[0.82rem] font-medium leading-snug hover:underline">{l.product.title}</Link>
                      {l.label && <p className="mt-0.5 text-[0.7rem] text-taupe">{l.label}</p>}
                      <p className="mt-0.5 text-[0.7rem] text-taupe">{money(l.unitPrice)} each</p>
                    </div>
                    <p className="shrink-0 text-[0.82rem] font-semibold">{l.issue === "unavailable" || l.issue === "soldout" ? "—" : money(l.lineTotal)}</p>
                  </div>
                  {l.issue && <p role="alert" className="mt-1 text-[0.7rem] text-sale">{l.issue === "unavailable" ? t.cart.unavailable : l.issue === "soldout" ? t.cart.soldOutLine : t.cart.reduced}</p>}
                  <div className="mt-auto flex items-center justify-between pt-2">
                    <div className="inline-flex items-center rounded-full border border-beige bg-ivory">
                      <button type="button" className="grid size-8 place-items-center rounded-full" aria-label={`Decrease quantity of ${l.product.title}`} onClick={() => setQty(l.key, l.qty - 1)}><MinusIcon width={14} height={14} /></button>
                      <output className="w-6 text-center text-xs font-medium">{l.qty}</output>
                      <button type="button" className="grid size-8 place-items-center rounded-full disabled:opacity-40" aria-label={`Increase quantity of ${l.product.title}`} disabled={l.qty >= l.stock} onClick={() => setQty(l.key, l.qty + 1)}><PlusIcon width={14} height={14} /></button>
                    </div>
                    <button type="button" className="grid size-8 place-items-center rounded-full text-taupe transition hover:bg-sand hover:text-sale" aria-label={`Remove ${l.product.title} from cart`} onClick={() => removeLine(l.key)}><TrashIcon width={16} height={16} /></button>
                  </div>
                </div>
              </li>
            ))}
          </ul>

          <div className="sticky bottom-0 -mx-5 -mb-5 mt-auto border-t border-sand bg-ivory px-5 pt-4 pb-5">
            <div className="flex items-baseline justify-between text-sm"><span>{t.cart.subtotal}</span><span className="text-base font-semibold">{money(subtotal)}</span></div>
            <p className="mt-0.5 text-[0.68rem] text-taupe">{t.cart.deliveryAtCheckout}</p>
            {blocked
              ? <button type="button" className="btn btn-primary mt-3 w-full" disabled>{t.cart.checkout}</button>
              : <Link href="/checkout" onClick={closeCart} className="btn btn-primary mt-3 w-full">{t.cart.checkout}</Link>}
            <Link href="/cart" onClick={closeCart} className="mt-2 block text-center text-xs font-semibold underline underline-offset-4">{t.cart.viewCart}</Link>
          </div>
        </div>
      )}
    </Modal>
  );
}
