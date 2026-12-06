import { NextResponse } from "next/server";
import { readPublicStoreVersion } from "@/lib/server/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * ~30-byte answer used when a visitor returns to the tab or navigates inside the store.
 * The storefront only downloads the ~154 KB catalogue when this number changed, instead of on every focus.
 */
export async function GET() {
  try {
    return NextResponse.json({ version: await readPublicStoreVersion() }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ version: null }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
