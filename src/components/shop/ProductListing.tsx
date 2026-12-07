"use client";
import Link from "next/link";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useStore } from "@/state/context";
import { buildFacets, categoryDescendants, categoryPath, filterProducts, isPublished, onSale, priceRange, ratingSummary, sortProducts, type Filters, type SortKey } from "@/lib/catalog";
import type { Category, Product, Review } from "@/lib/types";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { Modal } from "@/components/ui/Modal";
import { ChevronDown, CloseIcon, FilterIcon, GridIcon, ListIcon } from "@/components/ui/icons";
import { CategoryIcon } from "@/components/ui/CategoryIcon";
import { ProductGrid } from "./ProductCard";
import { t } from "@/lib/messages";

export interface ListingProps {
  mode: "category" | "search" | "offers";
  categorySlug?: string;
}

const SORTS: SortKey[] = ["featured", "newest", "price-asc", "price-desc", "name"];

export function ProductListing(props: ListingProps) {
  return (
    <Suspense fallback={<div className="container-x py-24 text-center text-taupe">{t.common.loading}</div>}>
      <Inner {...props} />
    </Suspense>
  );
}

function parseFilters(sp: URLSearchParams, categoryId: string | undefined, mode: ListingProps["mode"]): { f: Filters; sort: SortKey } {
  const attrs: Record<string, string[]> = {};
  sp.forEach((v, k) => { if (k.startsWith("a_")) attrs[k.slice(2)] = v.split("|").filter(Boolean); });
  const num = (k: string) => { const v = sp.get(k); return v && !Number.isNaN(Number(v)) ? Number(v) : undefined; };
  const sort = (SORTS.includes(sp.get("sort") as SortKey) ? sp.get("sort") : "featured") as SortKey;
  return {
    sort,
    f: {
      categoryId: categoryId ?? sp.get("cat") ?? undefined, q: sp.get("q") ?? undefined, min: num("min"), max: num("max"),
      inStock: sp.get("stock") === "1", onSale: mode === "offers" || sp.get("sale") === "1", minRating: num("rating"), attrs,
    },
  };
}

