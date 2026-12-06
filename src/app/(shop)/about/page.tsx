import type { Metadata } from "next";
import { CmsPageView } from "@/components/shop/MiscViews";
export const metadata: Metadata = { title: "About" };
export default function Page() { return <CmsPageView slug="about" />; }
