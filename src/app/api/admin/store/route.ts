import { NextResponse } from "next/server";
import type { RiwaData } from "@/lib/types";
import { isOwnerRequest, sameOriginRequest } from "@/lib/server/auth";
import { isKnownCategoryIcon } from "@/lib/category-icons";
import { mutateStoreState, readAdminCatalogueState } from "@/lib/server/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Orders and customers are never saved through this endpoint. They have their own paginated APIs,
// which keeps an admin page save from uploading the entire order history.
const EDITABLE_KEYS: (keyof RiwaData)[] = [
  "settings", "categories", "attributes", "products", "shipping", "payment", "coupons",
  "homepage", "navigation", "pages", "media", "reviews",
];

export async function GET(request: Request) {
  if (!isOwnerRequest(request)) return NextResponse.json({ error: "Owner authentication required." }, { status: 401 });
  try {
    const scope = new URL(request.url).searchParams.get("scope");
    if (scope && scope !== "catalogue") {
      return NextResponse.json({ error: "Unsupported store scope." }, { status: 400 });
    }
    return NextResponse.json(await readAdminCatalogueState(), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Database is unavailable.";
    return NextResponse.json({ error: message }, { status: 503 });
  }
}

export async function PUT(request: Request) {
  if (!sameOriginRequest(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  if (!isOwnerRequest(request)) return NextResponse.json({ error: "Owner authentication required." }, { status: 401 });
  try {
    const body = await request.json() as { key?: keyof RiwaData; value?: unknown };
    if (!body.key || !EDITABLE_KEYS.includes(body.key) || body.value === undefined) {
      return NextResponse.json({ error: "Invalid store setting." }, { status: 400 });
    }
    if (JSON.stringify(body.value).length > 5_000_000) return NextResponse.json({ error: "The update is too large. Upload media to an object-storage service instead of saving data URLs." }, { status: 413 });
    if (body.key === "categories") {
      const categories = Array.isArray(body.value) ? body.value : [];
      const badIcon = categories.find((category) => {
        const icon = (category as { icon?: unknown } | null)?.icon;
        return icon !== undefined && icon !== null && icon !== "" && !isKnownCategoryIcon(String(icon));
      });
      if (badIcon) return NextResponse.json({ error: "Unknown category icon. Choose one from the icon picker." }, { status: 400 });
    }
    // A settings/product save only needs the newest order row so that an order placed a second ago
    // is never pruned by a save that did not include it. It never reads the full order history.
    await mutateStoreState((current) => ({ next: { ...current, [body.key as string]: body.value } as RiwaData, result: null }), { ordersLimit: 1 });
    return NextResponse.json({ saved: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not save the store data.";
    return NextResponse.json({ error: message }, { status: 503 });
  }
}
