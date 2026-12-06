import storeSeed from "../../seed/riwa-store.seed.json";
import productSeed from "../../seed/riwa-products.seed.json";
import type { Product, RiwaData } from "@/lib/types";

/**
 * First-run catalogue and storefront defaults. These records are copied into PostgreSQL
 * once by the server bootstrap. Subsequent edits are read from the database, not this file.
 */
export function seedData(): RiwaData {
  const store = JSON.parse(JSON.stringify(storeSeed)) as Omit<RiwaData, "products" | "orders" | "customers">;
  return {
    ...store,
    products: JSON.parse(JSON.stringify(productSeed)) as Product[],
    orders: [],
    customers: [],
  };
}
