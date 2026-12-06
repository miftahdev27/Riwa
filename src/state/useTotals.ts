"use client";
import { useEffect, useMemo, useState } from "react";
import { useStore } from "./context";
import { computeTotals, evaluateCoupon, shippingCharge, subtotalOf } from "@/lib/pricing";

const KEY = "riwa.coupon.v1";

/** Applied coupon code, remembered in this browser between cart and checkout. */
export function useCouponCode(): [string, (c: string) => void] {
  const [code, setCode] = useState("");
  // Browser-only storage read after hydration.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { try { setCode(window.localStorage.getItem(KEY) ?? ""); } catch { /* ignore */ } }, []);
  const set = (c: string) => { setCode(c); try { if (c) window.localStorage.setItem(KEY, c); else window.localStorage.removeItem(KEY); } catch { /* ignore */ } };
  return [code, set];
}

export function useTotals(couponCode: string, zoneId: string | null) {
  const { data, resolved } = useStore();
  return useMemo(() => {
    const subtotal = subtotalOf(resolved);
    const coupon = couponCode ? evaluateCoupon(couponCode, data.coupons, resolved, data.categories) : null;
    const discount = coupon?.ok ? coupon.discount : 0;
    const freeShipping = coupon?.ok ? coupon.freeShipping : false;
    const zone = zoneId ? data.shipping.zones.find((z) => z.id === zoneId) : undefined;
    const shipping = zone ? shippingCharge(zone, subtotal - discount, freeShipping) : null;
    return { subtotal, coupon, discount, freeShipping, shipping, totals: computeTotals(subtotal, discount, shipping ?? 0) };
  }, [resolved, data.coupons, data.categories, data.shipping.zones, couponCode, zoneId]);
}
