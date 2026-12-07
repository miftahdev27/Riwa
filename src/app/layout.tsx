import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { StoreProvider } from "@/state/StoreProvider";
import { MetaPixel } from "@/components/analytics/MetaPixel";

export const metadata: Metadata = {
  title: { default: "RIWA — Winter clothing & everyday essentials", template: "%s | RIWA" },
  description: "RIWA is a single-store clothing and lifestyle shop for Bangladesh, starting with winter wear.",
  icons: { icon: "/api/favicon" },
};
export const viewport: Viewport = { themeColor: "#faf6ef", width: "device-width", initialScale: 1 };

// Plus Jakarta Sans is the storefront typeface; Bengali copy falls back to the local Bengali fonts declared in globals.css.
const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], display: "swap", variable: "--font-jakarta" });

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={jakarta.variable}>
      <body>
        <StoreProvider>
          {children}
          <MetaPixel />
        </StoreProvider>
      </body>
    </html>
  );
}
