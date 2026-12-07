"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useStore } from "@/state/context";
import type { AttributeDef, Product, Variant } from "@/lib/types";
import { nextProductSku } from "@/lib/sku";
import { totalStock, variantLabel } from "@/lib/catalog";
import { formatMoney, hasValidCompare } from "@/lib/money";
import { Img } from "@/components/ui/Img";
import { Badge, DataTable, Field, ImageField, Loading, move, NumberField, PageHeader, Panel, SelectField, slugify, TextArea, TextField, Toggle, uid } from "./ui";

export function ProductsList() {
  const { data, update, ready } = useStore();
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("all");
  const [status, setStatus] = useState("all");
  // Selecting a parent category also includes everything nested beneath it.
  const categoryIds = useMemo(() => {
    if (category === "all") return null;
    const ids = new Set<string>([category]);
    let grew = true;
    while (grew) {
      grew = false;
      for (const c of data.categories) {
        if (c.parentId && ids.has(c.parentId) && !ids.has(c.id)) { ids.add(c.id); grew = true; }
      }
    }
    return ids;
  }, [category, data.categories]);
  const list = data.products.filter((p) =>
    (status === "all" || p.status === status) &&
    (!categoryIds || categoryIds.has(p.categoryId)) &&
    (!q || (p.title + p.sku).toLowerCase().includes(q.toLowerCase())));
  const money = (n: number) => formatMoney(n, data.settings.currencySymbol);

  function duplicate(p: Product) {
    let slug = `${p.slug}-copy`; let n = 2;
    while (data.products.some((x) => x.slug === slug)) slug = `${p.slug}-copy-${n++}`;
    const id = uid("p");
    const copy: Product = { ...JSON.parse(JSON.stringify(p)), id, slug, title: `${p.title} (copy)`, sku: `${p.sku}-COPY`, status: "draft", createdAt: new Date().toISOString(),
      variants: p.variants.map((v) => ({ ...v, id: `${id}-${v.id.slice(-6)}`, sku: `${v.sku}-COPY` })) };
    update("products", [copy, ...data.products]);
  }
  if (!ready) return <Loading />;
  return (
    <>
      <PageHeader title="Products" subtitle={`${data.products.length} products`} actions={<Link href="/admin/products/new" className="btn btn-primary">New product</Link>} />
      <div className="mb-4 grid gap-3 sm:grid-cols-[1fr_200px_200px]">
        <div><label className="sr-only" htmlFor="pq">Search products</label><input id="pq" className="input" placeholder="Search by name or SKU" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <div><label className="sr-only" htmlFor="pc">Category</label><select id="pc" className="input" value={category} onChange={(e) => setCategory(e.target.value)}><option value="all">All categories</option>{data.categories.map((c) => <option key={c.id} value={c.id}>{c.parentId ? "— " : ""}{c.name}</option>)}</select></div>
        <div><label className="sr-only" htmlFor="ps">Status</label><select id="ps" className="input" value={status} onChange={(e) => setStatus(e.target.value)}><option value="all">All statuses</option><option value="active">Active</option><option value="draft">Draft</option><option value="archived">Archived</option></select></div>
      </div>
      <DataTable head={["Product", "Category", "Price", "Stock", "Status", "Actions"]} empty={list.length ? undefined : "No products match."}>
        {list.map((p) => (
          <tr key={p.id}>
            <td className="px-4 py-3"><div className="flex items-center gap-3"><span className="relative size-12 shrink-0 overflow-hidden rounded-ctl bg-sand"><Img src={p.images[0]?.thumb || p.images[0]?.url || ""} alt="" sizes="48px" /></span><div className="min-w-0"><Link href={`/admin/products/${p.id}`} className="font-medium hover:underline">{p.title}</Link><p className="text-xs text-taupe">{p.sku}</p></div></div></td>
            <td className="px-4 py-3">{data.categories.find((c) => c.id === p.categoryId)?.name ?? "—"}</td>
            <td className="px-4 py-3">{money(p.price)}</td>
            <td className="px-4 py-3">{totalStock(p) <= data.settings.lowStockThreshold ? <Badge tone={totalStock(p) === 0 ? "bad" : "warn"}>{totalStock(p)}</Badge> : totalStock(p)}</td>
            <td className="px-4 py-3"><Badge tone={p.status === "active" ? "ok" : p.status === "archived" ? "bad" : "neutral"}>{p.status}</Badge></td>
            <td className="px-4 py-3"><div className="flex flex-wrap gap-2">
              <Link href={`/admin/products/${p.id}`} className="btn btn-soft btn-sm">Edit</Link>
              <button className="btn btn-soft btn-sm" onClick={() => duplicate(p)}>Duplicate</button>
              <button className="btn btn-soft btn-sm" onClick={() => update("products", data.products.map((x) => x.id === p.id ? { ...x, status: p.status === "archived" ? "draft" : "archived" } : x))}>{p.status === "archived" ? "Restore" : "Archive"}</button>
            </div></td>
          </tr>
        ))}
      </DataTable>
    </>
  );
}

