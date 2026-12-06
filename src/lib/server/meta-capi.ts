import { createHash } from "node:crypto";
import type { Order, RiwaData } from "@/lib/types";

const sha256 = (value: string) => createHash("sha256").update(value.trim().toLowerCase()).digest("hex");

/** Optional server-side Purchase signal. It is skipped unless all three private environment values are configured. */
export async function sendMetaPurchase(order: Order, data: RiwaData, request: Request): Promise<void> {
  const pixelId = data.settings.marketing?.metaPixelEnabled ? data.settings.marketing.metaPixelId.trim().replace(/\D/g, "") : "";
  const accessToken = process.env.META_ACCESS_TOKEN;
  const apiVersion = process.env.META_GRAPH_API_VERSION;
  if (!/^\d{5,20}$/.test(pixelId) || !accessToken || !apiVersion) return;

  const email = order.customer.email.trim();
  const phone = order.customer.phone.replace(/\D/g, "");
  const cookie = request.headers.get("cookie") ?? "";
  const getCookie = (name: string) => cookie.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${name}=`))?.slice(name.length + 1);
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = forwarded || request.headers.get("x-real-ip") || undefined;
  const userAgent = request.headers.get("user-agent") || undefined;
  const userData: Record<string, unknown> = {};
  if (email) userData.em = [sha256(email)];
  if (phone) userData.ph = [sha256(phone)];
  if (ip) userData.client_ip_address = ip;
  if (userAgent) userData.client_user_agent = userAgent;
  const fbp = getCookie("_fbp");
  const fbc = getCookie("_fbc");
  if (fbp) userData.fbp = fbp;
  if (fbc) userData.fbc = fbc;

  const payload = {
    data: [{
      event_name: "Purchase", event_time: Math.floor(Date.now() / 1000), event_id: order.id,
      action_source: "website", event_source_url: request.headers.get("referer") || undefined,
      user_data: userData,
      custom_data: {
        currency: data.settings.currencyCode || "BDT", value: order.total,
        content_type: "product", content_ids: order.items.map((item) => item.productId),
        contents: order.items.map((item) => ({ id: item.productId, quantity: item.qty, item_price: item.unitPrice })),
        num_items: order.items.reduce((sum, item) => sum + item.qty, 0),
        order_id: order.orderNumber,
      },
    }],
  };

  try {
    const url = `https://graph.facebook.com/${encodeURIComponent(apiVersion)}/${encodeURIComponent(pixelId)}/events?access_token=${encodeURIComponent(accessToken)}`;
    const response = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload), signal: AbortSignal.timeout(5000) });
    if (!response.ok) console.error("Meta Conversions API Purchase event failed:", response.status, await response.text().catch(() => ""));
  } catch (error) {
    console.error("Meta Conversions API request failed:", error);
  }
}
