import { NextResponse } from "next/server";
import type { Order, OrderStatus } from "@/lib/types";
import { isOwnerRequest, sameOriginRequest } from "@/lib/server/auth";
import { AdminInputError, readAdminOrder, updateAdminOrder, type OrderPatch } from "@/lib/server/admin-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const STATUSES: OrderStatus[] = ["pending", "confirmed", "processing", "shipped", "delivered", "cancelled"];

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!isOwnerRequest(request)) return NextResponse.json({ error: "Owner authentication required." }, { status: 401 });
  const { id } = await params;
  try {
    const detail = await readAdminOrder(id);
    if (!detail) return NextResponse.json({ error: "Order not found." }, { status: 404 });
    return NextResponse.json(detail, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Order is temporarily unavailable." }, { status: 503 });
  }
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!sameOriginRequest(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  if (!isOwnerRequest(request)) return NextResponse.json({ error: "Owner authentication required." }, { status: 401 });
  const { id } = await params;
  try {
    const body = await request.json() as { status?: unknown; notes?: unknown; courier?: unknown };
    const patch: OrderPatch = {};
    if (body.status !== undefined) {
      if (typeof body.status !== "string" || !STATUSES.includes(body.status as OrderStatus)) {
        return NextResponse.json({ error: "Unknown order status." }, { status: 400 });
      }
      patch.status = body.status as OrderStatus;
    }
    if (body.notes !== undefined) {
      if (typeof body.notes !== "string" || body.notes.length > 1000) {
        return NextResponse.json({ error: "Order notes must be 1000 characters or fewer." }, { status: 400 });
      }
      patch.notes = body.notes;
    }
    if (body.courier !== undefined) {
      if (typeof body.courier !== "object" || body.courier === null) {
        return NextResponse.json({ error: "Courier must be an object." }, { status: 400 });
      }
      const raw = body.courier as Record<string, unknown>;
      const providers = ["", "Pathao", "Steadfast", "RedX", "Other"];
      if (typeof raw.provider !== "string" || !providers.includes(raw.provider)) {
        return NextResponse.json({ error: "Unknown courier provider." }, { status: 400 });
      }
      const reference = typeof raw.reference === "string" ? raw.reference.slice(0, 160) : "";
      const dispatchDate = typeof raw.dispatchDate === "string" ? raw.dispatchDate.slice(0, 10) : "";
      const trackingUrl = typeof raw.trackingUrl === "string" ? raw.trackingUrl.slice(0, 500) : "";
      if (dispatchDate && !/^\d{4}-\d{2}-\d{2}$/.test(dispatchDate)) {
        return NextResponse.json({ error: "Dispatch date must use YYYY-MM-DD." }, { status: 400 });
      }
      patch.courier = { provider: raw.provider as Order["courier"]["provider"], reference, dispatchDate, trackingUrl };
    }
    if (!Object.keys(patch).length) return NextResponse.json({ error: "Nothing to update." }, { status: 400 });
    const order = await updateAdminOrder(id, patch);
    if (!order) return NextResponse.json({ error: "Order not found." }, { status: 404 });
    return NextResponse.json({ order }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AdminInputError) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ error: "Could not update the order." }, { status: 503 });
  }
}
