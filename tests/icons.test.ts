import { describe, expect, it } from "vitest";
import iconNames from "@/lib/icons/icon-names.json";
import shopIconNames from "@/lib/icons/shop-icon-names.json";
import { defaultCategoryIcon, iconHref, iconSuggestions, isKnownCategoryIcon, resolveCategoryIcon } from "@/lib/category-icons";

describe("category icons", () => {
  it("uses a saved icon when it is known", () => {
    expect(resolveCategoryIcon({ icon: "gift", slug: "punjabi" })).toBe("gift");
  });

  it("falls back to the pre-icon category mapping when no icon is saved", () => {
    expect(resolveCategoryIcon({ slug: "punjabi" })).toBe("riwa-panjabi");
    expect(resolveCategoryIcon({ slug: "sweatshirts" })).toBe("riwa-hoodie");
    expect(resolveCategoryIcon({ slug: "gadgets" })).toBe("cpu");
  });

  it("uses keywords for newly created categories and finally the tag glyph", () => {
    expect(defaultCategoryIcon("winter-jackets")).toBe("riwa-jacket");
    expect(defaultCategoryIcon("prayer-mats")).toBe("riwa-prayer-mat");
    expect(defaultCategoryIcon("unknown-thing")).toBe("tag");
  });

  it("ignores an icon name that is not in the generated set", () => {
    expect(resolveCategoryIcon({ icon: "not-a-real-icon", slug: "attar" })).toBe("riwa-attar");
    expect(resolveCategoryIcon({ icon: "not-a-real-icon", slug: "nope" })).toBe("tag");
  });

  it("points everyday icons at the small sprite and niche icons at the full sprite", () => {
    expect(iconHref("riwa-panjabi")).toBe("/icons/shop.svg#i-riwa-panjabi");
    expect(iconHref("not-a-real-icon")).toBe("/icons/shop.svg#i-tag");
    const shop = new Set(shopIconNames);
    const niche = iconNames.find((name) => !shop.has(name));
    expect(niche).toBeTruthy();
    expect(iconHref(niche as string)).toBe(`/icons/all.svg#i-${niche}`);
  });

  it("validates names before the admin saves a category", () => {
    expect(isKnownCategoryIcon("shirt")).toBe(true);
    expect(isKnownCategoryIcon("not-a-real-icon")).toBe(false);
    expect(isKnownCategoryIcon("")).toBe(false);
  });

  it("suggests category-shaped icons, including the RIWA originals", () => {
    expect(iconSuggestions("Attar", "attar")).toContain("riwa-attar");
    expect(iconSuggestions("Hoodies", "hoodies")).toContain("riwa-hoodie");
    expect(iconSuggestions("", "")).toContain("tag");
  });
});
