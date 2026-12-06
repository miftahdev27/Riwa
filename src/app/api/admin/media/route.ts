import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { isOwnerRequest, sameOriginRequest } from "@/lib/server/auth";

export const runtime = "nodejs";

const allowed = new Map<string, string>([
  ["image/jpeg", "jpg"], ["image/png", "png"], ["image/webp", "webp"], ["image/avif", "avif"],
]);

export async function POST(request: Request) {
  if (!sameOriginRequest(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  if (!isOwnerRequest(request)) return NextResponse.json({ error: "Owner authentication required." }, { status: 401 });
  const endpoint = process.env.S3_ENDPOINT;
  const bucket = process.env.S3_BUCKET;
  const accessKeyId = process.env.S3_ACCESS_KEY_ID;
  const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY;
  const publicBase = process.env.S3_PUBLIC_BASE_URL;
  if (!endpoint || !bucket || !accessKeyId || !secretAccessKey || !publicBase) {
    return NextResponse.json({ error: "Media storage is not configured. Set the S3/R2 environment variables first." }, { status: 503 });
  }
  try {
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return NextResponse.json({ error: "Choose an image file." }, { status: 400 });
    const extension = allowed.get(file.type);
    if (!extension) return NextResponse.json({ error: "Use JPG, PNG, WebP or AVIF images." }, { status: 415 });
    if (file.size < 1 || file.size > 8 * 1024 * 1024) return NextResponse.json({ error: "Image size must be 8 MB or less." }, { status: 413 });

    const key = `riwa/uploads/${new Date().toISOString().slice(0, 7)}/${randomUUID()}.${extension}`;
    const client = new S3Client({
      region: process.env.S3_REGION || "auto", endpoint,
      credentials: { accessKeyId, secretAccessKey },
      forcePathStyle: process.env.S3_FORCE_PATH_STYLE === "true",
    });
    await client.send(new PutObjectCommand({
      Bucket: bucket, Key: key, Body: Buffer.from(await file.arrayBuffer()), ContentType: file.type,
      CacheControl: "public, max-age=31536000, immutable",
    }));
    return NextResponse.json({ url: `${publicBase.replace(/\/$/, "")}/${key}`, key }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Image upload failed.";
    console.error("RIWA media upload failed:", error);
    return NextResponse.json({ error: message }, { status: 503 });
  }
}
