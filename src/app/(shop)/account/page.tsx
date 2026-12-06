import type { Metadata } from "next";
import { AccountView } from "@/components/shop/MiscViews";
export const metadata: Metadata = { title: "Account" };
export default function Page() { return <AccountView />; }
