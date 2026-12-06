"use client";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useStore } from "@/state/context";
import type { Product } from "@/lib/types";
import { categoryPath, findVariant, inStock, isPublished, needsOptions, ratingSummary, totalStock, variantPrice, type Selection } from "@/lib/catalog";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { Img } from "@/components/ui/Img";
import { Modal } from "@/components/ui/Modal";
import { MinusIcon, PlusIcon, StarIcon } from "@/components/ui/icons";
import { OptionPicker } from "./OptionPicker";
import { Price, useMoney } from "./Price";
import { ProductGrid, WishlistButton } from "./ProductCard";
import { discountPercent, hasValidCompare } from "@/lib/money";
import { t } from "@/lib/messages";
import { trackMetaEvent } from "@/lib/meta-pixel";

export function ProductDetail({ slug }: { slug: string }) {
  const { data, ready } = useStore();
  const product = data.products.find((p) => p.slug === slug && isPublished(p));
  if (!product) {
    if (!ready) return <div className="container-x py-24 text-center text-taupe">{t.common.loading}</div>;
    return (
      <div className="container-x py-24 text-center">
        <h1 className="text-4xl font-semibold">Product not found</h1>
        <p className="mt-2 text-mocha">This product is unavailable or no longer published.</p>
        <Link href="/search" className="btn btn-primary mt-6">Browse all products</Link>
      </div>
    );
  }
  return <Detail key={product.id} product={product} />;
}

