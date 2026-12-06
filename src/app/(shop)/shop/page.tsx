import type { Metadata } from "next";
import { ProductListing } from "@/components/shop/ProductListing";

export const metadata: Metadata = { title: "Shop" };
export default function ShopPage() {
  return <ProductListing mode="search" />;
}
