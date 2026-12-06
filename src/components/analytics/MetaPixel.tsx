"use client";
import Script from "next/script";
import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { useStore } from "@/state/context";
import { trackMetaEvent } from "@/lib/meta-pixel";

export function MetaPixel() {
  const pathname = usePathname();
  const { data, ready } = useStore();
  const configuredId = data.settings.marketing?.metaPixelEnabled ? data.settings.marketing.metaPixelId.trim().replace(/\D/g, "") : "";
  const pixelId = /^\d{5,20}$/.test(configuredId) ? configuredId : "";
  const lastPath = useRef(pathname);

  useEffect(() => {
    if (!pixelId) {
      if (typeof window !== "undefined") delete window.__riwaMetaPixelId;
      return;
    }
    if (lastPath.current !== pathname) {
      trackMetaEvent("PageView");
      lastPath.current = pathname;
    }
  }, [pathname, pixelId]);

  if (!ready || !pixelId) return null;
  return (
    <Script id={`riwa-meta-pixel-${pixelId}`} strategy="afterInteractive" dangerouslySetInnerHTML={{ __html: `
      !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window, document,'script','https://connect.facebook.net/en_US/fbevents.js');
      fbq('init','${pixelId}');
      window.__riwaMetaPixelId='${pixelId}';
      fbq('trackSingle','${pixelId}','PageView');
    ` }} />
  );
}
