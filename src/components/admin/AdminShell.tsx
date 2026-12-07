"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Logo } from "@/components/brand/Logo";
import { MenuIcon } from "@/components/ui/icons";
import { Modal } from "@/components/ui/Modal";
import { jsonBody, requestError } from "./ui";

const NAV: { group: string; items: { href: string; label: string }[] }[] = [
  { group: "Overview", items: [{ href: "/admin", label: "Dashboard" }, { href: "/admin/reports", label: "Reports" }] },
  { group: "Catalogue", items: [
    { href: "/admin/products", label: "Products" }, { href: "/admin/categories", label: "Categories" }, { href: "/admin/attributes", label: "Attributes & options" },
    { href: "/admin/variants", label: "Variants & stock" }, { href: "/admin/media", label: "Media library" } ] },
  { group: "Sales", items: [
    { href: "/admin/orders", label: "Orders" }, { href: "/admin/customers", label: "Customers" }, { href: "/admin/coupons", label: "Coupons" }, { href: "/admin/reviews", label: "Reviews" } ] },
  { group: "Storefront", items: [
    { href: "/admin/homepage", label: "Homepage builder" }, { href: "/admin/pages", label: "Content pages" }, { href: "/admin/navigation", label: "Navigation & footer" } ] },
  { group: "Settings", items: [
    { href: "/admin/shipping", label: "Shipping" }, { href: "/admin/payments", label: "Payments" }, { href: "/admin/settings", label: "Store settings" } ] },
];

function Nav({ onNavigate }: { onNavigate?: () => void }) {
  const path = usePathname();
  return <nav aria-label="Admin" className="space-y-6">
    {NAV.map((group) => <div key={group.group}>
      <p className="eyebrow mb-2 px-3">{group.group}</p>
      <ul className="space-y-0.5">{group.items.map((item) => {
        const active = item.href === "/admin" ? path === "/admin" : path.startsWith(item.href);
        return <li key={item.href}><Link href={item.href} onClick={onNavigate} aria-current={active ? "page" : undefined} className={`block rounded-ctl px-3 py-2 text-sm ${active ? "bg-espresso font-semibold text-cream" : "text-mocha hover:bg-sand"}`}>{item.label}</Link></li>;
      })}</ul>
    </div>)}
  </nav>;
}

export function AdminShell({ children }: { children: ReactNode }) {
  const [state, setState] = useState<"checking" | "in" | "out">("checking");
  const [menu, setMenu] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/api/admin/auth", { cache: "no-store" }).then((response) => jsonBody<{ authenticated?: boolean }>(response)).then((body) => {
      setState(body?.authenticated ? "in" : "out");
      if (body?.authenticated) window.dispatchEvent(new Event("riwa-store-refresh"));
    }).catch(() => setState("out"));
  }, []);

  // Any admin request that comes back 401 sends the Owner back to this sign-in form instead of
  // leaving the dashboard stuck on a "session required" error until a manual reload.
  useEffect(() => {
    const expired = () => setState("out");
    window.addEventListener("riwa-admin-unauthorized", expired);
    return () => window.removeEventListener("riwa-admin-unauthorized", expired);
  }, []);

  async function signIn(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const response = await fetch("/api/admin/auth", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, password }) });
      const body = await jsonBody<{ error?: string }>(response);
      if (!response.ok) throw new Error(requestError(response, body, "Could not sign in"));
      setPassword(""); setState("in"); window.dispatchEvent(new Event("riwa-store-refresh"));
    } catch (e) { setError(e instanceof Error ? e.message : "Could not sign in."); }
    finally { setBusy(false); }
  }

  async function signOut() {
    await fetch("/api/admin/auth", { method: "DELETE" }).catch(() => undefined);
    setState("out");
    window.dispatchEvent(new Event("riwa-store-refresh"));
  }

  if (state === "checking") return <div className="grid min-h-screen place-items-center text-taupe">Checking Owner access…</div>;

  if (state === "out") return <div className="grid min-h-screen place-items-center bg-cream p-5">
    <form onSubmit={signIn} className="card w-full max-w-md space-y-5 p-7 sm:p-9">
      <Logo className="justify-center" />
      <div className="text-center"><h1 className="font-display text-3xl font-semibold">Owner sign in</h1><p className="mt-2 text-sm text-mocha">Sign in to manage the RIWA store, catalogue and orders.</p></div>
      <div><label htmlFor="owner-email" className="label">Owner email</label><input id="owner-email" type="email" autoComplete="username" className="input" value={email} onChange={(event) => setEmail(event.target.value)} required /></div>
      <div><label htmlFor="owner-password" className="label">Password</label><input id="owner-password" type="password" autoComplete="current-password" className="input" value={password} onChange={(event) => setPassword(event.target.value)} required /></div>
      {error && <p role="alert" className="err">{error}</p>}
      <button className="btn btn-primary w-full" type="submit" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
      <Link href="/" className="block text-center text-sm underline">Back to storefront</Link>
    </form>
  </div>;

  return <div className="min-h-screen lg:grid lg:grid-cols-[260px_1fr]">
    <aside className="sticky top-0 hidden h-screen overflow-y-auto border-r border-sand bg-ivory p-5 lg:block">
      <Link href="/admin" className="mb-8 block"><Logo /></Link>
      <Nav />
      <Link href="/" className="mt-8 block px-3 text-sm underline">View storefront ↗</Link>
      <button className="mt-3 block px-3 text-sm text-taupe underline" onClick={signOut}>Sign out</button>
    </aside>
    <div className="min-w-0">
      <div className="sticky top-0 z-30 flex items-center gap-2 border-b border-sand bg-ivory px-3 py-2 lg:hidden">
        <button className="grid size-11 place-items-center rounded-full hover:bg-sand" aria-label="Open admin menu" onClick={() => setMenu(true)}><MenuIcon /></button>
        <Logo mark />
        <button className="ml-auto px-3 text-sm underline" onClick={signOut}>Sign out</button>
      </div>
      <main className="mx-auto max-w-[1200px] p-4 md:p-8">{children}</main>
    </div>
    <Modal open={menu} onClose={() => setMenu(false)} title="Admin menu" variant="left"><Nav onNavigate={() => setMenu(false)} /><button className="mt-6 text-sm underline" onClick={signOut}>Sign out</button></Modal>
  </div>;
}
