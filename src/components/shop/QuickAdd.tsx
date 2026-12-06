"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Product } from "@/lib/types";
import { findVariant, variantPrice, type Selection } from "@/lib/catalog";
import { useStore } from "@/state/context";
import { Modal } from "@/components/ui/Modal";
import { Img } from "@/components/ui/Img";
import { OptionPicker } from "./OptionPicker";
import { Price, useMoney } from "./Price";
import { t } from "@/lib/messages";

export function QuickAddDialog({ product, intent = "add", onClose }: { product: Product | null; intent?: "add" | "buy"; onClose: () => void }) {
  return (
    <Modal open={!!product} onClose={onClose} title={product ? `Choose options` : "Quick add"}>
      {product && <QuickAddBody key={product.id} product={product} intent={intent} onClose={onClose} />}
    </Modal>
  );
}

function QuickAddBody({ product, intent, onClose }: { product: Product; intent: "add" | "buy"; onClose: () => void }) {
  const { addToCart, openCart } = useStore();
  const router = useRouter();
  const money = useMoney();
  const [sel, setSel] = useState<Selection>({});
  const [error, setError] = useState("");
  const v = findVariant(product, sel);
  const soldOut = !!v && v.stock <= 0;

  function add() {
    if (!v) { setError("Please choose all options before adding to cart."); return; }
    const r = addToCart(product.id, v.id, 1);
    if (!r.ok) { setError(r.message); return; }
    onClose();
    if (intent === "buy") { router.push("/checkout"); return; }
    openCart();
  }

  return (
    <div className="space-y-5">
      <div className="flex gap-4">
        <div className="relative aspect-[4/5] w-24 shrink-0 overflow-hidden rounded-card bg-sand"><Img src={v?.image || product.images[0]?.url || ""} alt="" sizes="96px" /></div>
        <div className="min-w-0">
          <p className="font-medium leading-snug">{product.title}</p>
          <div className="mt-1">{v ? <p className="text-lg font-semibold">{money(variantPrice(product, v))}</p> : <Price product={product} />}</div>
          {v && <p className="mt-1 text-xs text-taupe">{soldOut ? "Sold out" : v.stock <= 5 ? t.common.lowStock(v.stock) : "In stock"}</p>}
        </div>
      </div>
      <OptionPicker product={product} selection={sel} onChange={(s) => { setSel(s); setError(""); }} error={error} />
      <button type="button" className="btn btn-primary w-full" onClick={add} disabled={soldOut}>{soldOut ? t.common.soldOut : intent === "buy" ? t.common.buyNow : t.common.addToCart}</button>
    </div>
  );
}