function Gallery({ product, override }: { product: Product; override: string | null }) {
  const [idx, setIdx] = useState(0);
  const [zoom, setZoom] = useState(false);
  const images = product.images.length ? product.images : [{ id: "empty", url: "", alt: product.title }];
  const current = override ? { url: override, alt: product.title } : images[Math.min(idx, images.length - 1)];

  return (
    <div className="space-y-3">
      <button type="button" onClick={() => setZoom(true)} aria-label="Open image in large view" className="relative block aspect-square w-full cursor-zoom-in overflow-hidden rounded-[18px] bg-[#f1f0ed] sm:rounded-[22px]">
        <Img src={current.url} alt={current.alt} sizes="(min-width:1024px) 50vw, 100vw" priority />
      </button>
      {images.length > 1 && !override && (
        <ul className="flex gap-2 overflow-x-auto pb-1 no-scrollbar" aria-label="Product images">
          {images.map((image, index) => (
            <li key={image.id} className="shrink-0">
              <button type="button" aria-label={`Show image ${index + 1}`} aria-pressed={idx === index} onClick={() => setIdx(index)} className={`relative block size-[62px] overflow-hidden rounded-xl border-2 bg-[#f1f0ed] sm:size-[72px] ${idx === index ? "border-espresso" : "border-transparent"}`}>
                <Img src={image.thumb || image.url} alt="" sizes="72px" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <Modal open={zoom} onClose={() => setZoom(false)} title={product.title} wide>
        <div className="relative mx-auto aspect-square max-h-[75vh] w-full max-w-2xl overflow-hidden rounded-[18px] bg-[#f1f0ed]"><Img src={current.url} alt={current.alt} sizes="100vw" /></div>
      </Modal>
    </div>
  );
}

function Detail({ product }: { product: Product }) {
  const { data, addToCart, openCart } = useStore();
  const money = useMoney();
  const pickerRef = useRef<HTMLDivElement>(null);
  const [sel, setSel] = useState<Selection>({});
  const [qty, setQty] = useState(1);
  const [error, setError] = useState("");

  useEffect(() => {
    trackMetaEvent("ViewContent", { content_ids: [product.id], content_type: "product", currency: data.settings.currencyCode || "BDT", value: product.price });
  }, [product.id, product.price, data.settings.currencyCode]);

  const v = findVariant(product, sel);
  const options = needsOptions(product);
  const stock = v ? v.stock : options ? 0 : product.stock;
  const price = v ? variantPrice(product, v) : null;
  const sold = options ? (v ? v.stock <= 0 : !inStock(product)) : product.stock <= 0;
  const cap = Math.max(1, v ? v.stock : options ? 10 : product.stock);
  const q = Math.min(qty, cap);
  const rating = ratingSummary(data.reviews, product.id);
  const crumbs = [{ label: "Home", href: "/" }, ...categoryPath(data.categories, product.categoryId).map((c) => ({ label: c.name, href: `/category/${c.slug}` })), { label: product.title }];

  function add(): boolean {
    if (options && !v) {
      setError("Please choose all options before adding to cart.");
      pickerRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      return false;
    }
    const r = addToCart(product.id, v?.id ?? null, q);
    if (!r.ok) { setError(r.message); return false; }
    return true;
  }

  const related = data.products
    .filter((p) => p.id !== product.id && isPublished(p))
    .sort((a, b) => Number(b.categoryId === product.categoryId) - Number(a.categoryId === product.categoryId) || b.createdAt.localeCompare(a.createdAt))
    .slice(0, 4);

  const showCompare = !v?.price && hasValidCompare(product.price, product.compareAtPrice);

  return (
    <div className="container-x py-4 pb-28 md:py-7 lg:pb-10">
      <Breadcrumbs items={crumbs} />
      <div className="mt-4 grid gap-6 md:grid-cols-[1.05fr_0.95fr] md:gap-8 lg:gap-12">
        <Gallery product={product} override={v?.image ?? null} />

        <div className="md:sticky md:top-24 md:self-start">
          <div className="flex items-start justify-between gap-4">
            <h1 className="text-[1.55rem] font-semibold leading-tight sm:text-3xl">{product.title}</h1>
            <WishlistButton productId={product.id} title={product.title} className="shrink-0 border border-sand" />
          </div>
          <p className="mt-1 text-xs text-taupe">{v?.sku ?? product.sku}</p>
          {rating && <p className="mt-2 flex items-center gap-1 text-sm"><StarIcon filled className="text-gold" /> {rating.avg.toFixed(1)} <span className="text-taupe">({rating.count} reviews)</span></p>}

          <div className="mt-3">
            {price != null ? (
              <p className="flex flex-wrap items-baseline gap-2">
                <span className="text-3xl font-semibold">{money(price)}</span>
                {showCompare && product.compareAtPrice && <><s className="text-taupe">{money(product.compareAtPrice)}</s><span className="text-sm font-semibold text-sale">−{discountPercent(price, product.compareAtPrice)}%</span></>}
              </p>
            ) : <Price product={product} size="lg" />}
          </div>

          <p className={`mt-2 text-xs font-medium ${sold ? "text-sale" : "text-ok"}`} aria-live="polite">
            {sold ? t.common.outOfStock : options && !v ? `${t.common.inStock}` : stock <= data.settings.lowStockThreshold ? t.common.lowStock(stock) : t.common.inStock}
          </p>

          <section className="mt-5" aria-labelledby="product-description">
            <h2 id="product-description" className="text-sm font-semibold">Description</h2>
            <p className="prose-copy mt-2 text-sm text-mocha">{product.description}</p>
          </section>

          <div className="mt-5" ref={pickerRef}>
            {options && <OptionPicker product={product} selection={sel} onChange={(s) => { setSel(s); setError(""); setQty(1); }} error={error} />}
            {!options && error && <p role="alert" className="err">{error}</p>}
          </div>

          <div className="mt-5 flex items-center gap-4">
            <span className="text-sm font-semibold">Quantity</span>
            <div className="inline-flex items-center rounded-full border border-sand bg-white">
              <button type="button" aria-label="Decrease quantity" className="grid size-11 place-items-center disabled:opacity-40" disabled={q <= 1} onClick={() => setQty(Math.max(1, q - 1))}><MinusIcon /></button>
              <output aria-live="polite" className="w-10 text-center font-medium">{q}</output>
              <button type="button" aria-label="Increase quantity" className="grid size-11 place-items-center disabled:opacity-40" disabled={q >= cap} onClick={() => setQty(Math.min(cap, q + 1))}><PlusIcon /></button>
            </div>
            {q >= cap && !sold && v && <span className="text-xs text-taupe">Max available</span>}
          </div>

          <div className="mt-5 hidden md:block">
            <button type="button" disabled={sold || totalStock(product) <= 0} className="btn btn-primary min-h-12 w-full !rounded-full" onClick={() => { if (add()) openCart(); }}>{sold ? t.common.soldOut : options && !v ? "Choose options" : t.common.addToCart}</button>
          </div>

          <div className="mt-7 divide-y divide-sand border-y border-sand text-sm">
            {product.specs.length > 0 && (
              <details className="py-4"><summary className="cursor-pointer font-semibold">Specifications</summary>
                <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-mocha">{product.specs.map((s, i) => <div key={i} className="contents"><dt className="font-medium text-espresso">{s.label}</dt><dd>{s.value}</dd></div>)}</dl>
              </details>
            )}
            {product.care && <details className="py-4"><summary className="cursor-pointer font-semibold">Care instructions</summary><p className="prose-copy mt-3 text-mocha">{product.care}</p></details>}
            <details className="py-4"><summary className="cursor-pointer font-semibold">Delivery &amp; returns</summary>
              <p className="mt-3 text-mocha">Delivery is charged by zone (Inside or Outside Dhaka) and shown at checkout. Payment is Cash on Delivery. Read the <Link className="underline" href="/policies/shipping">shipping policy</Link> and <Link className="underline" href="/policies/returns">returns policy</Link>.</p>
            </details>
          </div>
        </div>
      </div>

      <Reviews product={product} />

      {related.length > 0 && (
        <section className="mt-14 md:mt-16" aria-labelledby="rel">
          <h2 id="rel" className="mb-7 text-3xl font-semibold">You may also like</h2>
          <ProductGrid products={related} />
        </section>
      )}

      <div className="fixed inset-x-0 bottom-[calc(64px+env(safe-area-inset-bottom))] z-30 flex items-center gap-3 border-y border-sand bg-white/95 p-3 shadow-[0_-5px_24px_rgba(0,0,0,0.07)] backdrop-blur md:hidden">
        <div className="min-w-0 flex-1 leading-tight"><p className="truncate text-xs text-taupe">{product.title}</p><p className="font-semibold">{price != null ? money(price) : money(product.price)}</p></div>
        <button type="button" disabled={sold || totalStock(product) <= 0} className="btn btn-primary min-h-11 !rounded-full px-6" onClick={() => { if (add()) openCart(); }}>{sold ? t.common.soldOut : options && !v ? "Choose options" : t.common.addToCart}</button>
      </div>
    </div>
  );
}

function Reviews({ product }: { product: Product }) {
  const { data, toast } = useStore();
  const approved = data.reviews.filter((r) => r.productId === product.id && r.status === "approved");
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(5);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const body = String(fd.get("body") ?? "").trim();
    const name = String(fd.get("name") ?? "").trim();
    if (!body || !name) return;
    // Reviews are customer content, so they go through the public moderation endpoint rather than
    // the owner-only admin store API.
    const response = await fetch("/api/reviews", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ productId: product.id, name, rating, title: String(fd.get("title") ?? "").trim(), body }),
    });
    if (!response.ok) {
      const payload = await response.json().catch(() => ({})) as { error?: string };
      toast(payload.error || "Your review could not be submitted. Please try again.");
      return;
    }
    setOpen(false);
    toast("Thank you. Your review will appear after it is approved.");
  }

  return (
    <section className="mt-14 md:mt-16" aria-labelledby="rev">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="rev" className="text-3xl font-semibold">Reviews</h2>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => setOpen((o) => !o)} aria-expanded={open}>Write a review</button>
      </div>
      {open && (
        <form onSubmit={submit} className="card mt-5 grid gap-4 p-5 md:grid-cols-2">
          <div><label className="label" htmlFor="rn">Your name</label><input id="rn" name="name" required className="input" /></div>
          <div><label className="label" htmlFor="rr">Rating</label>
            <select id="rr" className="input" value={rating} onChange={(e) => setRating(Number(e.target.value))}>{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} / 5</option>)}</select></div>
          <div className="md:col-span-2"><label className="label" htmlFor="rt">Title (optional)</label><input id="rt" name="title" className="input" /></div>
          <div className="md:col-span-2"><label className="label" htmlFor="rb">Review</label><textarea id="rb" name="body" required className="input" /></div>
          <div className="md:col-span-2"><button className="btn btn-primary" type="submit">Submit review</button><p className="hint">Reviews are moderated by the store before they appear.</p></div>
        </form>
      )}
      {approved.length === 0 ? <p className="mt-4 text-mocha">No reviews yet.</p> : (
        <ul className="mt-6 grid gap-4 md:grid-cols-2">
          {approved.map((r) => (
            <li key={r.id} className="card p-5">
              <p className="flex items-center gap-1 text-gold" aria-label={`${r.rating} out of 5`}>{Array.from({ length: 5 }, (_, i) => <StarIcon key={i} filled={i < r.rating} />)}</p>
              {r.title && <p className="mt-2 font-semibold">{r.title}</p>}
              <p className="prose-copy mt-1 text-mocha">{r.body}</p>
              <p className="mt-3 text-xs text-taupe">{r.name}{r.verifiedPurchase ? " · Verified purchase" : ""}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
