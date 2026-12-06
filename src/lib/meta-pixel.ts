export type MetaStandardEvent = "PageView" | "ViewContent" | "AddToCart" | "InitiateCheckout" | "Purchase" | "Search";
export type MetaEventParams = Record<string, string | number | boolean | string[] | Array<Record<string, string | number>>>;

type MetaPixelFunction = ((...args: unknown[]) => void) & { callMethod?: (...args: unknown[]) => void; queue?: unknown[]; push?: (...args: unknown[]) => void; loaded?: boolean; version?: string };
declare global { interface Window { fbq?: MetaPixelFunction; _fbq?: MetaPixelFunction; __riwaMetaPixelId?: string } }

export function trackMetaEvent(event: MetaStandardEvent, params?: MetaEventParams, eventId?: string) {
  if (typeof window === "undefined" || !window.__riwaMetaPixelId || !window.fbq) return;
  // trackSingle ensures a Pixel ID changed in Admin stops receiving events immediately.
  if (eventId) window.fbq("trackSingle", window.__riwaMetaPixelId, event, params, { eventID: eventId });
  else window.fbq("trackSingle", window.__riwaMetaPixelId, event, params);
}
