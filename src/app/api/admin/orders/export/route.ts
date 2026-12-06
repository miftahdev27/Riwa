import { NextResponse } from "next/server";
import { isOwnerRequest } from "@/lib/server/auth";
import { AdminInputError, adminOrdersCsv } from "@/lib/server/admin-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!isOwnerRequest(request)) return NextResponse.json({ error: "Owner authentication required." }, { status: 401 });
  const params = new URL(request.url).searchParams;
  try {
    const csv = await adminOrdersCsv({
      // This export is intentionally limited to pending orders only.
      status: "pending",
      q: params.get("q") || undefined,
      zone: params.get("zone") || undefined,
      phone: params.get("phone") || undefined,
      from: params.get("from") || undefined,
      to: params.get("to") || undefined,
    });
    const date = new Date().toISOString().slice(0, 10);
    return new NextResponse(`\uFEFF${csv}`, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="riwa-pending-orders-${date}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    if (error instanceof AdminInputError) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ error: "Could not export orders." }, { status: 503 });
  }
}
