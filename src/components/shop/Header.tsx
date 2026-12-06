"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState, type FormEvent } from "react";
import { useStore } from "@/state/context";
import { Logo } from "@/components/brand/Logo";
import { BagIcon, ChevronDown, HeartIcon, MenuIcon, SearchIcon, UserIcon } from "@/components/ui/icons";
import { Modal } from "@/components/ui/Modal";
import type { NavItem } from "@/lib/types";
import { trackMetaEvent } from "@/lib/meta-pixel";

function SearchBox({ className = "", onDone }: { className?: string; onDone?: () => void }) {
  const router = useRouter();
  const id = useId();
  const [q, setQ] = useState("");
  function submit(e: FormEvent) {
    e.preventDefault();
    if (q.trim()) trackMetaEvent("Search", { search_string: q.trim() });
    router.push(q.trim() ? `/search?q=${encodeURIComponent(q.trim())}` : "/search");
    onDone?.();
  }
  return (
    <form onSubmit={submit} role="search" className={`relative ${className}`}>
      <label htmlFor={id} className="sr-only">Search products</label>
      <input id={id} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search products" className="input !min-h-10 !rounded-full !bg-ivory !pl-10 !text-sm" />
      <button type="submit" aria-label="Search" className="absolute left-1 top-1/2 grid size-9 -translate-y-1/2 place-items-center text-taupe"><SearchIcon width={20} height={20} /></button>
    </form>
  );
}

function IconLink({ href, label, count, children }: { href: string; label: string; count?: number; children: React.ReactNode }) {
  return (
    <Link href={href} aria-label={count ? `${label} (${count})` : label} className="relative grid size-10 place-items-center rounded-full hover:bg-sand sm:size-11">
      {children}
      {!!count && <span className="absolute right-0.5 top-0.5 grid min-w-[18px] place-items-center rounded-full bg-espresso px-1 text-[0.65rem] font-semibold leading-[18px] text-cream">{count}</span>}
    </Link>
  );
}

export function Header() {
  const { data, cartCount, wishlist } = useStore();
  const [menu, setMenu] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const nav = data.navigation.header.filter((n) => n.visible);
  const s = data.settings;
  const wordmark = s.logoTextMode === "image" && s.logoTextImage ? s.logoTextImage : "";

  return (
    <header className="sticky top-0 z-40 border-b border-sand bg-cream/95 backdrop-blur">
      <div className="container-x flex h-[60px] items-center gap-2.5 sm:h-16 sm:gap-3 lg:h-[76px] lg:gap-8">
        <button type="button" className="grid size-10 place-items-center rounded-full hover:bg-sand lg:hidden" aria-label="Open menu" onClick={() => setMenu(true)}><MenuIcon /></button>
        <Link href="/" aria-label={`${s.storeName} home`} className="mx-auto min-w-0 lg:mx-0"><Logo name={s.storeName} image={s.logoImage} textImage={wordmark} /></Link>

        <nav aria-label="Main" className="mx-auto hidden lg:block">
          <ul className="flex items-center gap-1 xl:gap-3">
            {nav.map((n) => (
              <li key={n.id} className="group relative">
                <Link href={n.href} className="inline-flex min-h-11 items-center gap-1 rounded-ctl px-3 text-[0.92rem] font-medium hover:bg-sand">
                  {n.label}{n.children?.some((c) => c.visible) && <ChevronDown />}
                </Link>
                {n.children?.some((c) => c.visible) && (
                  <ul className="invisible absolute left-0 top-full min-w-52 rounded-card border border-sand bg-ivory p-2 opacity-0 shadow-xl transition group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100">
                    {n.children.filter((c) => c.visible).map((c) => (
                      <li key={c.id}><Link href={c.href} className="block rounded-ctl px-3 py-2 text-sm hover:bg-sand">{c.label}</Link></li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        </nav>

        <SearchBox className="hidden w-56 lg:block xl:w-72" />
        <div className="flex items-center gap-0.5">
          <span className="lg:hidden"><button type="button" onClick={() => setSearchOpen(true)} aria-label="Search" className="relative grid size-10 place-items-center rounded-full hover:bg-sand sm:size-11"><SearchIcon width={20} height={20} /></button></span>
          <span className="hidden lg:block"><IconLink href="/account" label="Account"><UserIcon /></IconLink></span>
          <IconLink href="/wishlist" label="Wishlist" count={wishlist.length}><HeartIcon /></IconLink>
          <IconLink href="/cart" label="Cart" count={cartCount}><BagIcon /></IconLink>
        </div>
      </div>

      <Modal open={searchOpen} onClose={() => setSearchOpen(false)} title="Search products" variant="top">
        <SearchBox onDone={() => setSearchOpen(false)} />
        <p className="hint mt-3">Type a product, category or colour, then press Search.</p>
      </Modal>

      <Modal open={menu} onClose={() => setMenu(false)} title="Menu" variant="left">
        <ul className="space-y-1">
          {nav.map((n) => <MobileItem key={n.id} item={n} onNavigate={() => setMenu(false)} />)}
        </ul>
        <div className="mt-6 grid gap-1 border-t border-sand pt-4 text-sm">
          <Link href="/account" onClick={() => setMenu(false)} className="py-2">Account</Link>
          <Link href="/wishlist" onClick={() => setMenu(false)} className="py-2">Wishlist</Link>
          <Link href="/contact" onClick={() => setMenu(false)} className="py-2">Contact</Link>
        </div>
      </Modal>
    </header>
  );
}

function MobileItem({ item, onNavigate }: { item: NavItem; onNavigate: () => void }) {
  const kids = item.children?.filter((c) => c.visible) ?? [];
  return (
    <li>
      <Link href={item.href} onClick={onNavigate} className="block rounded-ctl px-2 py-2.5 text-base font-medium hover:bg-sand">{item.label}</Link>
      {kids.length > 0 && (
        <ul className="ml-3 border-l border-sand pl-3">
          {kids.map((c) => <li key={c.id}><Link href={c.href} onClick={onNavigate} className="block py-2 text-sm text-mocha">{c.label}</Link></li>)}
        </ul>
      )}
    </li>
  );
}
