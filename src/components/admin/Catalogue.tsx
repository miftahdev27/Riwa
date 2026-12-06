"use client";
import { useRef, useState } from "react";
import { useStore } from "@/state/context";
import type { AttributeDef, Category, MediaItem } from "@/lib/types";
import { totalStock } from "@/lib/catalog";
import { Img } from "@/components/ui/Img";
import { Modal } from "@/components/ui/Modal";
import { CategoryIcon } from "@/components/ui/CategoryIcon";
import { Badge, DataTable, Field, ImageField, Loading, move, PageHeader, Panel, SelectField, slugify, TextArea, TextField, Toggle, uid } from "./ui";
import { IconPicker } from "./IconPicker";

/* ---------------------------------- Categories ---------------------------------- */
export function Categories() {
  const { data, update, toast, ready } = useStore();
  const [edit, setEdit] = useState<Category | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [iconOpen, setIconOpen] = useState(false);
  const [err, setErr] = useState("");
  if (!ready) return <Loading />;

  const sorted = (parent: string | null) => data.categories.filter((c) => c.parentId === parent).sort((a, b) => a.sortOrder - b.sortOrder);
  const rows: { c: Category; depth: number; siblings: Category[]; idx: number }[] = [];
  const walk = (parent: string | null, depth: number) => { const sib = sorted(parent); sib.forEach((c, idx) => { rows.push({ c, depth, siblings: sib, idx }); walk(c.id, depth + 1); }); };
  walk(null, 0);

  function swap(sib: Category[], i: number, dir: -1 | 1) {
    const moved = move(sib, i, dir);
    const order = new Map(moved.map((c, k) => [c.id, k]));
    update("categories", data.categories.map((c) => order.has(c.id) ? { ...c, sortOrder: order.get(c.id)! } : c));
  }
  function open(c: Category | null) {
    setErr(""); setIsNew(!c); setIconOpen(false);
    setEdit(c ? { ...c } : { id: uid("cat"), slug: "", name: "", description: "", parentId: null, image: "", icon: "", visible: true, sortOrder: data.categories.length });
  }
  function save() {
    if (!edit) return;
    const slug = edit.slug || slugify(edit.name);
    if (!edit.name.trim()) return setErr("Name is required.");
    if (data.categories.some((c) => c.id !== edit.id && c.slug === slug)) return setErr("Another category uses this slug.");
    if (edit.parentId === edit.id) return setErr("A category cannot be its own parent.");
    const next = { ...edit, slug, icon: edit.icon?.trim() || "" };
    update("categories", isNew ? [...data.categories, next] : data.categories.map((c) => c.id === next.id ? next : c));
    setEdit(null);
    setIconOpen(false);
  }
  function remove(c: Category) {
    if (data.categories.some((x) => x.parentId === c.id)) return toast("Move or delete its subcategories first.");
    if (data.products.some((p) => p.categoryId === c.id)) return toast("Reassign this category's products first.");
    if (confirm(`Delete category “${c.name}”?`)) update("categories", data.categories.filter((x) => x.id !== c.id));
  }
  // parent choices exclude self and own descendants
  const bad = new Set<string>();
  if (edit) { const stack = [edit.id]; while (stack.length) { const id = stack.pop()!; bad.add(id); data.categories.filter((c) => c.parentId === id).forEach((c) => stack.push(c.id)); } }

  return (
    <>
      <PageHeader title="Categories" subtitle="Nest categories as deep as you need. Order here controls order in the storefront." actions={<button className="btn btn-primary" onClick={() => open(null)}>New category</button>} />
      <DataTable head={["Category", "Slug", "Products", "Visible", "Actions"]}>
        {rows.map(({ c, depth, siblings, idx }) => (
          <tr key={c.id}>
            <td className="px-4 py-3"><span style={{ paddingLeft: depth * 20 }} className="inline-flex items-center gap-2 font-medium"><CategoryIcon icon={c.icon} slug={c.slug} size={16} className="text-taupe" />{depth > 0 && "↳ "}{c.name}</span></td>
            <td className="px-4 py-3 text-taupe">{c.slug}</td>
            <td className="px-4 py-3">{data.products.filter((p) => p.categoryId === c.id).length}</td>
            <td className="px-4 py-3">{c.visible ? <Badge tone="ok">Visible</Badge> : <Badge>Hidden</Badge>}</td>
            <td className="px-4 py-3"><div className="flex flex-wrap gap-2">
              <button className="btn btn-soft btn-sm" aria-label={`Move ${c.name} up`} disabled={idx === 0} onClick={() => swap(siblings, idx, -1)}>↑</button>
              <button className="btn btn-soft btn-sm" aria-label={`Move ${c.name} down`} disabled={idx === siblings.length - 1} onClick={() => swap(siblings, idx, 1)}>↓</button>
              <button className="btn btn-soft btn-sm" onClick={() => open(c)}>Edit</button>
              <button className="btn btn-danger btn-sm" onClick={() => remove(c)}>Delete</button></div></td>
          </tr>
        ))}
      </DataTable>
      <Modal open={!!edit} onClose={() => setEdit(null)} title={isNew ? "New category" : "Edit category"}>
        {edit && <div className="space-y-4">
          <TextField label="Name" value={edit.name} onChange={(v) => setEdit({ ...edit, name: v })} required />
          <TextField label="Slug" value={edit.slug} onChange={(v) => setEdit({ ...edit, slug: slugify(v) })} hint="Used in the URL. Leave empty to generate." />
          <SelectField label="Parent category" value={edit.parentId ?? ""} onChange={(v) => setEdit({ ...edit, parentId: v || null })} options={[{ value: "", label: "None (top level)" }, ...data.categories.filter((c) => !bad.has(c.id)).map((c) => ({ value: c.id, label: c.name }))]} />
          <TextArea label="Description" rows={3} value={edit.description} onChange={(v) => setEdit({ ...edit, description: v })} />
          <ImageField label="Image" value={edit.image} onChange={(v) => setEdit({ ...edit, image: v })} />
          <Field label="Category icon" hint="Shown beside this category in the shop filter. Search in English or Bengali; leave empty to use the suggested icon.">
            <div className="flex flex-wrap items-center gap-2">
              <span className="grid size-10 place-items-center rounded-ctl border border-sand bg-ivory text-espresso">
                <CategoryIcon icon={edit.icon} slug={edit.slug} size={22} />
              </span>
              <button type="button" className="btn btn-soft btn-sm" aria-expanded={iconOpen} onClick={() => setIconOpen((open) => !open)}>
                {iconOpen ? "Close picker" : "Choose icon"}
              </button>
              {edit.icon ? <button type="button" className="btn btn-soft btn-sm" onClick={() => setEdit({ ...edit, icon: "" })}>Use default</button> : null}
            </div>
            {iconOpen && (
              <div className="mt-2">
                <IconPicker
                  open={iconOpen}
                  onClose={() => setIconOpen(false)}
                  value={edit.icon ?? ""}
                  suggestName={edit.name}
                  suggestSlug={edit.slug}
                  onPick={(name) => { setEdit({ ...edit, icon: name }); setIconOpen(false); }}
                />
              </div>
            )}
          </Field>
          <Toggle label="Visible in storefront" checked={edit.visible} onChange={(v) => setEdit({ ...edit, visible: v })} />
          {err && <p role="alert" className="err">{err}</p>}
          <div className="flex justify-end gap-2"><button className="btn btn-soft" onClick={() => setEdit(null)}>Cancel</button><button className="btn btn-primary" onClick={save}>Save</button></div>
        </div>}
      </Modal>
    </>
  );
}

