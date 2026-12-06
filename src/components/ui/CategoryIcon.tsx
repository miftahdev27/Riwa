import { iconHref, resolveCategoryIcon } from "@/lib/category-icons";

/** Renders one category icon from the static sprite. No runtime fetch beyond the sprite file. */
export function CategoryIcon({
  icon,
  slug,
  size = 18,
  className = "",
}: {
  icon?: string | null;
  slug?: string | null;
  size?: number;
  className?: string;
}) {
  const name = resolveCategoryIcon({ icon, slug });
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
      className={`inline-block shrink-0 align-middle ${className}`}
    >
      <use href={iconHref(name)} />
    </svg>
  );
}
