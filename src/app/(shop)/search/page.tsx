import type { Metadata } from "next";
import { ProductListing } from "@/components/shop/ProductListing";

export const metadata: Metadata = { title: "Search" };
export default function SearchPage() {
  return <ProductListing mode="search" />;
}
