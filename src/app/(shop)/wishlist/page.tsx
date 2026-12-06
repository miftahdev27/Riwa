import type { Metadata } from "next";
import { WishlistView } from "@/components/shop/MiscViews";
export const metadata: Metadata = { title: "Wishlist" };
export default function Page() { return <WishlistView />; }
