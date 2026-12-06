import Image from "next/image";

/**
 * RIWA brand mark: a rounded-square monogram with a geometric "R" and a fine metal-tone fold line,
 * plus a typographic wordmark. tone="dark" is for light backgrounds, tone="light" for dark backgrounds.
 * Editable SVG source files are also in /public/brand. An Owner can replace either half with an upload
 * from Admin → Store settings, and the uploaded mark is also used for the favicon.
 */
export function Monogram({ tone = "dark", size = 36, className = "" }: { tone?: "dark" | "light"; size?: number; className?: string }) {
  const bg = tone === "dark" ? "#2a1d16" : "#faf6ef";
  const fg = tone === "dark" ? "#faf6ef" : "#2a1d16";
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" role="img" aria-label="RIWA monogram" className={className}>
      <rect width="40" height="40" rx="11" fill={bg} />
      <path d="M14 29V11h7.2a5.2 5.2 0 0 1 0 10.4H14M21 21.4 27 29" fill="none" stroke={fg} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M9 33.5h22" stroke="#a9854f" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

/** An uploaded logo/wordmark, shown at a fixed height with its own aspect ratio. */
function BrandImage({ src, alt, height, className }: { src: string; alt: string; height: number; className: string }) {
  const unoptimized = src.startsWith("data:") || src.startsWith("http") || /\.svg(\?|#|$)/i.test(src);
  return (
    <Image
      src={src} alt={alt} width={height * 4} height={height} unoptimized={unoptimized}
      className={`w-auto max-w-[min(60vw,260px)] shrink-0 object-contain ${className}`}
    />
  );
}

export function Logo({ tone = "dark", name = "RIWA", mark = true, className = "", image = "", textImage = "" }: {
  tone?: "dark" | "light"; name?: string; mark?: boolean; className?: string; image?: string; textImage?: string;
}) {
  return (
    <span className={`inline-flex min-w-0 items-center gap-1.5 sm:gap-2.5 ${className}`}>
      {image
        ? <BrandImage src={image} alt={name} height={36} className="h-8 sm:h-9 lg:h-9" />
        : mark && <Monogram tone={tone} className="size-8 shrink-0 sm:size-9" />}
      {textImage
        ? <BrandImage src={textImage} alt={`${name} logo`} height={26} className="h-5 sm:h-6 lg:h-[26px]" />
        : <span className={`max-w-[38vw] min-w-0 truncate whitespace-nowrap font-display text-[1.35rem] font-semibold leading-none tracking-[0.18em] sm:max-w-none sm:text-[1.5rem] sm:tracking-[0.24em] lg:text-[1.65rem] lg:tracking-[0.28em] ${tone === "dark" ? "text-espresso" : "text-cream"}`}>{name}</span>}
    </span>
  );
}
