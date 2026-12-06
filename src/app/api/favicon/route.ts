import { NextResponse } from "next/server";
import { readPublicStoreState } from "@/lib/server/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Serves the Owner-uploaded logo as the favicon, falling back to the built-in RIWA monogram. */
export async function GET(request: Request) {
  let logo = "";
  try {
    logo = (await readPublicStoreState()).settings.logoImage.trim();
  } catch {
    // Database not connected yet: keep the bundled mark.
  }
  const local = logo.startsWith("/") && !logo.startsWith("//");
  const remote = /^https:\/\//i.test(logo);
  const response = NextResponse.redirect(new URL(local || remote ? logo : "/brand/riwa-monogram.svg", request.url), 302);
  response.headers.set("Cache-Control", "public, max-age=0, s-maxage=300, stale-while-revalidate=600");
  return response;
}
