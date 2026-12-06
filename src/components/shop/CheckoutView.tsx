"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useStore } from "@/state/context";
import { useCouponCode, useTotals } from "@/state/useTotals";
import { Img } from "@/components/ui/Img";
import { useMoney } from "./Price";
import { checkoutSchema, fieldErrors } from "@/lib/checkout";
import { t } from "@/lib/messages";
import { trackMetaEvent } from "@/lib/meta-pixel";

export function CheckoutView() {
  const { data, resolved, placeOrder, ready, orderNote, setOrderNote } = useStore();
  const router = useRouter();
  const money = useMoney();
  const [code, setCode] = useCouponCode();
  // The note lives in shared guest state so a note started on a product page is already here,
  // and editing it at checkout updates the same value shown on that product page.
  const [form, setForm] = useState({ name: "", phone: "", email: "", address: "", zoneId: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  const { coupon, discount, shipping, totals, freeShipping } = useTotals(code, form.zoneId || null);
  const cod = data.payment.find((p) => p.id === "cod");

  const checkoutPixelFired = useRef(false);
  useEffect(() => {
    if (!checkoutPixelFired.current && resolved.length > 0) {
      checkoutPixelFired.current = true;
      trackMetaEvent("InitiateCheckout", {
        content_ids: resolved.map((line) => line.product.id), content_type: "product",
        currency: data.settings.currencyCode || "BDT", value: resolved.reduce((sum, line) => sum + line.lineTotal, 0),
        num_items: resolved.reduce((sum, line) => sum + line.qty, 0),
      });
    }
  }, [resolved, data.settings.currencyCode]);

  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setFormError("");
    const parsed = checkoutSchema(data.settings.phonePattern, data.shipping.zones.map((z) => z.id)).safeParse({ ...form, notes: orderNote, couponCode: coupon?.ok ? coupon.coupon.code : "" });
    if (!parsed.success) {
      const fe = fieldErrors(parsed.error);
      setErrors(fe);
      document.getElementById(Object.keys(fe)[0])?.focus();
      return;
    }
    setErrors({});
    setBusy(true);
    const res = await placeOrder(parsed.data);
    setBusy(false);
    if (!res.ok) { setFormError(res.error); if (res.fields) setErrors(res.fields); return; }
    setCode("");
    router.push(`/order-confirmation/${res.order.orderNumber}`);
  }

  if (!ready) return <div className="container-x py-24 text-center text-taupe">{t.common.loading}</div>;
  if (!resolved.length) {
    return (
      <div className="container-x py-24 text-center">
        <h1 className="text-4xl font-semibold">{t.checkout.title}</h1>
        <p className="mt-3 text-mocha">{t.cart.empty}</p>
        <Link href="/search" className="btn btn-primary mt-6">{t.common.continueShopping}</Link>
      </div>
    );
  }

  const field = (id: keyof typeof form, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div>
      <label htmlFor={id} className="label">{label}</label>
      <input id={id} name={id} value={form[id]} onChange={set(id)} className="input" aria-invalid={!!errors[id]} aria-describedby={errors[id] ? `${id}-err` : undefined} {...props} />
      {errors[id] && <p id={`${id}-err`} role="alert" className="err">{errors[id]}</p>}
    </div>
  );

  return (
    <div className="container-x py-8 md:py-12">
      <h1 className="text-4xl font-semibold md:text-5xl">{t.checkout.title}</h1>
      <form onSubmit={submit} noValidate className="mt-8 grid gap-10 lg:grid-cols-[1fr_400px]">
        <div className="space-y-8">
          <section className="card space-y-5 p-6" aria-labelledby="co-details">
            <h2 id="co-details" className="font-display text-2xl font-semibold">Delivery details</h2>
            {field("name", t.checkout.name, { autoComplete: "name" })}
            <div className="grid gap-5 sm:grid-cols-2">
              {field("phone", t.checkout.phone, { type: "tel", inputMode: "tel", autoComplete: "tel", placeholder: "01XXXXXXXXX" })}
              {field("email", t.checkout.email, { type: "email", autoComplete: "email" })}
            </div>
            <div>
              <label htmlFor="address" className="label">{t.checkout.address}</label>
              <textarea id="address" name="address" value={form.address} onChange={set("address")} className="input" aria-invalid={!!errors.address} autoComplete="street-address" />
              {errors.address && <p role="alert" className="err">{errors.address}</p>}
            </div>
            <div>
              <label htmlFor="notes" className="label">{t.checkout.notes}</label>
              <textarea id="notes" name="notes" value={orderNote} onChange={(e) => setOrderNote(e.target.value)} rows={3} maxLength={500} className="input" aria-describedby="notes-hint" aria-invalid={!!errors.notes} placeholder="e.g. Call before delivery, gift wrap, landmark near my address…" />
              <p id="notes-hint" className="hint">{t.checkout.notesHint}</p>
              {errors.notes && <p role="alert" className="err">{errors.notes}</p>}
            </div>
            <fieldset>
              <legend className="label">{t.checkout.zone}</legend>
              <div className="grid gap-3 sm:grid-cols-2" id="zoneId" tabIndex={-1}>
                {data.shipping.zones.map((z) => (
                  <label key={z.id} className={`flex min-h-14 cursor-pointer items-center justify-between gap-3 rounded-ctl border p-4 ${form.zoneId === z.id ? "border-espresso bg-sand/60" : "border-beige bg-ivory"}`}>
                    <span className="flex items-center gap-3"><input type="radio" name="zone" value={z.id} checked={form.zoneId === z.id} onChange={set("zoneId")} /> <span className="font-medium">{z.label}</span></span>
                    <span className="text-sm text-mocha">{money(z.charge)}</span>
                  </label>
                ))}
              </div>
              {errors.zoneId && <p role="alert" className="err">{errors.zoneId}</p>}
            </fieldset>
          </section>

          <section className="card p-6" aria-labelledby="co-pay">
            <h2 id="co-pay" className="font-display text-2xl font-semibold">{t.checkout.payment}</h2>
            <label className="mt-4 flex items-center gap-3 rounded-ctl border border-espresso bg-sand/60 p-4">
              <input type="radio" checked readOnly name="pay" /> <span><span className="font-medium">{cod?.label ?? t.checkout.cod}</span><span className="block text-sm text-mocha">{cod?.description}</span></span>
            </label>
            <p className="hint">{t.checkout.orderNote}</p>
          </section>
        </div>

        <aside className="card h-fit space-y-5 p-6 lg:sticky lg:top-28" aria-label={t.checkout.summary}>
          <h2 className="font-display text-2xl font-semibold">{t.checkout.summary}</h2>
          <ul className="space-y-4">
            {resolved.map((l) => (
              <li key={l.key} className="flex gap-3">
                <span className="relative aspect-[4/5] w-14 shrink-0 overflow-hidden rounded-ctl bg-sand"><Img src={l.image} alt="" sizes="56px" /></span>
                <span className="min-w-0 flex-1 text-sm"><span className="block font-medium leading-snug">{l.product.title}</span>{l.label && <span className="block text-taupe">{l.label}</span>}<span className="block text-taupe">Qty {l.qty}</span>
                  {l.issue && <span className="block text-sale">{l.issue === "reduced" ? t.cart.reduced : t.cart.unavailable}</span>}</span>
                <span className="text-sm font-medium">{l.issue === "unavailable" || l.issue === "soldout" ? "—" : money(l.lineTotal)}</span>
              </li>
            ))}
          </ul>
          <div>
            <label htmlFor="couponCode" className="label">{t.cart.coupon}</label>
            <div className="flex gap-2">
              <input id="couponCode" className="input" defaultValue={code} onBlur={(e) => setCode(e.target.value.trim())} placeholder="Enter code" key={code} />
            </div>
            {coupon && !coupon.ok && <p role="alert" className="err">{coupon.reason}</p>}
            {coupon?.ok && <p className="text-sm text-ok">Coupon {coupon.coupon.code} applied.</p>}
            {errors.couponCode && <p role="alert" className="err">{errors.couponCode}</p>}
          </div>
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between"><dt>{t.cart.subtotal}</dt><dd>{money(totals.subtotal)}</dd></div>
            {discount > 0 && <div className="flex justify-between text-ok"><dt>{t.cart.discount}</dt><dd>−{money(discount)}</dd></div>}
            <div className="flex justify-between"><dt>{t.cart.delivery}</dt><dd>{shipping == null ? <span className="text-taupe">Choose a zone</span> : freeShipping || shipping === 0 ? "Free" : money(shipping)}</dd></div>
            <div className="flex justify-between border-t border-sand pt-3 text-base font-semibold"><dt>{t.cart.total}</dt><dd>{money(totals.total)}</dd></div>
          </dl>
          {formError && <p role="alert" className="rounded-ctl bg-sale/10 p-3 text-sm text-sale">{formError}</p>}
          <button type="submit" className="btn btn-primary w-full" disabled={busy || !cod?.enabled}>{busy ? t.checkout.placing : t.checkout.placeOrder}</button>
          <p className="text-center text-xs text-taupe">By placing your order you agree to our <Link className="underline" href="/policies/terms">terms</Link>.</p>
        </aside>
      </form>
    </div>
  );
}
