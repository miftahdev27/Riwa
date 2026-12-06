import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import type { Review } from "@/lib/types";
import { isPublished } from "@/lib/catalog";
import { sameOriginRequest } from "@/lib/server/auth";
import { mutateStoreState } from "@/lib/server/store";

export const runtime = "nodejs";

const reviewSchema = z.object({
  productId: z.string().trim().min(1).max(64),
  name: z.string().trim().min(2, "Enter your name.").max(60, "Keep your name under 60 characters."),
  rating: z.number().int().min(1).max(5),
  title: z.string().trim().max(120, "Keep the title under 120 characters.").optional().default(""),
  body: z.string().trim().min(3, "Write a short review.").max(2000, "Keep your review under 2000 characters."),
});

// A pending review sits in the single store snapshot, so a public form needs a small guard against
// spam that would both bloat the snapshot and force other visitors to re-download the catalogue.
const MAX_PENDING_REVIEWS = 200;
const THROTTLE_MS = 20_000;
const lastSubmission = new Map<string, number>();

function isThrottled(key: string): boolean {
  const now = Date.now();
  for (const [ip, at] of lastSubmission) if (now - at > THROTTLE_MS) lastSubmission.delete(ip);
  const previous = lastSubmission.get(key) ?? 0;
  if (now - previous < THROTTLE_MS) return true;
  lastSubmission.set(key, now);
  return false;
}

export async function POST(request: Request) {
  if (!sameOriginRequest(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const contentLength = Number(request.headers.get("content-length") || 0);
  if (contentLength > 20_000) return NextResponse.json({ error: "Your review is too large." }, { status: 413 });

  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = forwarded || request.headers.get("x-real-ip") || "local";
  if (isThrottled(ip)) return NextResponse.json({ error: "Please wait a moment before sending another review." }, { status: 429 });

  try {
    const parsed = reviewSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Please check your review and try again." }, { status: 400 });
    }
    const input = parsed.data;

    const result = await mutateStoreState<{ ok: true } | { ok: false; error: string }>((current) => {
      const product = current.products.find((item) => item.id === input.productId);
      if (!product || !isPublished(product)) return { next: current, result: { ok: false, error: "This product is not available for reviews." } };
      if (current.reviews.filter((review) => review.status === "pending").length >= MAX_PENDING_REVIEWS) {
        return { next: current, result: { ok: false, error: "Reviews are temporarily paused. Please try again later." } };
      }
      const review: Review = {
        id: `r-${randomUUID()}`,
        productId: product.id,
        name: input.name,
        rating: input.rating,
        title: input.title,
        body: input.body,
        createdAt: new Date().toISOString(),
        status: "pending",
        verifiedPurchase: false,
      };
      return { next: { ...current, reviews: [review, ...current.reviews] }, result: { ok: true } };
    }, { ordersLimit: 1 });

    if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 });
    return NextResponse.json({ ok: true }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Your review could not be submitted.";
    return NextResponse.json({ error: message }, { status: 503 });
  }
}
