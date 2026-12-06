"use client";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useStore } from "@/state/context";
import { useCouponCode, useTotals } from "@/state/useTotals";
import { Img } from "@/components/ui/Img";
import { MinusIcon, PlusIcon, TrashIcon } from "@/components/ui/icons";
import { useMoney } from "./Price";
import { t } from "@/lib/messages";

export function CartView() {
  const { resolved, setQty, removeLine, ready } = useStore();
  const money = useMoney();
  const [code, setCode] = useCouponCode();
  const [input, setInput] = useState("");
  const [msg, setMsg] = useState("");
  const { subtotal, coupon, discount, totals } = useTotals(code, null);
  const blocked = resolved.some((l) => l.issue === "unavailable" || l.issue === "soldout");

  function apply(e: FormEvent) {
    e.preventDefault();
    setMsg("");
    const v = input.trim();
    if (!v) { setMsg("Enter a coupon code."); return; }
    setCode(v); setInput("");
  }

  if (!ready) return <div className="container-x py-24 text-center text-taupe">{t.common.loading}</div>;
  if (!resolved.length) {
    return (
      <div className="container-x py-24 text-center">
        <h1 className="text-4xl font-semibold">{t.cart.title}</h1>
        <p className="mt-3 text-mocha">{t.cart.empty}</p>
        <Link href="/search" className="btn btn-primary mt-6">{t.common.continueShopping}</Link>
      </div>
    );
  }

  return (
    <div className="container-x py-8 md:py-12">
      <h1 className="text-4xl font-semibold md:text-5xl">{t.cart.title}</h1>
      <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_380px]">
        <ul className="divide-y divide-sand border-y border-sand">
          {resolved.map((l) => (
            <li key={l.key} className="flex gap-4 py-5">
              <Link href={`/product/${l.product.slug}`} className="relative aspect-[4/5] w-24 shrink-0 overflow-hidden rounded-card bg-sand md:w-28"><Img src={l.image} alt={l.product.title} sizes="112px" /></Link>
              <div className="flex min-w-0 flex-1 flex-col">
                <div className="flex justify-between gap-3">
                  <div className="min-w-0">
                    <Link href={`/product/${l.product.slug}`} className="font-medium hover:underline">{l.product.title}</Link>
                    {l.label && <p className="text-sm text-taupe">{l.label}</p>}
                    <p className="text-sm text-taupe">{money(l.unitPrice)} each</p>
                  </div>
                  <p className="font-semibold">{l.issue === "unavailable" || l.issue === "soldout" ? "—" : money(l.lineTotal)}</p>
                </div>
                {l.issue && <p role="alert" className="mt-1 text-sm text-sale">{l.issue === "unavailable" ? t.cart.unavailable : l.issue === "soldout" ? t.cart.soldOutLine : t.cart.reduced}</p>}
                <div className="mt-auto flex items-center justify-between pt-3">
                  <div className="inline-flex items-center rounded-ctl border border-beige bg-ivory">
                    <button type="button" className="grid size-11 place-items-center" aria-label={`Decrease quantity of ${l.product.title}`} onClick={() => setQty(l.key, l.qty - 1)}><MinusIcon /></button>
                    <output className="w-9 text-center text-sm font-medium">{l.qty}</output>
                    <button type="button" className="grid size-11 place-items-center disabled:opacity-40" aria-label={`Increase quantity of ${l.product.title}`} disabled={l.qty >= l.stock} onClick={() => setQty(l.key, l.qty + 1)}><PlusIcon /></button>
                  </div>
                  <button type="button" className="inline-flex min-h-11 items-center gap-1.5 px-2 text-sm text-mocha hover:text-sale" onClick={() => removeLine(l.key)}><TrashIcon /> {`Remove`}<span className="sr-only"> {l.product.title}</span></button>
                </div>
              </div>
            </li>
          ))}
        </ul>

        <aside className="card h-fit space-y-5 p-6 lg:sticky lg:top-28" aria-label="Order summary">
          <h2 className="font-display text-2xl font-semibold">{t.checkout.summary}</h2>
          <form onSubmit={apply} className="space-y-2">
            <label htmlFor="coupon" className="label">{t.cart.coupon}</label>
            <div className="flex gap-2"><input id="coupon" className="input" value={input} onChange={(e) => setInput(e.target.value)} placeholder="Enter code" /><button className="btn btn-soft" type="submit">{t.cart.applyCoupon}</button></div>
            {msg && <p role="alert" className="err">{msg}</p>}
            {code && coupon && (coupon.ok
              ? <p className="text-sm text-ok">Coupon <b>{coupon.coupon.code}</b> applied. <button type="button" className="underline" onClick={() => setCode("")}>Remove</button></p>
              : <p role="alert" className="err">{coupon.reason} <button type="button" className="underline" onClick={() => setCode("")}>Remove</button></p>)}
          </form>
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between"><dt>{t.cart.subtotal}</dt><dd>{money(subtotal)}</dd></div>
            {discount > 0 && <div className="flex justify-between text-ok"><dt>{t.cart.discount}</dt><dd>−{money(discount)}</dd></div>}
            <div className="flex justify-between"><dt>{t.cart.delivery}</dt><dd className="text-taupe">{coupon?.ok && coupon.freeShipping ? "Free" : t.cart.deliveryAtCheckout}</dd></div>
            <div className="flex justify-between border-t border-sand pt-3 text-base font-semibold"><dt>{t.cart.total}</dt><dd>{money(totals.subtotal - totals.discount)}</dd></div>
          </dl>
          {blocked
            ? <button className="btn btn-primary w-full" disabled>{t.cart.checkout}</button>
            : <Link href="/checkout" className="btn btn-primary w-full">{t.cart.checkout}</Link>}
          {blocked && <p className="err">Remove unavailable items to continue.</p>}
          <Link href="/search" className="block text-center text-sm underline underline-offset-4">{t.common.continueShopping}</Link>
        </aside>
      </div>
    </div>
  );
}
