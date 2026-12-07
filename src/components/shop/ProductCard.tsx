"use client";
import Link from "next/link";
import type { Product } from "@/lib/types";
import { inStock, needsOptions, onSale, priceRange, totalStock } from "@/lib/catalog";
import { discountPercent } from "@/lib/money";
import { useStore } from "@/state/context";
import { Img } from "@/components/ui/Img";
import { BagIcon, HeartIcon } from "@/components/ui/icons";
import { useMoney } from "./Price";
import { t } from "@/lib/messages";

export function WishlistButton({ productId, title, className = "" }: { productId: string; title: string; className?: string }) {
  const { wishlist, toggleWishlist, toast } = useStore();
  const on = wishlist.includes(productId);
  return (
    <button
      type="button" aria-pressed={on} aria-label={on ? `Remove ${title} from wishlist` : `Add ${title} to wishlist`}
      onClick={(e) => { e.preventDefault(); e.stopPropagation(); toggleWishlist(productId); toast(on ? "Removed from wishlist" : "Saved to wishlist", on ? undefined : { href: "/wishlist", label: "View wishlist" }); }}
      className={`grid size-8 place-items-center rounded-full border border-black/5 bg-white/95 text-espresso shadow-sm transition hover:bg-white ${on ? "!text-sale" : ""} ${className}`}
    >
      <HeartIcon filled={on} width={16} height={16} />
    </button>
  );
}

/** Price block that sits under the product name, sale price first with the old price struck through. */
function CardPrice({ product }: { product: Product }) {
  const money = useMoney();
  const { min, max } = priceRange(product);
  const sale = onSale(product);
  return (
    <div className="flex min-w-0 flex-wrap items-baseline gap-x-1.5 gap-y-0.5 leading-tight">
      <p className="text-[0.86rem] font-semibold text-espresso sm:text-[0.95rem]">
        {min !== max && <span className="mr-0.5 text-[0.62rem] font-normal text-taupe">{t.common.from.toLowerCase()} </span>}
        {money(min)}
      </p>
      {sale && product.compareAtPrice != null && (
        <>
          <s className="text-[0.68rem] text-taupe">{money(product.compareAtPrice)}</s>
          <span className="text-[0.62rem] font-semibold text-sale">−{discountPercent(min, product.compareAtPrice)}%</span>
        </>
      )}
    </div>
  );
}

