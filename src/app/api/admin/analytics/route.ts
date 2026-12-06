import { NextResponse } from "next/server";
import { isOwnerRequest } from "@/lib/server/auth";
import { AdminInputError, readAdminAnalytics } from "@/lib/server/admin-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!isOwnerRequest(request)) return NextResponse.json({ error: "Owner authentication required." }, { status: 401 });
  const params = new URL(request.url).searchParams;
  try {
    const top = Number(params.get("top") ?? 5);
    const result = await readAdminAnalytics({
      from: params.get("from"),
      to: params.get("to"),
      top: Number.isFinite(top) ? top : 5,
    });
    return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AdminInputError) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ error: "Analytics are temporarily unavailable." }, { status: 503 });
  }
}
