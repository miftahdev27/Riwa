// Money is stored as integer BDT taka. Never use floats for money.

export function toMoneyInt(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.round(n));
}

export function formatMoney(amount: number, symbol = "৳"): string {
  const n = toMoneyInt(amount);
  return `${symbol}${n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",")}`;
}

/** Valid compare-at price means strictly greater than the current price. */
export function hasValidCompare(price: number, compareAt: number | null | undefined): compareAt is number {
  return typeof compareAt === "number" && compareAt > price && price >= 0;
}

export function discountPercent(price: number, compareAt: number | null | undefined): number {
  if (!hasValidCompare(price, compareAt)) return 0;
  return Math.round(((compareAt - price) / compareAt) * 100);
}
