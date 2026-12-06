import Image from "next/image";

/** Fills its (relatively positioned) parent. Local /public assets are optimised by Next (WebP/AVIF). */
export function Img({ src, alt, sizes = "(min-width:1024px) 25vw, 50vw", priority, className = "", fit = "object-cover" }: {
  src: string; alt: string; sizes?: string; priority?: boolean; className?: string; fit?: string;
}) {
  if (!src) return <div className={`absolute inset-0 bg-sand ${className}`} aria-hidden />;
  const unoptimized = src.startsWith("data:") || src.startsWith("http");
  return <Image src={src} alt={alt} fill sizes={sizes} priority={priority} unoptimized={unoptimized} className={`${fit} ${className}`} />;
}
