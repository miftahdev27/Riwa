"use client";
import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useStore } from "@/state/context";
import { BagIcon, FilterIcon } from "@/components/ui/icons";

function HomeGlyph() { return <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z" /></svg>; }
function ShopGlyph() { return <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5.9 4.9h12.2l1.3 4.5H4.6l1.3-4.5Z" /><path d="M5.4 9.4v9.5a1.4 1.4 0 0 0 1.4 1.4h10.4a1.4 1.4 0 0 0 1.4-1.4V9.4" /><path d="M9.6 20.3v-4.5a1.2 1.2 0 0 1 1.2-1.2h2.4a1.2 1.2 0 0 1 1.2 1.2v4.5" /></svg>; }
function GridGlyph() { return <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>; }

/** Pages that already render <ProductListing />, so the filter panel opens on top of them. */
const LISTING_PATHS = ["/shop", "/search", "/offers"];

export function MobileBottomNav() {
  const path = usePathname();
  const router = useRouter();
  const { cartCount } = useStore();
  const onListing = LISTING_PATHS.includes(path) || path.startsWith("/category/");

  // Opens the same filter panel the listing page uses (?filters=1), keeping the current search/category filters intact.
  const openFilters = () => {
    const params = new URLSearchParams(window.location.search);
    params.set("filters", "1");
    const base = onListing ? path : "/shop";
    const href = `${base}?${params.toString()}`;
    if (onListing) router.replace(href, { scroll: false });
    else router.push(href);
  };

  const items: { href: string; label: string; icon: ReactNode; count?: number }[] = [
    { href: "/", label: "Home", icon: <HomeGlyph /> },
    { href: "/shop", label: "Shop", icon: <ShopGlyph /> },
    { href: "/categories", label: "Categories", icon: <GridGlyph /> },
    { href: "/cart", label: "Cart", icon: <BagIcon width={21} height={21} />, count: cartCount },
  ];
  const itemClass = "relative mx-auto flex min-h-12 max-w-20 flex-col items-center justify-center gap-0.5 rounded-xl text-[0.61rem] font-medium";

  const navLink = (item: { href: string; label: string; icon: ReactNode; count?: number }) => {
    const active = item.href === "/" ? path === "/" : path === item.href || path.startsWith(item.href + "/");
    return (
      <li key={item.label}>
        <Link href={item.href} aria-current={active ? "page" : undefined} className={`${itemClass} ${active ? "text-espresso" : "text-taupe"}`}>
          <span className="relative">{item.icon}{!!item.count && <span className="absolute -right-2 -top-1 grid min-w-4 place-items-center rounded-full bg-espresso px-1 text-[0.55rem] font-bold leading-4 text-cream">{item.count}</span>}</span>
          <span>{item.label}</span>
          {active && <span className="absolute bottom-0 h-0.5 w-5 rounded-full bg-gold" />}
        </Link>
      </li>
    );
  };

  return (
    <nav aria-label="Mobile navigation" className="fixed inset-x-0 bottom-0 z-40 border-t border-sand bg-ivory/95 px-2 pt-2 shadow-[0_-5px_24px_rgba(42,29,22,0.06)] backdrop-blur lg:hidden" style={{ paddingBottom: "max(env(safe-area-inset-bottom), 8px)" }}>
      <ul className="mx-auto grid max-w-xl grid-cols-5">
        {items.slice(0, 3).map(navLink)}
        <li>
          <button type="button" onClick={openFilters} aria-label="Open filters" title="Filters" className={`${itemClass} text-taupe active:bg-sand/60`}>
            <FilterIcon width={21} height={21} />
            <span>Filter</span>
          </button>
        </li>
        {items.slice(3).map(navLink)}
      </ul>
    </nav>
  );
}
