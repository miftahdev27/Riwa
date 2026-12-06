import { NextResponse } from "next/server";
import { isOwnerRequest } from "@/lib/server/auth";
import { AdminInputError, readAdminOrders } from "@/lib/server/admin-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function numberParam(value: string | null, fallback: number): number {
  if (!value) return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export async function GET(request: Request) {
  if (!isOwnerRequest(request)) return NextResponse.json({ error: "Owner authentication required." }, { status: 401 });
  const params = new URL(request.url).searchParams;
  try {
    const page = await readAdminOrders({
      page: numberParam(params.get("page"), 1),
      pageSize: numberParam(params.get("pageSize"), 25),
      status: params.get("status") || undefined,
      q: params.get("q") || undefined,
      zone: params.get("zone") || undefined,
      phone: params.get("phone") || undefined,
      from: params.get("from") || undefined,
      to: params.get("to") || undefined,
    });
    return NextResponse.json(page, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AdminInputError) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ error: "Orders are temporarily unavailable." }, { status: 503 });
  }
}
