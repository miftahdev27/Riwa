import { NextResponse } from "next/server";
import { readOrderByNumber } from "@/lib/server/store";
import { orderAccessCookieName, verifyOrderAccessToken } from "@/lib/server/order-access";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ orderNumber: string }> }) {
  const { orderNumber } = await params;
  const cookieName = orderAccessCookieName(orderNumber);
  const cookie = request.headers.get("cookie")?.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${cookieName}=`));
  const token = cookie ? decodeURIComponent(cookie.slice(cookieName.length + 1)) : "";
  if (!token || !verifyOrderAccessToken(token, orderNumber)) {
    return NextResponse.json({ error: "Order confirmation access is unavailable in this browser." }, { status: 404, headers: { "Cache-Control": "no-store" } });
  }
  try {
    // One indexed row instead of the catalogue plus every order ever placed.
    const order = await readOrderByNumber(orderNumber);
    if (!order) return NextResponse.json({ error: "Order not found." }, { status: 404, headers: { "Cache-Control": "no-store" } });
    return NextResponse.json({ order }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Order information is temporarily unavailable." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
