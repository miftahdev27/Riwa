import type { Metadata } from "next";
import { ProductListing } from "@/components/shop/ProductListing";

export const metadata: Metadata = { title: "Offers" };
export default function OffersPage() {
  return <ProductListing mode="offers" />;
}
