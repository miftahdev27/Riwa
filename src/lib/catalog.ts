import type { AttributeDef, Category, Product, Review, Variant } from "./types";
import { hasValidCompare } from "./money";

export function isPublished(p: Product, now = new Date()): boolean {
  if (p.status !== "active") return false;
  if (p.publishAt && new Date(p.publishAt).getTime() > now.getTime()) return false;
  return true;
}

export const activeVariants = (p: Product): Variant[] => p.variants.filter((v) => v.active);
export const hasVariants = (p: Product): boolean => p.variants.length > 0;
/** A product with active variants needs an explicit customer choice. */
export const needsOptions = (p: Product): boolean => activeVariants(p).length > 0;

export function totalStock(p: Product): number {
  return hasVariants(p) ? activeVariants(p).reduce((a, v) => a + Math.max(0, v.stock), 0) : Math.max(0, p.stock);
}
export const inStock = (p: Product): boolean => totalStock(p) > 0;

export function variantPrice(p: Product, v: Variant | null | undefined): number {
  return v && v.price != null ? v.price : p.price;
}

export function priceRange(p: Product): { min: number; max: number } {
  const vs = activeVariants(p);
  if (!vs.length) return { min: p.price, max: p.price };
  const prices = vs.map((v) => variantPrice(p, v));
  return { min: Math.min(...prices), max: Math.max(...prices) };
}

export function onSale(p: Product): boolean {
  return hasValidCompare(priceRange(p).min, p.compareAtPrice) && p.variants.every((v) => v.price == null);
}

export type Selection = Record<string, string>;

/** Find the single active variant matching a full selection, or null if incomplete/invalid. */
export function findVariant(p: Product, sel: Selection): Variant | null {
  if (!p.optionGroups.length) return null;
  if (!p.optionGroups.every((g) => sel[g.attributeId])) return null;
  return activeVariants(p).find((v) => p.optionGroups.every((g) => v.options[g.attributeId] === sel[g.attributeId])) ?? null;
}

/** Whether choosing `value` for `attributeId` (given the rest of the selection) leaves any buyable variant. */
export function optionState(p: Product, sel: Selection, attributeId: string, value: string): "ok" | "soldout" | "invalid" {
  const others = { ...sel, [attributeId]: value };
  const match = activeVariants(p).filter((v) =>
    Object.entries(others).every(([k, val]) => !val || v.options[k] === val),
  );
  if (!match.length) return "invalid";
  return match.some((v) => v.stock > 0) ? "ok" : "soldout";
}

export function variantLabel(p: Product, v: Variant | null, attrs: AttributeDef[]): string {
  if (!v) return "";
  return p.optionGroups
    .map((g) => `${attrs.find((a) => a.id === g.attributeId)?.name ?? g.attributeId}: ${v.options[g.attributeId]}`)
    .join(" · ");
}

export function categoryDescendants(categories: Category[], id: string): string[] {
  const out = [id];
  for (const c of categories) if (c.parentId === id) out.push(...categoryDescendants(categories, c.id));
  return out;
}
export function categoryPath(categories: Category[], id: string): Category[] {
  const out: Category[] = [];
  let cur = categories.find((c) => c.id === id);
  while (cur) { out.unshift(cur); cur = cur.parentId ? categories.find((c) => c.id === cur!.parentId) : undefined; }
  return out;
}

export function ratingSummary(reviews: Review[], productId: string): { avg: number; count: number } | null {
  const rs = reviews.filter((r) => r.productId === productId && r.status === "approved");
  if (!rs.length) return null;
  return { avg: rs.reduce((a, r) => a + r.rating, 0) / rs.length, count: rs.length };
}

export type SortKey = "featured" | "newest" | "price-asc" | "price-desc" | "name";
export interface Filters {
  categoryId?: string; q?: string; min?: number; max?: number; inStock?: boolean; onSale?: boolean; minRating?: number;
  attrs: Record<string, string[]>;
}

/** All values of an attribute that a product exposes, for filtering. */
export function productAttrValues(p: Product, attributeId: string): string[] {
  const out: string[] = [];
  const g = p.optionGroups.find((x) => x.attributeId === attributeId);
  if (g) out.push(...g.values);
  const v = p.attributeValues[attributeId];
  if (v) out.push(v);
  return out;
}

export function matchesQuery(p: Product, q: string): boolean {
  const s = q.trim().toLowerCase();
  if (!s) return true;
  return [p.title, p.sku, p.description, p.tags.join(" ")].join(" ").toLowerCase().includes(s);
}

export function filterProducts(products: Product[], categories: Category[], f: Filters, reviews: Review[] = []): Product[] {
  const catIds = f.categoryId ? categoryDescendants(categories, f.categoryId) : null;
  return products.filter((p) => {
    if (catIds && !catIds.includes(p.categoryId)) return false;
    if (f.q && !matchesQuery(p, f.q)) return false;
    const { min, max } = priceRange(p);
    if (f.min != null && max < f.min) return false;
    if (f.max != null && min > f.max) return false;
    if (f.inStock && !inStock(p)) return false;
    if (f.onSale && !onSale(p)) return false;
    if (f.minRating) { const r = ratingSummary(reviews, p.id); if (!r || r.avg < f.minRating) return false; }
    for (const [aid, vals] of Object.entries(f.attrs)) {
      if (!vals.length) continue;
      const have = productAttrValues(p, aid);
      if (!vals.some((v) => have.includes(v))) return false;
    }
    return true;
  });
}

export function sortProducts(products: Product[], sort: SortKey): Product[] {
  const arr = [...products];
  switch (sort) {
    case "newest": return arr.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    case "price-asc": return arr.sort((a, b) => priceRange(a).min - priceRange(b).min);
    case "price-desc": return arr.sort((a, b) => priceRange(b).min - priceRange(a).min);
    case "name": return arr.sort((a, b) => a.title.localeCompare(b.title));
    default: return arr.sort((a, b) => Number(b.featured) - Number(a.featured) || b.createdAt.localeCompare(a.createdAt));
  }
}

/** Facets built from the products in scope, so filters only show values that exist. */
export function buildFacets(products: Product[], attributes: AttributeDef[]) {
  return attributes
    .filter((a) => a.filterable)
    .map((a) => {
      const counts = new Map<string, number>();
      for (const p of products) for (const v of new Set(productAttrValues(p, a.id))) counts.set(v, (counts.get(v) ?? 0) + 1);
      const values = a.values.filter((v) => counts.has(v.value)).map((v) => ({ ...v, count: counts.get(v.value)! }));
      return { attribute: a, values };
    })
    .filter((f) => f.values.length > 0);
}
