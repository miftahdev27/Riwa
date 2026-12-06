import { NextResponse } from "next/server";
import { buildOrder, type BuildOrderResult } from "@/services/orders";
import { applyOrderToState, mutateCheckout, readPublicStoreState, safeCart } from "@/lib/server/store";
import { sendMetaPurchase } from "@/lib/server/meta-capi";
import { sameOriginRequest } from "@/lib/server/auth";
import { orderAccessCookie } from "@/lib/server/order-access";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!sameOriginRequest(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const contentLength = Number(request.headers.get("content-length") || 0);
  if (contentLength > 1_000_000) return NextResponse.json({ error: "Your cart request is too large." }, { status: 413 });
  try {
    const body = await request.json() as { cart?: unknown; input?: unknown };
    const cart = safeCart(body.cart);
    // This path reads the catalogue plus recent order numbers only and writes one order row, so a
    // checkout costs the same whether the shop has 90 orders or 90,000.
    const result = await mutateCheckout<BuildOrderResult>((current) => {
      const built = buildOrder(current, cart, body.input);
      if (!built.ok) return { next: current, result: built };
      const next = applyOrderToState(current, built.order);
      // Persist the customer id that applyOrderToState assigned, so the admin customer list stays
      // stable across reads instead of deriving a fresh random id for every order.
      const savedOrder = next.orders[0] ?? built.order;
      return { next, order: savedOrder, result: { ok: true, order: savedOrder } };
    });
    if (!result.ok) return NextResponse.json({ error: result.error, fields: result.fields }, { status: 400 });

    // The order and stock change have already committed. A marketing API failure must never undo an order.
    // The catalogue is already cached in-process, so this never re-reads the order table.
    try {
      const savedState = await readPublicStoreState();
      await sendMetaPurchase(result.order, savedState, request);
    } catch (error) {
      console.error("Order was saved, but the optional Meta Purchase signal could not be prepared:", error);
    }
    return NextResponse.json({ ok: true, order: result.order }, { status: 201, headers: { "Cache-Control": "no-store", "Set-Cookie": orderAccessCookie(result.order) } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not place the order.";
    const status = /cart|invalid/i.test(message) ? 400 : 503;
    return NextResponse.json({ error: message }, { status });
  }
}
