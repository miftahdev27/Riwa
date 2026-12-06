import { NextResponse } from "next/server";
import { isOwnerRequest } from "@/lib/server/auth";
import { AdminInputError, readAdminCustomers } from "@/lib/server/admin-store";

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
    const result = await readAdminCustomers({
      page: numberParam(params.get("page"), 1),
      pageSize: numberParam(params.get("pageSize"), 25),
      q: params.get("q") || undefined,
    });
    return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AdminInputError) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ error: "Customers are temporarily unavailable." }, { status: 503 });
  }
}
