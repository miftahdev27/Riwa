// Category icon resolution shared by the storefront and the admin picker.
// Icons are static SVG sprites: shop.svg covers everyday icons, all.svg covers the full set.
import iconNames from "@/lib/icons/icon-names.json";
import shopIconNames from "@/lib/icons/shop-icon-names.json";

export const KNOWN_ICONS = new Set<string>(iconNames);
const SHOP_ICONS = new Set<string>(shopIconNames);

export const FALLBACK_ICON = "tag";

/** Slugs of the categories that existed before icons were editable. */
const SLUG_ICONS: Record<string, string> = {
  punjabi: "riwa-panjabi",
  panjabi: "riwa-panjabi",
  "sweatshirts-hoodies": "riwa-hoodie",
  sweatshirts: "riwa-hoodie",
  hoodies: "riwa-hoodie",
  "boxy-t-shirts": "riwa-tshirt",
  "t-shirts": "riwa-tshirt",
  jackets: "riwa-jacket",
  trousers: "riwa-trousers",
  gadgets: "cpu",
  audio: "headphones",
  wearables: "watch",
  "islamic-essentials": "book-open",
  attar: "riwa-attar",
};

/** A keyword fallback so a newly created category gets a fitting icon even before one is picked. */
export function defaultCategoryIcon(nameOrSlug: string): string {
  const key = (nameOrSlug || "").toLowerCase();
  if (SLUG_ICONS[key]) return SLUG_ICONS[key];
  const rules: [RegExp, string][] = [
    [/hood|sweat|fleece/, "riwa-hoodie"],
    [/jacket|coat|outer|puffer|bomber/, "riwa-jacket"],
    [/trouser|pant|jean|bottom/, "riwa-trousers"],
    [/t-?shirt|tshirt|tee|boxy/, "riwa-tshirt"],
    [/panjabi|punjabi|kurta|shirt/, "riwa-panjabi"],
    [/attar|perfume|fragrance|scent/, "riwa-attar"],
    [/prayer|janamaz|janamaj|sajjad|mat$/, "riwa-prayer-mat"],
    [/hijab|scarf|headcover/, "riwa-hijab"],
    [/gadget|device|electronic|circuit/, "cpu"],
    [/audio|headphone|speaker|sound/, "headphones"],
    [/wearable|smartwatch|watch/, "watch"],
    [/islamic|islam|deen|quran|book/, "book-open"],
    [/bag|backpack|handbag|luggage/, "shopping-bag"],
    [/shoe|footwear|sneaker|sandal/, "footprints"],
    [/beauty|cosmetic|care|fragrance/, "sparkles"],
    [/home|house|kitchen|decor/, "house"],
    [/food|grocery|snack|drink/, "coffee"],
    [/gift|present/, "gift"],
    [/gadget|accessor/, "sparkles"],
  ];
  for (const [re, icon] of rules) if (re.test(key)) return icon;
  return FALLBACK_ICON;
}

export interface IconRef {
  icon?: string | null;
  slug?: string | null;
}

/** Returns a known icon name, falling back to a category-shaped default and finally the tag glyph. */
export function resolveCategoryIcon(category: IconRef): string {
  const picked = typeof category.icon === "string" ? category.icon.trim() : "";
  if (picked && KNOWN_ICONS.has(picked)) return picked;
  const fallback = defaultCategoryIcon(category.slug || "");
  return KNOWN_ICONS.has(fallback) ? fallback : FALLBACK_ICON;
}

/** URL (with fragment) for a single category icon inside the correct static sprite. */
export function iconHref(name: string): string {
  const safe = KNOWN_ICONS.has(name) ? name : FALLBACK_ICON;
  const file = SHOP_ICONS.has(safe) ? "/icons/shop.svg" : "/icons/all.svg";
  return `${file}#i-${safe}`;
}

export function isKnownCategoryIcon(name: string | null | undefined): boolean {
  return typeof name === "string" && KNOWN_ICONS.has(name.trim());
}

/** Ready-made picks shown at the top of the picker, based on the category's name and slug. */
export function iconSuggestions(name: string, slug: string): string[] {
  const key = `${name} ${slug}`.toLowerCase();
  const out: string[] = [];
  const add = (...icons: string[]) => {
    for (const icon of icons) if (KNOWN_ICONS.has(icon) && !out.includes(icon)) out.push(icon);
  };
  add(defaultCategoryIcon(slug || name));
  if (/hood|sweat|fleece/.test(key)) add("riwa-hoodie", "shirt", "snowflake");
  if (/jacket|coat|outer|puffer/.test(key)) add("riwa-jacket", "shirt", "wind");
  if (/trouser|pant|jean|bottom/.test(key)) add("riwa-trousers", "footprints");
  if (/t-?shirt|tshirt|tee|boxy/.test(key)) add("riwa-tshirt", "shirt");
  if (/panjabi|punjabi|kurta|shirt/.test(key)) add("riwa-panjabi", "shirt", "sparkles");
  if (/attar|perfume|fragrance|scent/.test(key)) add("riwa-attar", "spray-can", "gift");
  if (/prayer|janamaz|janamaj|sajjad|mat/.test(key)) add("riwa-prayer-mat", "moon", "book-open");
  if (/hijab|scarf|headcover|modest/.test(key)) add("riwa-hijab", "shirt", "sparkles");
  if (/islamic|islam|deen|quran|book/.test(key)) add("book-open", "moon", "heart");
  if (/gadget|device|electronic|tech/.test(key)) add("cpu", "smartphone", "laptop", "headphones");
  if (/audio|headphone|speaker|sound/.test(key)) add("headphones", "speaker", "audio-lines", "mic");
  if (/wearable|smartwatch|watch/.test(key)) add("watch", "activity", "smartphone");
  if (/bag|backpack|handbag|luggage/.test(key)) add("shopping-bag", "backpack", "handbag");
  if (/shoe|footwear|sneaker|sandal/.test(key)) add("footprints", "footprints");
  if (/beauty|cosmetic|care/.test(key)) add("sparkles", "flower", "droplet");
  if (/home|house|kitchen|decor/.test(key)) add("house", "sofa", "lamp", "utensils");
  if (/food|grocery|snack|drink/.test(key)) add("coffee", "cup-soda", "apple", "utensils");
  if (/gift|present/.test(key)) add("gift", "ticket", "sparkles");
  if (/offer|sale|discount/.test(key)) add("percent", "badge-percent", "tag");
  if (/new|arrival/.test(key)) add("sparkles", "star", "badge-check");
  add("tag");
  return out.slice(0, 10);
}