function Inner({ mode, categorySlug }: ListingProps) {
  const { data, ready } = useStore();
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const [view, setView] = useState<"grid" | "list">("grid");

  const category = categorySlug ? data.categories.find((c) => c.slug === categorySlug && c.visible) : undefined;
  const perPage = Math.max(4, data.settings.productsPerPage);
  const { f, sort } = useMemo(() => parseFilters(new URLSearchParams(sp.toString()), category?.id, mode), [sp, category?.id, mode]);
  // The filter panel's open state lives in the URL (?filters=1), so the mobile bottom navigation can open it from any page.
  const drawer = sp.get("filters") === "1";
  const setDrawer = (open: boolean) => setParams((p) => { if (open) p.set("filters", "1"); else p.delete("filters"); });

  const published = useMemo(() => data.products.filter((p) => isPublished(p)), [data.products]);
  // Scope = category (or search query / offers) before user-chosen refinements, used for facets.
  const scope = useMemo(() => {
    const base: Filters = { categoryId: f.categoryId, q: f.q, onSale: mode === "offers", attrs: {} };
    return filterProducts(published, data.categories, base, data.reviews);
  }, [published, data.categories, data.reviews, f.categoryId, f.q, mode]);
  const facets = useMemo(() => buildFacets(scope, data.attributes), [scope, data.attributes]);
  const results = useMemo(() => sortProducts(filterProducts(published, data.categories, f, data.reviews), sort), [published, data.categories, f, sort, data.reviews]);
  const hasRatings = data.reviews.some((r) => r.status === "approved");

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const c of data.categories) {
      if (!c.visible || c.parentId) continue;
      const ids = categoryDescendants(data.categories, c.id);
      counts[c.id] = published.filter((p) => ids.includes(p.categoryId)).length;
    }
    return counts;
  }, [data.categories, published]);

  const filterKey = sp.toString();
  const [pageState, setPageState] = useState({ key: filterKey, n: 1 });
  const pages = pageState.key === filterKey ? pageState.n : 1;
  const shown = results.slice(0, pages * perPage);
  const hasMore = shown.length < results.length;

  // Endless scrolling: the next batch is fetched when the sentinel below the grid approaches the viewport,
  // so shoppers never have to press "Load more" while scrolling through the catalogue.
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const node = sentinelRef.current;
    if (!node || !hasMore) return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) setPageState({ key: filterKey, n: pages + 1 });
    }, { rootMargin: "600px 0px" });
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasMore, filterKey, pages]);

  if (mode === "category" && !category) {
    if (!ready) return <div className="container-x py-24 text-center text-taupe">{t.common.loading}</div>;
    return (
      <div className="container-x py-24 text-center">
        <h1 className="text-4xl font-semibold">Category not found</h1>
        <p className="mt-2 text-mocha">This category does not exist or is hidden.</p>
        <Link href="/search" className="btn btn-primary mt-6">Browse all products</Link>
      </div>
    );
  }

  function setParams(mut: (p: URLSearchParams) => void) {
    const p = new URLSearchParams(sp.toString());
    mut(p);
    const qs = p.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }
  const toggleAttr = (id: string, value: string) => setParams((p) => {
    const cur = (p.get(`a_${id}`) ?? "").split("|").filter(Boolean);
    const next = cur.includes(value) ? cur.filter((x) => x !== value) : [...cur, value];
    if (next.length) p.set(`a_${id}`, next.join("|")); else p.delete(`a_${id}`);
  });

  // active chips
  const chips: { label: string; remove: () => void }[] = [];
  if (f.q && mode !== "category") chips.push({ label: `“${f.q}”`, remove: () => setParams((p) => p.delete("q")) });
  if (f.categoryId && mode === "search") chips.push({ label: data.categories.find((c) => c.id === f.categoryId)?.name ?? "Category", remove: () => setParams((p) => p.delete("cat")) });
  if (f.min != null || f.max != null) chips.push({ label: `${data.settings.currencySymbol}${f.min ?? 0} – ${f.max != null ? data.settings.currencySymbol + f.max : "any"}`, remove: () => setParams((p) => { p.delete("min"); p.delete("max"); }) });
  if (f.inStock) chips.push({ label: t.listing.inStockOnly, remove: () => setParams((p) => p.delete("stock")) });
  if (f.onSale && mode !== "offers") chips.push({ label: t.listing.onSaleOnly, remove: () => setParams((p) => p.delete("sale")) });
  if (f.minRating) chips.push({ label: `${f.minRating}★ & up`, remove: () => setParams((p) => p.delete("rating")) });
  for (const [id, vals] of Object.entries(f.attrs)) for (const v of vals) chips.push({ label: `${data.attributes.find((a) => a.id === id)?.name ?? id}: ${v}`, remove: () => toggleAttr(id, v) });
  const clearAll = () => setParams((p) => { for (const k of [...p.keys()]) if (k !== "sort" && k !== "filters" && !(mode === "search" && k === "q")) p.delete(k); });

  const title = mode === "category" ? category!.name : mode === "offers" ? "Offers" : f.q ? `Results for “${f.q}”` : "All products";
  const crumbs = mode === "category"
    ? [{ label: "Home", href: "/" }, ...categoryPath(data.categories, category!.id).map((c, i, a) => ({ label: c.name, href: i < a.length - 1 ? `/category/${c.slug}` : undefined }))]
    : [{ label: "Home", href: "/" }, { label: title }];
  const subcats = mode === "category" ? data.categories.filter((c) => c.parentId === category!.id && c.visible) : [];

  const panelProps: PanelProps = {
    mode, category: category?.id, f, facets, hasRatings, setParams, toggleAttr, categories: data.categories, currency: data.settings.currencySymbol,
    products: scope, reviews: data.reviews, categoryCounts, totalCount: published.length,
  };

  const sortControl = () => (
    <label className="flex items-center gap-2 text-sm">
      <span className="sr-only text-taupe">{t.listing.sort}:</span>
      <select
        className="min-h-10 cursor-pointer rounded-[8px] border border-beige bg-ivory py-1.5 pl-3 pr-8 text-sm text-espresso"
        value={sort}
        aria-label={t.listing.sort}
        onChange={(e) => setParams((p) => { if (e.target.value === "featured") p.delete("sort"); else p.set("sort", e.target.value); })}
      >
        {SORTS.map((s) => <option key={s} value={s}>{t.listing.sorts[s]}</option>)}
      </select>
    </label>
  );

  // The plain "All products" heading only repeats what the page already is; on phones the space goes to the categories.
  const genericTitle = mode === "search" && !f.q;

  const categoryNav = (
    <ul className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1 lg:hidden" aria-label="Browse categories">
      {data.categories.filter((c) => c.visible && !c.parentId).map((c) => {
        const active = mode === "category" && (c.id === category?.id || categoryDescendants(data.categories, c.id).includes(category?.id ?? ""));
        return <li key={c.id} className="shrink-0"><Link className={`inline-flex min-h-9 items-center rounded-full border px-4 text-xs font-medium transition sm:text-sm ${active ? "border-espresso bg-espresso text-cream" : "border-sand bg-ivory text-mocha hover:border-espresso"}`} href={`/category/${c.slug}`}>{c.name}</Link></li>;
      })}
      {subcats.map((c) => <li key={c.id} className="shrink-0"><Link className="inline-flex min-h-9 items-center rounded-full border border-sand bg-ivory px-4 text-xs font-medium text-mocha hover:border-espresso sm:text-sm" href={`/category/${c.slug}`}>{c.name}</Link></li>)}
    </ul>
  );

  const mobileToolbar = (
    <div className="flex items-center justify-between gap-3 pb-2.5 lg:hidden">
      <button type="button" className="btn btn-soft btn-sm" onClick={() => setDrawer(true)}><FilterIcon width={18} height={18} /> {t.listing.filters}{chips.length ? ` (${chips.length})` : ""}</button>
      <div className="flex items-center gap-2">
        <div className="flex items-center gap-1 rounded-[8px] border border-beige bg-ivory p-1" role="group" aria-label="Product view">
          <button type="button" aria-pressed={view === "grid"} aria-label={t.listing.viewGrid} onClick={() => setView("grid")} className={`grid size-8 place-items-center rounded-[6px] ${view === "grid" ? "bg-espresso text-cream" : "text-mocha"}`}><GridIcon /></button>
          <button type="button" aria-pressed={view === "list"} aria-label={t.listing.viewList} onClick={() => setView("list")} className={`grid size-8 place-items-center rounded-[6px] ${view === "list" ? "bg-espresso text-cream" : "text-mocha"}`}><ListIcon /></button>
        </div>
        {sortControl()}
      </div>
    </div>
  );

  return (
    <div className="container-x py-5 md:py-8">
      {/* Phones put the filter/view/sort toolbar first and the category pills under it. */}
      {mobileToolbar}
      {mode === "category" && <div className="mt-3 lg:hidden">{categoryNav}</div>}
      <div className="hidden lg:block"><Breadcrumbs items={crumbs} /></div>
      <header className={mode === "category" ? "mt-3 mb-5 hidden md:mb-6 lg:block" : genericTitle ? "lg:mt-3 lg:mb-6" : "mt-3 mb-5 md:mb-6"}>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <h1 className={`${genericTitle ? "sr-only lg:not-sr-only " : ""}text-[1.15rem] font-semibold leading-snug sm:text-2xl lg:text-[2.15rem] lg:leading-tight`}>{title}</h1>
          </div>
          <div className="hidden items-center gap-3 lg:flex">
            {sortControl()}
            <div className="flex items-center gap-1 rounded-[8px] border border-beige bg-ivory p-1" role="group" aria-label="Product view">
              <button type="button" aria-pressed={view === "grid"} aria-label={t.listing.viewGrid} title={t.listing.viewGrid} onClick={() => setView("grid")} className={`grid size-8 place-items-center rounded-[6px] transition ${view === "grid" ? "bg-espresso text-cream" : "text-mocha hover:bg-sand"}`}><GridIcon /></button>
              <button type="button" aria-pressed={view === "list"} aria-label={t.listing.viewList} title={t.listing.viewList} onClick={() => setView("list")} className={`grid size-8 place-items-center rounded-[6px] transition ${view === "list" ? "bg-espresso text-cream" : "text-mocha hover:bg-sand"}`}><ListIcon /></button>
            </div>
          </div>
        </div>
        {mode !== "category" && <div className={genericTitle ? "lg:mt-4" : "mt-4"}>{categoryNav}</div>}
      </header>

      {chips.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-2" aria-label="Active filters">
          {chips.map((c, i) => (
            <button key={i} type="button" onClick={c.remove} className="chip hover:border-espresso" aria-label={`Remove filter ${c.label}`}>{c.label}<CloseIcon width={14} height={14} /></button>
          ))}
          <button type="button" onClick={clearAll} className="text-sm font-semibold underline underline-offset-4">{t.listing.clearAll}</button>
        </div>
      )}

      <div className="mt-5 grid gap-8 lg:grid-cols-[236px_1fr] lg:gap-9">
        <aside className="hidden lg:block" aria-label="Filters"><div className="sticky top-28 max-h-[calc(100vh-8rem)] overflow-y-auto pr-2"><FilterPanel {...panelProps} /></div></aside>
        <section aria-label="Products">
          {results.length === 0 ? (
            <div className="rounded-card border border-dashed border-beige py-20 text-center">
              <p className="text-lg">{t.common.noResults}</p>
              {chips.length > 0 && <button type="button" onClick={clearAll} className="btn btn-primary mt-5">{t.listing.clearAll}</button>}
            </div>
          ) : (
            <>
              <ProductGrid products={shown} priorityCount={4} layout={view} />
              <div className="mt-12 text-center">
                <p className="text-sm text-taupe" role="status" aria-live="polite">{t.listing.showing(shown.length, results.length)}</p>
                {/* Invisible sentinel: the next batch is appended automatically as it approaches. */}
                {hasMore && <div ref={sentinelRef} aria-hidden className="mt-4 h-1" />}
              </div>
            </>
          )}
        </section>
      </div>

      <Modal open={drawer} onClose={() => setDrawer(false)} title={t.listing.filters} variant="center">
        <FilterPanel {...panelProps} />
        <div className="sticky bottom-0 -mx-5 -mb-5 mt-6 flex gap-3 border-t border-sand bg-ivory p-4">
          <button type="button" className="btn btn-secondary flex-1" onClick={clearAll}>{t.listing.clearAll}</button>
          <button type="button" className="btn btn-primary flex-1" onClick={() => setDrawer(false)}>{t.listing.showResults(results.length)}</button>
        </div>
      </Modal>
    </div>
  );
}

