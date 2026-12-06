import type { Metadata } from "next";
import { AccountOrdersView } from "@/components/shop/MiscViews";
export const metadata: Metadata = { title: "My orders" };
export default function Page() { return <AccountOrdersView />; }
