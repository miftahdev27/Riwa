import type { Metadata } from "next";
import { CmsPageView } from "@/components/shop/MiscViews";
export const metadata: Metadata = { title: "Contact" };
export default function Page() { return <CmsPageView slug="contact" />; }
