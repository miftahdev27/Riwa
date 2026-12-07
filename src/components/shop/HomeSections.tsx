"use client";
import Link from "next/link";
import { useStore } from "@/state/context";
import { Img } from "@/components/ui/Img";
import { ArrowRight } from "@/components/ui/icons";
import { ProductGrid } from "./ProductCard";
import { isPublished, onSale, sortProducts } from "@/lib/catalog";
import type { HomeSection, Product } from "@/lib/types";

function Heading({ s }: { s: HomeSection }) {
  if (!s.title && !s.subtitle) return null;
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-3">
      <div>
        {s.title && <h2 className="text-3xl font-semibold md:text-4xl">{s.title}</h2>}
        {s.subtitle && <p className="mt-1 max-w-xl text-mocha">{s.subtitle}</p>}
      </div>
      {s.ctaHref && s.ctaLabel && s.type !== "hero" && (
        <Link href={s.ctaHref} className="inline-flex items-center gap-1.5 text-sm font-semibold underline underline-offset-4">{s.ctaLabel} <ArrowRight /></Link>
      )}
    </div>
  );
}

function Hero({ s }: { s: HomeSection }) {
  return (
    <section aria-label={s.title} className="relative isolate overflow-hidden bg-espresso">
      {/* The photo always fills its frame (cropping if needed) so no empty strip in a second colour shows around it.
          The copy sits on top of it, so no separate text block is added. */}
      <div className={`relative w-full ${s.image ? "aspect-[3/2] lg:aspect-auto lg:min-h-[680px]" : "min-h-[300px]"}`}>
        {s.image && (
          <Img src={s.image} alt="" sizes="100vw" priority fit="object-cover" className="object-[60%_30%] lg:object-[70%_30%]" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-espresso/90 via-espresso/30 to-transparent lg:bg-gradient-to-r lg:from-espresso/80 lg:via-espresso/20 lg:to-transparent" />
        <div className="absolute inset-0 flex items-end lg:items-center">
          <div className="container-x w-full pb-5 sm:pb-7 lg:py-0">
            <div className="max-w-xl text-cream">
              {s.eyebrow && <p className="eyebrow !text-beige text-[0.6rem] sm:text-[0.7rem]">{s.eyebrow}</p>}
              <h1 className="mt-1 text-[1.2rem] font-medium leading-[1.16] sm:mt-2 sm:text-3xl md:text-4xl lg:mt-3 lg:text-7xl lg:leading-[1.05]">{s.title}</h1>
              {s.subtitle && <p className="mt-1.5 line-clamp-2 max-w-md text-[0.72rem] leading-snug text-cream/85 sm:mt-2 sm:line-clamp-none sm:text-sm md:text-base lg:mt-5 lg:text-lg lg:leading-relaxed">{s.subtitle}</p>}
              <div className="mt-2.5 flex flex-wrap gap-2 sm:mt-4 lg:mt-8">
                {s.ctaLabel && s.ctaHref && <Link href={s.ctaHref} className="btn btn-light min-h-8 px-3 text-[0.72rem] sm:min-h-10 sm:px-4 sm:text-sm">{s.ctaLabel}</Link>}
                {s.secondaryLabel && s.secondaryHref && <Link href={s.secondaryHref} className="btn min-h-8 border-cream/60 px-3 text-[0.72rem] text-cream hover:bg-cream/10 sm:min-h-10 sm:px-4 sm:text-sm">{s.secondaryLabel}</Link>}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function Tiles({ s }: { s: HomeSection }) {
  return (
    <section className="container-x pt-16 md:pt-24">
      <Heading s={s} />
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-5">
        {s.items?.map((it, i) => (
          <li key={i}>
            <Link href={it.href || "#"} className="group relative block aspect-[3/4] overflow-hidden rounded-card bg-sand">
              {it.image && <Img src={it.image} alt="" sizes="(min-width:768px) 25vw, 50vw" className="transition duration-500 group-hover:scale-105" />}
              <span className="absolute inset-0 bg-gradient-to-t from-espresso/70 via-transparent to-transparent" />
              <span className="absolute inset-x-4 bottom-4 text-cream">
                <span className="block font-display text-2xl font-medium">{it.title}</span>
                {it.subtitle && <span className="block text-sm text-cream/80">{it.subtitle}</span>}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Categories({ s }: { s: HomeSection }) {
  const { data } = useStore();
  const cats = (s.categoryIds ?? []).map((id) => data.categories.find((c) => c.id === id)).filter((c) => c && c.visible);
  return (
    <section className="container-x pt-16 md:pt-24">
      <Heading s={s} />
      <ul className="grid grid-cols-3 gap-x-3 gap-y-6 sm:grid-cols-5 xl:grid-cols-9">
        {cats.map((c) => c && (
          <li key={c.id}>
            <Link href={`/category/${c.slug}`} className="group block text-center">
              <span className="relative block aspect-square overflow-hidden rounded-card bg-sand"><Img src={c.image} alt="" sizes="(min-width:1280px) 11vw, 30vw" className="transition duration-500 group-hover:scale-105" /></span>
              <span className="mt-2 block text-sm font-medium leading-tight">{c.name}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function pick(s: HomeSection, products: Product[]): Product[] {
  const live = products.filter((p) => isPublished(p));
  if (s.type === "collection") return (s.productIds ?? []).map((id) => live.find((p) => p.id === id)).filter((p): p is Product => !!p);
  const limit = s.limit ?? 8;
  if (s.source === "newest") return sortProducts(live, "newest").slice(0, limit);
  if (s.source === "sale") return live.filter(onSale).slice(0, limit);
  return live.filter((p) => p.featured).slice(0, limit);
}

function Products({ s }: { s: HomeSection }) {
  const { data } = useStore();
  const items = pick(s, data.products);
  if (!items.length) return null;
  return (
    <section className="container-x pt-16 md:pt-24">
      <Heading s={s} />
      <ProductGrid products={items} />
    </section>
  );
}

function Promos({ s }: { s: HomeSection }) {
  return (
    <section className="container-x pt-16 md:pt-24">
      <Heading s={s} />
      <ul className="grid gap-4 md:grid-cols-2 md:gap-6">
        {s.items?.map((it, i) => (
          <li key={i}>
            <Link href={it.href || "#"} className="group relative flex aspect-[4/3] items-end overflow-hidden rounded-card bg-sand md:aspect-[16/10]">
              {it.image && <Img src={it.image} alt="" sizes="(min-width:768px) 50vw, 100vw" className="transition duration-700 group-hover:scale-105" />}
              <span className="absolute inset-0 bg-gradient-to-t from-espresso/75 via-espresso/10 to-transparent" />
              <span className="relative p-6 text-cream md:p-8">
                <span className="block font-display text-3xl font-medium">{it.title}</span>
                {it.subtitle && <span className="mt-1 block max-w-xs text-sm text-cream/85">{it.subtitle}</span>}
                {it.ctaLabel && <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold underline underline-offset-4">{it.ctaLabel} <ArrowRight /></span>}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Services({ s }: { s: HomeSection }) {
  return (
    <section className="container-x pt-16 md:pt-24">
      <Heading s={s} />
      <ul className="grid gap-px overflow-hidden rounded-card border border-sand bg-sand sm:grid-cols-2 lg:grid-cols-4">
        {s.items?.map((it, i) => (
          <li key={i} className="bg-ivory p-6">
            <h3 className="font-sans text-base font-semibold">{it.title}</h3>
            {it.text && <p className="mt-1 text-sm text-mocha">{it.text}</p>}
          </li>
        ))}
      </ul>
    </section>
  );
}


export function HomeSections() {
  const { data } = useStore();
  return (
    <>
      {data.homepage.filter((s) => s.visible).map((s) => {
        switch (s.type) {
          case "hero": return <Hero key={s.id} s={s} />;
          case "tiles": return <Tiles key={s.id} s={s} />;
          case "categories": return <Categories key={s.id} s={s} />;
          case "collection": case "rail": return <Products key={s.id} s={s} />;
          case "promos": return <Promos key={s.id} s={s} />;
          case "services": return <Services key={s.id} s={s} />;
          default: return null;
        }
      })}
    </>
  );
}
