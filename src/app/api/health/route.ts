import { NextResponse } from "next/server";
import { readPublicStoreVersion } from "@/lib/server/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    // A version read proves the database is reachable without pulling the whole snapshot on every ping.
    await readPublicStoreVersion();
    return NextResponse.json({ ok: true, database: "up" }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Database is unavailable.";
    return NextResponse.json({ ok: false, database: "down", error: message }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
