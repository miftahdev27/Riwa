import type { ReactNode } from "react";
import { Header } from "@/components/shop/Header";
import { Footer } from "@/components/shop/Footer";
import { MobileBottomNav } from "@/components/shop/MobileBottomNav";

export default function ShopLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[200] focus:rounded-ctl focus:bg-ivory focus:px-4 focus:py-2">Skip to content</a>
      <Header />
      <main id="main" className="min-h-[60vh] pb-20 lg:pb-0">{children}</main>
      <Footer />
      <MobileBottomNav />
    </>
  );
}
