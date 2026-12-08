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
    // Show the real reason (the Owner is the only caller) instead of hiding every failure behind a
    // generic message that made the dashboard impossible to diagnose. The server log keeps the stack.
    console.error("RIWA analytics failed:", error);
    const raw = error instanceof Error ? error.message : "";
    // A session-mode pooler at its client cap is transient: say so instead of showing a raw driver code.
    const message = /EMAXCONNSESSION|max clients reached|too many clients/i.test(raw)
      ? "The database connection pool is full. Please try again in a moment."
      : error instanceof Error ? error.message : "Analytics are temporarily unavailable.";
    return NextResponse.json({ error: `Dashboard data could not be loaded: ${message}` }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
