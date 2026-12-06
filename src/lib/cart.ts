import type { CartLine } from "./types";

export const lineKey = (l: Pick<CartLine, "productId" | "variantId">) => `${l.productId}::${l.variantId ?? "-"}`;

/** Add a line (merging duplicates) and cap at available stock. Returns the new cart. */
export function addLine(lines: CartLine[], line: CartLine, maxStock: number): CartLine[] {
  const qty = Math.max(1, Math.floor(line.qty));
  const cap = Math.max(0, Math.floor(maxStock));
  if (cap === 0) return lines;
  const idx = lines.findIndex((l) => lineKey(l) === lineKey(line));
  if (idx === -1) return [...lines, { ...line, qty: Math.min(qty, cap) }];
  return lines.map((l, i) => (i === idx ? { ...l, qty: Math.min(l.qty + qty, cap) } : l));
}

export function setLineQty(lines: CartLine[], key: string, qty: number, maxStock: number): CartLine[] {
  const q = Math.floor(qty);
  if (q < 1) return removeLine(lines, key);
  return lines.map((l) => (lineKey(l) === key ? { ...l, qty: Math.min(q, Math.max(1, maxStock)) } : l));
}

export function removeLine(lines: CartLine[], key: string): CartLine[] {
  return lines.filter((l) => lineKey(l) !== key);
}

/**
 * Merge strategy for a future optional login: sum quantities of identical lines.
 * Callers cap the result at stock afterwards (see resolveCart).
 */
export function mergeCarts(guest: CartLine[], account: CartLine[]): CartLine[] {
  const map = new Map<string, CartLine>();
  for (const l of [...account, ...guest]) {
    const k = lineKey(l);
    const ex = map.get(k);
    map.set(k, ex ? { ...ex, qty: ex.qty + l.qty } : { ...l });
  }
  return [...map.values()];
}

export const cartCount = (lines: CartLine[]) => lines.reduce((a, l) => a + l.qty, 0);