/* ---------------------------------- Attributes ---------------------------------- */
export function Attributes() {
  const { data, update, toast, ready } = useStore();
  const [sel, setSel] = useState<string>("");
  const [val, setVal] = useState("");
  const [swatch, setSwatch] = useState("#cccccc");
  if (!ready) return <Loading />;
  const a = data.attributes.find((x) => x.id === (sel || data.attributes[0]?.id));
  const patch = (id: string, p: Partial<AttributeDef>) => update("attributes", data.attributes.map((x) => x.id === id ? { ...x, ...p } : x));
  const usedBy = (id: string) => data.products.filter((p) => p.optionGroups.some((g) => g.attributeId === id) || p.attributeValues[id]);

  function addAttr() {
    const name = prompt("Attribute name (e.g. Fabric, Model, Fragrance volume)")?.trim();
    if (!name) return;
    const id = slugify(name) || uid("attr");
    if (data.attributes.some((x) => x.id === id)) return toast("An attribute with this name already exists.");
    update("attributes", [...data.attributes, { id, name, type: "select", filterable: true, values: [] }]);
    setSel(id);
  }
  function removeAttr(x: AttributeDef) {
    const u = usedBy(x.id);
    if (u.length) return toast(`Used by ${u.length} product(s). Remove it from them first.`);
    if (confirm(`Delete attribute “${x.name}”?`)) { update("attributes", data.attributes.filter((y) => y.id !== x.id)); setSel(""); }
  }
  function addValue() {
    if (!a || !val.trim()) return;
    if (a.values.some((v) => v.value.toLowerCase() === val.trim().toLowerCase())) return toast("That value already exists.");
    patch(a.id, { values: [...a.values, { value: val.trim(), swatch: a.type === "color" ? swatch : undefined }] });
    setVal("");
  }
  function removeValue(v: string) {
    if (!a) return;
    if (data.products.some((p) => p.optionGroups.some((g) => g.attributeId === a.id && g.values.includes(v)) || p.attributeValues[a.id] === v)) return toast("This value is used by a product.");
    patch(a.id, { values: a.values.filter((x) => x.value !== v) });
  }

  return (
    <>
      <PageHeader title="Attributes & options" subtitle="Reusable definitions (Size, Color, Material…). Each product picks which ones it uses." actions={<button className="btn btn-primary" onClick={addAttr}>New attribute</button>} />
      <div className="grid gap-6 md:grid-cols-[240px_1fr]">
        <ul className="card h-fit divide-y divide-sand">{data.attributes.map((x) => <li key={x.id}><button onClick={() => setSel(x.id)} aria-current={a?.id === x.id} className={`flex w-full items-center justify-between px-4 py-3 text-left text-sm ${a?.id === x.id ? "bg-sand font-semibold" : "hover:bg-sand/50"}`}>{x.name}<span className="text-taupe">{x.values.length}</span></button></li>)}</ul>
        {a && (
          <Panel title={a.name} actions={<button className="btn btn-danger btn-sm" onClick={() => removeAttr(a)}>Delete attribute</button>}>
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField label="Name" value={a.name} onChange={(v) => patch(a.id, { name: v })} />
              <SelectField label="Type" value={a.type} onChange={(v) => patch(a.id, { type: v as AttributeDef["type"] })} options={[{ value: "select", label: "List of values" }, { value: "color", label: "Color swatches" }]} />
              <Toggle label="Use as storefront filter" checked={a.filterable} onChange={(v) => patch(a.id, { filterable: v })} />
            </div>
            <h3 className="mb-2 mt-6 font-sans text-sm font-semibold">Values</h3>
            <ul className="flex flex-wrap gap-2">{a.values.map((v) => (
              <li key={v.value} className="chip">
                {a.type === "color" && <input type="color" aria-label={`Swatch for ${v.value}`} className="size-5 cursor-pointer border-0 bg-transparent p-0" value={v.swatch ?? "#cccccc"} onChange={(e) => patch(a.id, { values: a.values.map((x) => x.value === v.value ? { ...x, swatch: e.target.value } : x) })} />}
                {v.value}<button className="ml-1 text-taupe hover:text-sale" aria-label={`Remove ${v.value}`} onClick={() => removeValue(v.value)}>✕</button></li>))}</ul>
            <div className="mt-4 flex max-w-md gap-2">
              <input aria-label="New value" className="input" placeholder="Add a value" value={val} onChange={(e) => setVal(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addValue()} />
              {a.type === "color" && <input type="color" aria-label="New swatch colour" className="h-11 w-12 rounded-ctl border border-beige bg-ivory p-1" value={swatch} onChange={(e) => setSwatch(e.target.value)} />}
              <button className="btn btn-soft" onClick={addValue}>Add</button>
            </div>
            <p className="hint mt-3">Used by {usedBy(a.id).length} product(s).</p>
          </Panel>
        )}
      </div>
    </>
  );
}

/* ------------------------------- Variants & stock -------------------------------- */
function Commit({ value, onCommit, label, className = "" }: { value: number | null; onCommit: (v: number | null) => void; label: string; className?: string }) {
  const [v, setV] = useState(value?.toString() ?? "");
  const [seen, setSeen] = useState(value);
  if (seen !== value) { setSeen(value); setV(value?.toString() ?? ""); }
  return <input aria-label={label} type="number" min={0} className={`input !min-h-9 ${className}`} value={v} onChange={(e) => setV(e.target.value)} onBlur={() => onCommit(v === "" ? null : Math.max(0, Math.round(Number(v))))} />;
}

export function VariantsStock() {
  const { data, update, ready } = useStore();
  const [q, setQ] = useState("");
  const [low, setLow] = useState(false);
  const [limit, setLimit] = useState(80);
  if (!ready) return <Loading />;
  type Row = { pid: string; vid: string | null; title: string; label: string; sku: string; price: number | null; base: number; stock: number; active: boolean };
  const rows: Row[] = data.products.filter((p) => !q || (p.title + p.sku).toLowerCase().includes(q.toLowerCase())).flatMap<Row>((p) =>
    p.variants.length ? p.variants.map((v) => ({ pid: p.id, vid: v.id, title: p.title, label: Object.values(v.options).join(" / "), sku: v.sku, price: v.price, base: p.price, stock: v.stock, active: v.active }))
      : [{ pid: p.id, vid: null, title: p.title, label: "Single item", sku: p.sku, price: null, base: p.price, stock: p.stock, active: true }]);
  const filtered = rows.filter((r) => !low || r.stock <= data.settings.lowStockThreshold);
  const patch = (r: Row, v: { stock?: number; price?: number | null; active?: boolean }) =>
    update("products", data.products.map((p) => p.id !== r.pid ? p : r.vid ? { ...p, variants: p.variants.map((x) => x.id === r.vid ? { ...x, ...v } : x) } : { ...p, stock: v.stock ?? p.stock }));
  return (
    <>
      <PageHeader title="Variants & stock" subtitle="Quick inventory view across all products. Edit values and press Tab to save. Create or remove variants inside each product." />
      <div className="mb-4 flex flex-wrap items-center gap-4"><div className="min-w-60 flex-1"><label className="sr-only" htmlFor="vq">Search</label><input id="vq" className="input" placeholder="Search product or SKU" value={q} onChange={(e) => setQ(e.target.value)} /></div><Toggle label="Low stock only" checked={low} onChange={setLow} /></div>
      <DataTable head={["Product", "Variant", "SKU", "Price override", "Stock", "Active"]} empty={filtered.length ? undefined : "Nothing to show."}>
        {filtered.slice(0, limit).map((r) => (
          <tr key={`${r.pid}-${r.vid}`}>
            <td className="px-4 py-2 font-medium">{r.title}</td><td className="px-4 py-2">{r.label}</td><td className="px-4 py-2 text-taupe">{r.sku}</td>
            <td className="px-4 py-2">{r.vid ? <Commit label={`Price override for ${r.title} ${r.label}`} value={r.price} onCommit={(v) => patch(r, { price: v })} className="w-28" /> : <span className="text-taupe">—</span>}</td>
            <td className="px-4 py-2"><Commit label={`Stock for ${r.title} ${r.label}`} value={r.stock} onCommit={(v) => patch(r, { stock: v ?? 0 })} className="w-24" /></td>
            <td className="px-4 py-2">{r.vid ? <input type="checkbox" className="size-4" aria-label={`Active ${r.title} ${r.label}`} checked={r.active} onChange={(e) => patch(r, { active: e.target.checked })} /> : <Badge tone="ok">Yes</Badge>}</td>
          </tr>))}
      </DataTable>
      {filtered.length > limit && <div className="mt-4 text-center"><button className="btn btn-secondary" onClick={() => setLimit(limit + 100)}>Show more ({filtered.length - limit} left)</button></div>}
      <p className="mt-3 text-xs text-taupe">{filtered.length} rows · total units {data.products.reduce((a, p) => a + totalStock(p), 0)}</p>
    </>
  );
}

/* --------------------------------- Media library --------------------------------- */
export function MediaLibrary() {
  const { data, update, toast, ready } = useStore();
  const [q, setQ] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const replaceRef = useRef<HTMLInputElement>(null);
  const [replaceId, setReplaceId] = useState<string | null>(null);
  if (!ready) return <Loading />;
  const items = data.media.filter((m) => !q || (m.alt + m.folder + m.tags.join(" ")).toLowerCase().includes(q.toLowerCase()));
  const patch = (id: string, p: Partial<MediaItem>) => update("media", data.media.map((m) => m.id === id ? { ...m, ...p } : m));

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    const added: MediaItem[] = [];
    for (const file of Array.from(files)) {
      try {
        const form = new FormData(); form.set("file", file);
        const response = await fetch("/api/admin/media", { method: "POST", body: form });
        const result = await response.json() as { url?: string; error?: string };
        if (!response.ok || !result.url) throw new Error(result.error || "Upload failed.");
        added.push({ id: uid("m"), url: result.url, alt: file.name.replace(/\.[^.]+$/, ""), folder: "uploads", tags: [] });
      } catch (error) { toast(error instanceof Error ? error.message : `${file.name} could not be uploaded.`); }
    }
    if (added.length) { await update("media", [...added, ...data.media]); toast(`${added.length} image(s) uploaded to media storage.`); }
    if (inputRef.current) inputRef.current.value = "";
  }
  async function replace(files: FileList | null) {
    const file = files?.[0];
    if (!file || !replaceId) return;
    try {
      const form = new FormData(); form.set("file", file);
      const response = await fetch("/api/admin/media", { method: "POST", body: form });
      const result = await response.json() as { url?: string; error?: string };
      if (!response.ok || !result.url) throw new Error(result.error || "Upload failed.");
      await patch(replaceId, { url: result.url });
    } catch (error) { toast(error instanceof Error ? error.message : "Image could not be uploaded."); }
    setReplaceId(null);
    if (replaceRef.current) replaceRef.current.value = "";
  }
  return (
    <>
      <PageHeader title="Media library" subtitle="Upload and manage product, category and campaign images. Uploads are stored in your configured S3-compatible bucket (Cloudflare R2 supported)."
        actions={<><input ref={inputRef} type="file" accept="image/*" multiple className="sr-only" id="up" onChange={(e) => upload(e.target.files)} /><label htmlFor="up" className="btn btn-primary cursor-pointer">Upload images</label></>} />
      <input ref={replaceRef} type="file" accept="image/*" className="sr-only" aria-label="Replace image file" onChange={(e) => replace(e.target.files)} />
      <div className="mb-4"><label className="sr-only" htmlFor="mq">Search media</label><input id="mq" className="input" placeholder="Search alt text, folder or tag" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <ul className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
        {items.map((m) => {
          const i = data.media.findIndex((x) => x.id === m.id);
          return (
            <li key={m.id} className="card overflow-hidden">
              <div className="relative aspect-square bg-sand"><Img src={m.url} alt={m.alt} sizes="300px" /></div>
              <div className="space-y-2 p-3">
                <TextField label="Alt text" value={m.alt} onChange={(v) => patch(m.id, { alt: v })} />
                <div className="grid grid-cols-2 gap-2"><TextField label="Folder" value={m.folder} onChange={(v) => patch(m.id, { folder: v })} /><TextField label="Tags" value={m.tags.join(", ")} onChange={(v) => patch(m.id, { tags: v.split(",").map((x) => x.trim()).filter(Boolean) })} /></div>
                <div className="flex flex-wrap gap-1.5">
                  <button className="btn btn-soft btn-sm" aria-label="Move earlier" disabled={i === 0} onClick={() => update("media", move(data.media, i, -1))}>←</button>
                  <button className="btn btn-soft btn-sm" aria-label="Move later" disabled={i === data.media.length - 1} onClick={() => update("media", move(data.media, i, 1))}>→</button>
                  <button className="btn btn-soft btn-sm" onClick={() => { setReplaceId(m.id); replaceRef.current?.click(); }}>Replace</button>
                  <button className="btn btn-danger btn-sm" onClick={() => { if (confirm("Delete this media item? Products using the URL keep it until edited.")) update("media", data.media.filter((x) => x.id !== m.id)); }}>Delete</button>
                </div>
              </div>
            </li>);
        })}
      </ul>
    </>
  );
}
