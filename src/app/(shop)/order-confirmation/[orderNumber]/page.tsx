import type { Metadata } from "next";
import { OrderConfirmation } from "@/components/shop/MiscViews";
export const metadata: Metadata = { title: "Order confirmation", robots: { index: false } };
export default async function Page({ params }: { params: Promise<{ orderNumber: string }> }) {
  const { orderNumber } = await params;
  return <OrderConfirmation orderNumber={decodeURIComponent(orderNumber)} />;
}
