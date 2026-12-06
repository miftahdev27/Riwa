import { NextResponse } from "next/server";
import { createOwnerToken, isOwnerRequest, ownerCookie, sameOriginRequest, validateOwnerCredentials } from "@/lib/server/auth";

export const runtime = "nodejs";

export async function GET(request: Request) {
  return NextResponse.json({ authenticated: isOwnerRequest(request) }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  if (!sameOriginRequest(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  try {
    const body = await request.json() as { email?: unknown; password?: unknown };
    if (!validateOwnerCredentials(body.email, body.password)) {
      return NextResponse.json({ error: "Email or password is incorrect, or Owner access is not configured." }, { status: 401 });
    }
    const response = NextResponse.json({ authenticated: true });
    response.headers.append("Set-Cookie", ownerCookie(createOwnerToken()));
    return response;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not sign in.";
    return NextResponse.json({ error: message }, { status: 503 });
  }
}

export async function DELETE(request: Request) {
  if (!sameOriginRequest(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const response = NextResponse.json({ authenticated: false });
  response.headers.append("Set-Cookie", ownerCookie("", 0));
  return response;
}
