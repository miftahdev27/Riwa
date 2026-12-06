"use client";
import type { Product } from "@/lib/types";
import { optionState, type Selection } from "@/lib/catalog";
import { useStore } from "@/state/context";

/** Option groups come from the product itself. Nothing is pre-selected: the customer must choose. */
export function OptionPicker({ product, selection, onChange, error }: {
  product: Product; selection: Selection; onChange: (s: Selection) => void; error?: string;
}) {
  const { data } = useStore();
  function pick(attributeId: string, value: string) {
    const next: Selection = { ...selection };
    if (next[attributeId] === value) delete next[attributeId];
    else next[attributeId] = value;
    // Drop other choices that the new selection makes impossible.
    for (const g of product.optionGroups) {
      if (g.attributeId !== attributeId && next[g.attributeId] && optionState(product, { ...next, [g.attributeId]: "" }, g.attributeId, next[g.attributeId]) === "invalid") delete next[g.attributeId];
    }
    onChange(next);
  }
  return (
    <div className="space-y-5">
      {product.optionGroups.map((g) => {
        const attr = data.attributes.find((a) => a.id === g.attributeId);
        const name = attr?.name ?? g.attributeId;
        return (
          <fieldset key={g.attributeId}>
            <legend className="mb-2 text-sm font-semibold">
              {name}
              <span className="ml-2 font-normal text-taupe">{selection[g.attributeId] ?? "Select"}</span>
            </legend>
            <div className="flex flex-wrap gap-2">
              {g.values.map((val) => {
                const st = optionState(product, selection, g.attributeId, val);
                const selected = selection[g.attributeId] === val;
                const swatch = attr?.type === "color" ? attr.values.find((x) => x.value === val)?.swatch : undefined;
                return (
                  <button
                    key={val} type="button" disabled={st === "invalid"} aria-pressed={selected}
                    onClick={() => pick(g.attributeId, val)}
                    title={st === "soldout" ? `${val} – sold out` : val}
                    className={swatch
                      ? `grid size-10 place-items-center rounded-full border-2 transition ${selected ? "border-espresso" : "border-transparent hover:border-beige"} ${st === "invalid" ? "cursor-not-allowed opacity-30" : ""} ${st === "soldout" ? "opacity-45" : ""}`
                      : `inline-flex min-h-10 min-w-10 items-center justify-center rounded-full border px-4 text-sm transition ${selected ? "border-espresso bg-espresso text-white" : "border-sand bg-white hover:border-espresso"} ${st === "invalid" ? "cursor-not-allowed opacity-30" : ""} ${st === "soldout" ? "line-through decoration-taupe" : ""}`}
                  >
                    {swatch ? <span className={`size-7 rounded-full border border-black/15 ${st === "soldout" ? "ring-1 ring-sale" : ""}`} style={{ background: swatch }} aria-hidden /> : val}
                  </button>
                );
              })}
            </div>
          </fieldset>
        );
      })}
      {error && <p role="alert" className="err">{error}</p>}
    </div>
  );
}
