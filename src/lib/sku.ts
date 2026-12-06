import type { Category, Product } from "@/lib/types";

/** Three-letter category code used in product SKUs, derived from the slug so it matches the seeded RW-XXX-001 pattern. */
export function skuCode(categories: Category[], categoryId: string) {
  const category = categories.find((c) => c.id === categoryId);
  const letters = (category?.slug || category?.name || "GEN").replace(/[^A-Za-z0-9]/g, "").toUpperCase();
  return (letters.slice(0, 3) || "GEN").padEnd(3, "X");
}

/** Next free SKU for a category, e.g. RW-PUN-008. Checks product and variant SKUs so it is always unique. */
export function nextProductSku(products: Product[], categories: Category[], categoryId: string) {
  const code = skuCode(categories, categoryId);
  const used = new Set<string>();
  let highest = 0;
  for (const product of products) {
    const sku = product.sku.trim().toUpperCase();
    if (sku) used.add(sku);
    for (const variant of product.variants) {
      const variantSku = variant.sku.trim().toUpperCase();
      if (variantSku) used.add(variantSku);
    }
    const match = new RegExp(`^RW-${code}-(\\d+)$`).exec(sku);
    if (match) highest = Math.max(highest, Number(match[1]));
  }
  let sequence = highest + 1;
  let candidate = `RW-${code}-${String(sequence).padStart(3, "0")}`;
  while (used.has(candidate)) {
    sequence += 1;
    candidate = `RW-${code}-${String(sequence).padStart(3, "0")}`;
  }
  return candidate;
}