interface PanelProps {
  mode: ListingProps["mode"]; category?: string; f: Filters; facets: ReturnType<typeof buildFacets>; hasRatings: boolean;
  setParams: (m: (p: URLSearchParams) => void) => void; toggleAttr: (id: string, v: string) => void; categories: Category[];
  currency: string; products: Product[]; reviews: Review[]; columns?: boolean;
  categoryCounts: Record<string, number>; totalCount: number;
}

function FilterSection({ title, children, open = true }: { title: string; children: React.ReactNode; open?: boolean }) {
  return (
    <details open={open} className="group border-b border-sand py-3.5 last:border-b-0">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-[0.82rem] font-semibold text-espresso [&::-webkit-details-marker]:hidden">
        {title}
        <ChevronDown className="shrink-0 text-taupe transition group-open:rotate-180" width={15} height={15} />
      </summary>
      <div className="pt-3.5">{children}</div>
    </details>
  );
}

function FilterPanel({ mode, category, f, facets, hasRatings, setParams, toggleAttr, categories, currency, products, reviews, columns, categoryCounts, totalCount }: PanelProps) {
  const topCats = categories.filter((c) => c.visible && !c.parentId);
  const sale = products.filter(onSale).length;
  const rated = hasRatings ? [4, 3].filter((r) => products.some((p) => (ratingSummary(reviews, p.id)?.avg ?? 0) >= r)) : [];
  const navRow = (href: string, label: string, count: number, active: boolean, item?: Category) => (
    <li key={href}>
      <Link
        href={href} aria-current={active ? "page" : undefined}
        className={`flex min-h-9 items-center gap-2.5 rounded-[8px] px-2 text-[0.85rem] transition ${active ? "bg-sand font-semibold text-espresso" : "text-mocha hover:bg-sand/60 hover:text-espresso"}`}
      >
        <span className={active ? "text-espresso" : "text-taupe"}>
          <CategoryIcon icon={item?.icon} slug={item?.slug ?? "all"} />
        </span>
        <span className="min-w-0 flex-1 truncate">{label}</span>
        <span className="shrink-0 text-[0.75rem] tabular-nums text-taupe">({count})</span>
      </Link>
    </li>
  );

  return (
    <div className={columns ? "grid gap-8 md:grid-cols-3" : "space-y-6"}>
      <section aria-labelledby="f-shop">
        <h2 id="f-shop" className="mb-2 text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-taupe">{t.listing.shopByCategory}</h2>
        <ul className="space-y-0.5">
          {navRow("/search", t.listing.allProducts, totalCount, !category)}
          {topCats.map((c) => navRow(`/category/${c.slug}`, c.name, categoryCounts[c.id] ?? 0, category === c.id, c))}
        </ul>
      </section>

      <section aria-labelledby="f-by" className={columns ? "" : "border-t border-sand pt-5"}>
        <h2 id="f-by" className="text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-taupe">{t.listing.filterBy}</h2>
        <div className="mt-1">
          <FilterSection title={t.listing.priceRange}>
            <PriceRange products={products} currency={currency} min={f.min} max={f.max} setParams={setParams} />
          </FilterSection>

          {facets.map(({ attribute, values }) => (
            <FilterSection key={attribute.id} title={attribute.name}>
              {attribute.type === "color" ? (
                <ul className="flex flex-wrap gap-2">
                  {values.map((v) => {
                    const on = (f.attrs[attribute.id] ?? []).includes(v.value);
                    return (
                      <li key={v.value}>
                        <button type="button" aria-pressed={on} title={`${v.value} (${v.count})`} onClick={() => toggleAttr(attribute.id, v.value)} className={`grid size-8 place-items-center rounded-full border transition ${on ? "border-espresso" : "border-transparent hover:border-beige"}`}>
                          <span className="size-6 rounded-full border border-black/15" style={{ background: v.swatch }} /><span className="sr-only">{v.value}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <ul className="flex flex-wrap gap-1.5">
                  {values.map((v) => {
                    const on = (f.attrs[attribute.id] ?? []).includes(v.value);
                    return (
                      <li key={v.value}>
                        <button type="button" aria-pressed={on} title={`${v.value} (${v.count})`} onClick={() => toggleAttr(attribute.id, v.value)} className={`inline-flex min-h-8 min-w-9 items-center justify-center rounded-[8px] border px-2.5 text-[0.75rem] font-medium transition ${on ? "border-espresso bg-espresso text-cream" : "border-beige bg-ivory text-mocha hover:border-espresso"}`}>{v.value}</button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </FilterSection>
          ))}

          <FilterSection title={t.listing.availability}>
            <label className="flex min-h-9 cursor-pointer items-center gap-2.5 pl-1 text-[0.85rem] text-mocha transition-colors hover:text-espresso"><input type="checkbox" className="check" checked={!!f.inStock} onChange={(e) => setParams((p) => e.target.checked ? p.set("stock", "1") : p.delete("stock"))} /> <span>{t.listing.inStockOnly}</span></label>
            {mode !== "offers" && sale > 0 && <label className="flex min-h-9 cursor-pointer items-center gap-2.5 pl-1 text-[0.85rem] text-mocha transition-colors hover:text-espresso"><input type="checkbox" className="check" checked={!!f.onSale} onChange={(e) => setParams((p) => e.target.checked ? p.set("sale", "1") : p.delete("sale"))} /> <span>{t.listing.onSaleOnly} <span className="text-taupe">({sale})</span></span></label>}
          </FilterSection>

          {rated.length > 0 && (
            <FilterSection title={t.listing.rating}>
              {rated.map((r) => <label key={r} className="flex min-h-9 cursor-pointer items-center gap-2.5 pl-1 text-[0.85rem] text-mocha transition-colors hover:text-espresso"><input type="radio" name="rating" className="radio" checked={f.minRating === r} onChange={() => setParams((p) => p.set("rating", String(r)))} /> <span>{r}★ &amp; up</span></label>)}
            </FilterSection>
          )}
        </div>
      </section>
    </div>
  );
}

function PriceRange({ products, currency, min, max, setParams }: {
  products: Product[]; currency: string; min?: number; max?: number; setParams: (m: (p: URLSearchParams) => void) => void;
}) {
  const bounds = useMemo(() => {
    const prices = products.flatMap((p) => { const r = priceRange(p); return [r.min, r.max]; });
    if (!prices.length) return { lo: 0, hi: 5000 };
    const lo = Math.floor(Math.min(...prices));
    const hi = Math.max(Math.ceil(Math.max(...prices)), lo + 1);
    return { lo, hi };
  }, [products]);
  // Local draft while dragging; it is discarded as soon as the URL filters or price bounds change.
  const [draft, setDraft] = useState<{ min?: number; max?: number; lo: number; hi: number; low: number; high: number } | null>(null);
  const draftMatches = draft !== null && draft.min === min && draft.max === max && draft.lo === bounds.lo && draft.hi === bounds.hi;
  const low = draft && draftMatches ? draft.low : Math.min(Math.max(min ?? bounds.lo, bounds.lo), bounds.hi);
  const high = draft && draftMatches ? draft.high : Math.max(Math.min(max ?? bounds.hi, bounds.hi), bounds.lo);
  const update = (nextLow: number, nextHigh: number) => setDraft({ min, max, lo: bounds.lo, hi: bounds.hi, low: nextLow, high: nextHigh });

  const span = bounds.hi - bounds.lo || 1;
  const pct = (v: number) => Math.min(100, Math.max(0, ((v - bounds.lo) / span) * 100));
  const apply = () => setParams((p) => {
    if (low > bounds.lo) p.set("min", String(Math.round(low))); else p.delete("min");
    if (high < bounds.hi) p.set("max", String(Math.round(high))); else p.delete("max");
  });

  return (
    <div>
      <div className="range-dual relative h-5">
        <div className="pointer-events-none absolute inset-x-0 top-1/2 h-[3px] -translate-y-1/2 rounded-full bg-beige" />
        <div className="pointer-events-none absolute top-1/2 h-[3px] -translate-y-1/2 rounded-full bg-espresso" style={{ left: `${pct(low)}%`, right: `${100 - pct(high)}%` }} />
        <input
          type="range" min={bounds.lo} max={bounds.hi} step={1} value={low} aria-label={t.listing.min}
          style={{ zIndex: low <= bounds.lo ? 3 : 1 }}
          onChange={(e) => update(Math.min(Number(e.target.value), high), high)}
          onPointerUp={apply} onTouchEnd={apply} onKeyUp={apply}
        />
        <input
          type="range" min={bounds.lo} max={bounds.hi} step={1} value={high} aria-label={t.listing.max}
          style={{ zIndex: 2 }}
          onChange={(e) => update(low, Math.max(Number(e.target.value), low))}
          onPointerUp={apply} onTouchEnd={apply} onKeyUp={apply}
        />
      </div>
      <div className="mt-2 flex items-center justify-between text-xs text-taupe">
        <span>{currency}{Math.round(low)}</span>
        <span>{currency}{Math.round(high)}</span>
      </div>
    </div>
  );
}
