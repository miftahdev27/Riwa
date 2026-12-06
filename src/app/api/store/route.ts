import { NextResponse } from "next/server";
import { readPublicStoreStateWithVersion } from "@/lib/server/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// The storefront keeps the catalogue in memory across client-side navigation and only re-reads it on
// a fresh load, after an order, or when the tiny version endpoint reports a change. The browser may
// therefore reuse the JSON for a minute, and a CDN can serve it for an hour without touching Postgres.
// A forced refresh (owner edit, new order) appends a query string, so it is never hidden by this cache.
// The ETag is the state version, so an expired browser copy still revalidates with a bodyless 304.
const CACHE = "public, max-age=60, s-maxage=3600, stale-while-revalidate=86400";

export async function GET(request: Request) {
  try {
    const { data, version } = await readPublicStoreStateWithVersion();
    const etag = `"store-${version}"`;
    const ifNoneMatch = request.headers.get("if-none-match");
    // If-None-Match uses weak comparison, so strip an optional W/ prefix and compare the opaque tag.
    if (
      ifNoneMatch &&
      ifNoneMatch
        .split(",")
        .some((value) => value.trim().replace(/^W\//, "") === etag)
    ) {
      return new NextResponse(null, { status: 304, headers: { ETag: etag, "Cache-Control": CACHE } });
    }
    return NextResponse.json(data, { headers: { ETag: etag, "Cache-Control": CACHE } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Store is unavailable.";
    return NextResponse.json({ error: message }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