function blank(categoryId: string): Product {
  return { id: uid("p"), slug: "", title: "", sku: "", categoryId, description: "", specs: [], care: "", tags: [], status: "draft", publishAt: null, price: 0, compareAtPrice: null, stock: 0, images: [], optionGroups: [], attributeValues: {}, variants: [], badge: null, featured: false, createdAt: new Date().toISOString(), seo: { title: "", description: "" } };
}


export function ProductEditor({ id }: { id: string }) {
  const { data, ready } = useStore();
  if (!ready) return <Loading />;
  const existing = id === "new" ? null : data.products.find((p) => p.id === id);
  if (id !== "new" && !existing) return <div className="py-16 text-center"><p>Product not found.</p><Link className="btn btn-primary mt-4" href="/admin/products">Back to products</Link></div>;
  return <Editor key={id} initial={existing ?? blank(data.categories[0]?.id ?? "")} isNew={!existing} />;
}

function Editor({ initial, isNew }: { initial: Product; isNew: boolean }) {
  const { data, update, toast } = useStore();
  const router = useRouter();
  const [p, setP] = useState<Product>(initial);
  const [skuTouched, setSkuTouched] = useState(!isNew);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [customVal, setCustomVal] = useState<Record<string, string>>({});
  const [newVar, setNewVar] = useState<Record<string, string>>({});
  const set = <K extends keyof Product>(k: K, v: Product[K]) => setP((x) => ({ ...x, [k]: v }));
  // A new product gets a SKU automatically. It follows the category until the owner edits the field.
  // Generating after mount keeps the server-rendered and hydrated form identical (both start empty).
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (!isNew || skuTouched) return;
    const sku = nextProductSku(data.products, data.categories, p.categoryId);
    setP((x) => (x.sku === sku ? x : { ...x, sku }));
  }, [isNew, skuTouched, p.categoryId, data.products, data.categories]);
  /* eslint-enable react-hooks/set-state-in-effect */
  const attrName = (aid: string) => data.attributes.find((a) => a.id === aid)?.name ?? aid;
  const hasVars = p.variants.length > 0;

  function toggleGroup(a: AttributeDef, on: boolean) {
    if (on) { set("optionGroups", [...p.optionGroups, { attributeId: a.id, values: [] }]); return; }
    if (p.variants.length && !confirm(`Removing ${a.name} as an option will clear this product's variants. Continue?`)) return;
    setP((x) => ({ ...x, optionGroups: x.optionGroups.filter((g) => g.attributeId !== a.id), variants: [] }));
  }
  function toggleValue(aid: string, val: string) {
    setP((x) => ({ ...x, optionGroups: x.optionGroups.map((g) => g.attributeId !== aid ? g : { ...g, values: g.values.includes(val) ? g.values.filter((v) => v !== val) : [...g.values, val] }) }));
  }
  function addCustomValue(a: AttributeDef) {
    const v = (customVal[a.id] ?? "").trim();
    if (!v) return;
    if (!a.values.some((x) => x.value === v)) update("attributes", data.attributes.map((x) => x.id === a.id ? { ...x, values: [...x.values, { value: v, swatch: x.type === "color" ? "#cccccc" : undefined }] } : x));
    setP((x) => ({ ...x, optionGroups: x.optionGroups.map((g) => g.attributeId !== a.id || g.values.includes(v) ? g : { ...g, values: [...g.values, v] }) }));
    setCustomVal({ ...customVal, [a.id]: "" });
  }
  const vcode = (o: Record<string, string>) => p.optionGroups.map((g) => o[g.attributeId]?.replace(/[^A-Za-z0-9]/g, "").slice(0, 4).toUpperCase()).join("-");
  const sameOpts = (a: Record<string, string>, b: Record<string, string>) => p.optionGroups.every((g) => a[g.attributeId] === b[g.attributeId]);

  function addVariant(o: Record<string, string>) {
    if (!p.optionGroups.every((g) => o[g.attributeId])) { toast("Choose a value for every option first."); return; }
    if (p.variants.some((v) => sameOpts(v.options, o))) { toast("That combination already exists."); return; }
    const v: Variant = { id: uid("v"), sku: `${p.sku || "SKU"}-${vcode(o)}`, options: o, price: null, stock: 0, image: null, active: true };
    set("variants", [...p.variants, v]);
  }
  function generateAll() {
    if (!p.optionGroups.length || p.optionGroups.some((g) => !g.values.length)) { toast("Add values to every option first."); return; }
    let combos: Record<string, string>[] = [{}];
    for (const g of p.optionGroups) combos = combos.flatMap((c) => g.values.map((v) => ({ ...c, [g.attributeId]: v })));
    const missing = combos.filter((c) => !p.variants.some((v) => sameOpts(v.options, c)));
    if (!missing.length) { toast("All combinations already exist."); return; }
    if (!confirm(`Create ${missing.length} new variants? You can delete the combinations you do not sell.`)) return;
    set("variants", [...p.variants, ...missing.map((o): Variant => ({ id: uid("v"), sku: `${p.sku || "SKU"}-${vcode(o)}`, options: o, price: null, stock: 0, image: null, active: true }))]);
  }
  const patchVariant = (id: string, patch: Partial<Variant>) => set("variants", p.variants.map((v) => v.id === id ? { ...v, ...patch } : v));

  async function save() {
    const e: Record<string, string> = {};
    const slug = p.slug.trim() || slugify(p.title);
    const sku = p.sku.trim() || nextProductSku(data.products, data.categories, p.categoryId);
    if (!p.title.trim()) e.title = "Title is required.";
    if (!slug) e.slug = "Slug is required.";
    if (data.products.some((x) => x.id !== p.id && x.slug === slug)) e.slug = "Another product already uses this slug.";
    if (data.products.some((x) => x.id !== p.id && x.sku === sku)) e.sku = "SKU must be unique.";
    if (p.price < 0) e.price = "Price cannot be negative.";
    if (p.compareAtPrice != null && p.compareAtPrice <= p.price) e.compareAtPrice = "Compare-at price must be higher than the price, or leave it empty.";
    const skus = p.variants.map((v) => v.sku);
    if (new Set(skus).size !== skus.length || skus.some((s) => !s.trim())) e.variants = "Every variant needs a unique SKU.";
    setErrors(e);
    if (Object.keys(e).length) { toast("Please fix the highlighted fields."); return; }
    const next: Product = { ...p, sku, slug, stock: hasVars ? 0 : p.stock, compareAtPrice: hasValidCompare(p.price, p.compareAtPrice) ? p.compareAtPrice : null, badge: p.badge?.trim() || null };
    const saved = await update("products", isNew ? [next, ...data.products] : data.products.map((x) => x.id === p.id ? next : x));
    if (!saved) return;
    toast("Product saved");
    router.push("/admin/products");
  }

  return (
    <>
      <PageHeader title={isNew ? "New product" : p.title || "Edit product"} actions={<><Link href="/admin/products" className="btn btn-soft">Cancel</Link><button className="btn btn-primary" onClick={save}>Save product</button></>} />
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          <Panel title="Basics">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2"><TextField label="Title" value={p.title} onChange={(v) => set("title", v)} error={errors.title} required /></div>
              <TextField label="Slug" value={p.slug} onChange={(v) => set("slug", slugify(v))} hint="Leave empty to generate from the title." error={errors.slug} />
              <TextField label="SKU" value={p.sku} onChange={(v) => { setSkuTouched(true); set("sku", v); }} hint={isNew ? (skuTouched ? "Leave empty to generate a new SKU on save." : "Generated automatically from the category. You can edit it.") : undefined} error={errors.sku} required />
              <SelectField label="Category" value={p.categoryId} onChange={(v) => set("categoryId", v)} options={data.categories.map((c) => ({ value: c.id, label: (c.parentId ? "— " : "") + c.name }))} />
              <TextField label="Badge (optional)" value={p.badge ?? ""} onChange={(v) => set("badge", v)} hint="Short label such as New. Sale and Sold out are automatic." />
              <TextField label="Tags (comma separated)" value={p.tags.join(", ")} onChange={(v) => set("tags", v.split(",").map((x) => x.trim()).filter(Boolean))} />
              <Toggle label="Featured" checked={p.featured} onChange={(v) => set("featured", v)} hint="Shown in the Featured section on the homepage." />
            </div>
          </Panel>
          <Panel title="Description">
            <TextArea label="Description" rows={7} value={p.description} onChange={(v) => set("description", v)} hint="Bangla, English or mixed. Shown exactly as entered." />
            <div className="mt-4"><TextArea label="Care instructions" rows={3} value={p.care} onChange={(v) => set("care", v)} /></div>
          </Panel>
          <Panel title="Specifications" actions={<button className="btn btn-soft btn-sm" onClick={() => set("specs", [...p.specs, { label: "", value: "" }])}>Add row</button>}>
            <div className="space-y-3">{p.specs.map((s, i) => (
              <div key={i} className="grid grid-cols-[1fr_1fr_auto] gap-2"><input aria-label="Label" className="input" placeholder="Label" value={s.label} onChange={(e) => set("specs", p.specs.map((x, j) => j === i ? { ...x, label: e.target.value } : x))} /><input aria-label="Value" className="input" placeholder="Value" value={s.value} onChange={(e) => set("specs", p.specs.map((x, j) => j === i ? { ...x, value: e.target.value } : x))} /><button className="btn btn-soft btn-sm" aria-label="Remove row" onClick={() => set("specs", p.specs.filter((_, j) => j !== i))}>✕</button></div>))}
              {!p.specs.length && <p className="text-sm text-taupe">No specifications yet.</p>}</div>
          </Panel>
          <Panel title="Images" actions={<button className="btn btn-soft btn-sm" onClick={() => set("images", [...p.images, { id: uid("img"), url: "", alt: p.title }])}>Add image</button>}>
            <ul className="space-y-4">{p.images.map((im, i) => (
              <li key={im.id} className="rounded-ctl border border-sand p-3">
                <ImageField label={`Image ${i + 1}${i === 0 ? " (main)" : ""}`} value={im.url} onChange={(v) => set("images", p.images.map((x) => x.id === im.id ? { ...x, url: v, thumb: undefined } : x))} />
                <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_auto]"><TextField label="Alt text" value={im.alt} onChange={(v) => set("images", p.images.map((x) => x.id === im.id ? { ...x, alt: v } : x))} />
                  <div className="flex items-end gap-2"><button className="btn btn-soft btn-sm" onClick={() => set("images", move(p.images, i, -1))} disabled={i === 0}>↑</button><button className="btn btn-soft btn-sm" onClick={() => set("images", move(p.images, i, 1))} disabled={i === p.images.length - 1}>↓</button><button className="btn btn-danger btn-sm" onClick={() => set("images", p.images.filter((x) => x.id !== im.id))}>Remove</button></div></div>
              </li>))}</ul>
            {!p.images.length && <p className="text-sm text-taupe">No images yet. Add one from the media library.</p>}
          </Panel>
          <Panel title="Options & attributes" actions={<Link href="/admin/attributes" className="text-sm underline">Manage attributes</Link>}>
            <p className="mb-4 text-sm text-mocha">Choose which options this product has. Options are per product: a Punjabi may use Size + Color, an attar only Fragrance volume.</p>
            <div className="space-y-5">{data.attributes.map((a) => {
              const g = p.optionGroups.find((x) => x.attributeId === a.id);
              return (
                <div key={a.id} className="rounded-ctl border border-sand p-4">
                  <Toggle label={`${a.name} as option (variants)`} checked={!!g} onChange={(v) => toggleGroup(a, v)} />
                  {g ? (
                    <div className="mt-3">
                      <div className="flex flex-wrap gap-2">{a.values.map((v) => <button key={v.value} type="button" aria-pressed={g.values.includes(v.value)} onClick={() => toggleValue(a.id, v.value)} className={`chip ${g.values.includes(v.value) ? "!border-espresso !bg-espresso text-cream" : ""}`}>{v.swatch && <span className="size-3 rounded-full border border-black/20" style={{ background: v.swatch }} />}{v.value}</button>)}</div>
                      <div className="mt-3 flex gap-2"><input aria-label={`Custom ${a.name} value`} className="input" placeholder={`Add custom ${a.name.toLowerCase()} value`} value={customVal[a.id] ?? ""} onChange={(e) => setCustomVal({ ...customVal, [a.id]: e.target.value })} /><button className="btn btn-soft" onClick={() => addCustomValue(a)}>Add</button></div>
                    </div>
                  ) : (
                    <div className="mt-2 max-w-xs"><SelectField label={`${a.name} (info / filter only)`} value={p.attributeValues[a.id] ?? ""} onChange={(v) => setP((x) => { const av = { ...x.attributeValues }; if (v) av[a.id] = v; else delete av[a.id]; return { ...x, attributeValues: av }; })} options={[{ value: "", label: "—" }, ...a.values.map((v) => ({ value: v.value, label: v.value }))]} /></div>
                  )}
                </div>);
            })}</div>
          </Panel>
          <Panel title="Variants" actions={p.optionGroups.length ? <button className="btn btn-soft btn-sm" onClick={generateAll}>Generate all combinations</button> : undefined}>
            {!p.optionGroups.length ? <p className="text-sm text-taupe">No options selected. This product is sold as a single item; set price and stock on the right.</p> : (
              <>
                <div className="mb-4 flex flex-wrap items-end gap-3 rounded-ctl bg-sand/50 p-3">
                  {p.optionGroups.map((g) => <div key={g.attributeId} className="min-w-32"><SelectField label={attrName(g.attributeId)} value={newVar[g.attributeId] ?? ""} onChange={(v) => setNewVar({ ...newVar, [g.attributeId]: v })} options={[{ value: "", label: "Choose…" }, ...g.values.map((v) => ({ value: v, label: v }))]} /></div>)}
                  <button className="btn btn-primary" onClick={() => { addVariant(newVar); setNewVar({}); }}>Add variant</button>
                </div>
                {errors.variants && <p role="alert" className="err mb-2">{errors.variants}</p>}
                <div className="overflow-x-auto"><table className="w-full min-w-[720px] text-sm"><thead className="text-left text-xs uppercase text-taupe"><tr><th className="py-2 pr-2">Combination</th><th className="pr-2">SKU</th><th className="pr-2">Price override</th><th className="pr-2">Stock</th><th className="pr-2">Image</th><th>Active</th><th /></tr></thead>
                  <tbody className="divide-y divide-sand">{p.variants.map((v) => (
                    <tr key={v.id}><td className="py-2 pr-2">{variantLabel(p, v, data.attributes).replace(/[A-Za-z ]+: /g, "")}</td>
                      <td className="pr-2"><input aria-label="Variant SKU" className="input !min-h-9" value={v.sku} onChange={(e) => patchVariant(v.id, { sku: e.target.value })} /></td>
                      <td className="pr-2"><input aria-label="Price override" type="number" min={0} className="input !min-h-9 w-24" placeholder={String(p.price)} value={v.price ?? ""} onFocus={(e) => e.currentTarget.select()} onChange={(e) => { const text = e.target.value.replace(/^0+(?=\d)/, ""); patchVariant(v.id, { price: text === "" ? null : Math.round(Number(text)) }); }} /></td>
                      <td className="pr-2"><input aria-label="Stock" type="number" min={0} className="input !min-h-9 w-20" value={v.stock} onFocus={(e) => e.currentTarget.select()} onChange={(e) => patchVariant(v.id, { stock: Math.max(0, Math.round(Number(e.target.value.replace(/^0+(?=\d)/, "")) || 0)) })} /></td>
                      <td className="pr-2"><select aria-label="Variant image" className="input !min-h-9" value={v.image ?? ""} onChange={(e) => patchVariant(v.id, { image: e.target.value || null })}><option value="">Default</option>{p.images.map((im, i) => <option key={im.id} value={im.url}>Image {i + 1}</option>)}</select></td>
                      <td><input type="checkbox" aria-label="Active" className="size-4" checked={v.active} onChange={(e) => patchVariant(v.id, { active: e.target.checked })} /></td>
                      <td><button className="btn btn-danger btn-sm" onClick={() => set("variants", p.variants.filter((x) => x.id !== v.id))}>Delete</button></td></tr>))}</tbody></table>
                  {!p.variants.length && <p className="py-4 text-sm text-taupe">No variants yet. Add only the combinations you actually sell.</p>}</div>
              </>
            )}
          </Panel>
          <Panel title="SEO">
            <div className="space-y-4"><TextField label="SEO title" value={p.seo.title} onChange={(v) => set("seo", { ...p.seo, title: v })} /><TextArea label="SEO description" rows={2} value={p.seo.description} onChange={(v) => set("seo", { ...p.seo, description: v })} /></div>
          </Panel>
        </div>
        <div className="space-y-6 lg:sticky lg:top-6 lg:self-start">
          <Panel title="Publishing">
            <div className="space-y-4">
              <SelectField label="Status" value={p.status} onChange={(v) => set("status", v as Product["status"])} options={[{ value: "draft", label: "Draft" }, { value: "active", label: "Active" }, { value: "archived", label: "Archived" }]} />
              <TextField label="Publish at (optional)" type="datetime-local" value={p.publishAt ? p.publishAt.slice(0, 16) : ""} onChange={(v) => set("publishAt", v ? new Date(v).toISOString() : null)} hint="Active products with a future date stay hidden until then." />
            </div>
          </Panel>
          <Panel title="Pricing & stock">
            <div className="space-y-4">
              <NumberField label={`Price (${data.settings.currencySymbol})`} value={p.price} onChange={(v) => set("price", v ?? 0)} error={errors.price} hint={hasVars ? "Default price. Variants can override it." : undefined} />
              <NumberField label="Compare-at price" value={p.compareAtPrice} onChange={(v) => set("compareAtPrice", v)} error={errors.compareAtPrice} hint="Optional original price, shown struck through." />
              <Field label="Stock" hint={hasVars ? "Stock is managed per variant." : undefined}><input className="input" type="number" min={0} disabled={hasVars} value={hasVars ? totalStock(p) : p.stock} onFocus={(e) => e.currentTarget.select()} onChange={(e) => set("stock", Math.max(0, Math.round(Number(e.target.value.replace(/^0+(?=\d)/, "")) || 0)))} /></Field>
            </div>
          </Panel>
        </div>
      </div>
    </>
  );
}
