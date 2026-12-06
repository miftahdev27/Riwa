"use client";
import type { Product } from "@/lib/types";
import { priceRange, onSale } from "@/lib/catalog";
import { discountPercent, formatMoney } from "@/lib/money";
import { useStore } from "@/state/context";

export function useMoney() {
  const { data } = useStore();
  return (n: number) => formatMoney(n, data.settings.currencySymbol);
}

export function Price({ product, size = "md" }: { product: Product; size?: "md" | "lg" }) {
  const money = useMoney();
  const { min, max } = priceRange(product);
  const sale = onSale(product);
  const cls = size === "lg" ? "text-2xl" : "text-[0.95rem]";
  return (
    <p className="flex flex-wrap items-baseline gap-x-2">
      <span className={`${cls} font-semibold`}>{min !== max && <span className="mr-1 text-xs font-normal text-taupe">From</span>}{money(min)}</span>
      {sale && product.compareAtPrice != null && (
        <>
          <s className="text-sm text-taupe" aria-label={`Was ${money(product.compareAtPrice)}`}>{money(product.compareAtPrice)}</s>
          <span className="text-xs font-semibold text-sale">−{discountPercent(min, product.compareAtPrice)}%</span>
        </>
      )}
    </p>
  );
}