export function ProductCard({ product, priority, layout = "grid" }: { product: Product; priority?: boolean; layout?: "grid" | "list" }) {
  const { addToCart, openQuickAdd, openCart, toast, data } = useStore();
  const sold = !inStock(product);
  const stock = totalStock(product);
  const discount = onSale(product) && product.compareAtPrice != null ? discountPercent(priceRange(product).min, product.compareAtPrice) : 0;

  function addToCartNow() {
    if (sold) return;
    if (needsOptions(product)) { openQuickAdd(product.id); return; }
    const result = addToCart(product.id, null, 1);
    if (result.ok) openCart(); else toast(result.message);
  }

  const addButton = (
    <button
      type="button" onClick={addToCartNow} disabled={sold}
      className="inline-flex min-h-[34px] w-full shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-espresso bg-espresso px-3 text-[0.65rem] font-semibold text-cream transition hover:bg-mocha disabled:cursor-not-allowed disabled:opacity-45 sm:min-h-[38px] sm:w-auto sm:px-4 sm:text-[0.74rem]"
    >
      <BagIcon width={15} height={15} />
      {sold ? t.common.soldOut : t.common.addToCart}
    </button>
  );

  const badge = discount > 0 ? `−${discount}%` : product.badge ?? "";
  const badgePill = badge && (
    <span className={`absolute left-2 top-2 z-10 max-w-[calc(100%-1rem)] truncate rounded-full px-2.5 py-1 text-[0.6rem] font-semibold leading-none shadow-sm sm:left-2.5 sm:top-2.5 sm:text-[0.65rem] ${discount > 0 ? "bg-sale text-white" : "bg-espresso text-cream"}`}>
      {badge}
    </span>
  );

  const lowStock = !sold && stock > 0 && stock <= data.settings.lowStockThreshold;

  if (layout === "list") {
    return (
      <article className="group flex gap-3.5 py-4 sm:gap-5">
        <div className="relative aspect-square w-28 shrink-0 overflow-hidden rounded-[10px] bg-sand/60 sm:w-36">
          <Link href={`/product/${product.slug}`} className="absolute inset-0 block" aria-label={product.title}>
            <Img src={product.images[0]?.url ?? ""} alt={product.images[0]?.alt ?? product.title} priority={priority} sizes="144px" className="transition duration-500 group-hover:scale-[1.04]" />
          </Link>
          {badgePill}
          <WishlistButton productId={product.id} title={product.title} className="absolute right-2 top-2 z-10" />
        </div>
        <div className="flex min-w-0 flex-1 flex-col">
          <h3 className="line-clamp-2 font-sans text-[0.95rem] font-medium leading-snug text-espresso sm:text-base">
            <Link href={`/product/${product.slug}`} className="hover:underline">{product.title}</Link>
          </h3>
          <p className="mt-1.5 hidden line-clamp-2 text-[0.8rem] text-mocha sm:block">{product.description}</p>
          {lowStock && <p className="mt-1 text-[0.62rem] text-sale sm:text-xs">{t.common.lowStock(stock)}</p>}
          <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-3">
            <CardPrice product={product} />
            {addButton}
          </div>
        </div>
      </article>
    );
  }

  return (
    <article className="group flex h-full min-w-0 flex-col">
      <div className="relative aspect-square overflow-hidden rounded-[12px] bg-sand/60">
        <Link href={`/product/${product.slug}`} className="absolute inset-0 block" aria-label={product.title}>
          <Img src={product.images[0]?.url ?? ""} alt={product.images[0]?.alt ?? product.title} priority={priority} sizes="(min-width:1280px) 22vw, (min-width:768px) 30vw, 47vw" className="transition duration-500 group-hover:scale-[1.035]" />
        </Link>
        {badgePill}
        <WishlistButton productId={product.id} title={product.title} className="absolute right-2 top-2 z-10 sm:right-2.5 sm:top-2.5" />
      </div>
      <div className="flex flex-1 flex-col pt-2.5">
        <h3 className="line-clamp-2 min-h-[2.7em] min-w-0 font-sans text-[0.8rem] font-medium leading-[1.35] text-espresso sm:text-[0.9rem]">
          <Link href={`/product/${product.slug}`} className="hover:underline">{product.title}</Link>
        </h3>
        {lowStock && <p className="mt-1 text-[0.62rem] text-sale sm:text-xs">{t.common.lowStock(stock)}</p>}
        <div className="mt-auto flex flex-col gap-2 pt-2.5 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
          <CardPrice product={product} />
          {addButton}
        </div>
      </div>
    </article>
  );
}

export function ProductGrid({ products, priorityCount = 0, layout = "grid" }: { products: Product[]; priorityCount?: number; layout?: "grid" | "list" }) {
  if (layout === "list") {
    return (
      <ul className="divide-y divide-sand border-y border-sand">
        {products.map((product, index) => (
          <li key={product.id} className="min-w-0">
            <ProductCard product={product} priority={index < priorityCount} layout="list" />
          </li>
        ))}
      </ul>
    );
  }
  return (
    <ul className="grid grid-cols-2 items-stretch gap-x-3 gap-y-6 sm:gap-x-4 sm:gap-y-8 md:grid-cols-3 lg:grid-cols-4 xl:gap-x-5 xl:gap-y-9">
      {products.map((product, index) => <li key={product.id} className="min-w-0"><ProductCard product={product} priority={index < priorityCount} /></li>)}
    </ul>
  );
}
