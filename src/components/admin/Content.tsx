"use client";
import Link from "next/link";
import { useState } from "react";
import { useStore } from "@/state/context";
import type { CmsPage, FooterGroup, HomeItem, HomeSection, HomeSectionType, NavItem } from "@/lib/types";
import { Modal } from "@/components/ui/Modal";
import { Badge, DataTable, ImageField, Loading, move, NumberField, PageHeader, Panel, SaveActions, SelectField, slugify, TextArea, TextField, Toggle, uid } from "./ui";

const TYPE_LABEL: Record<HomeSectionType, string> = {
  hero: "Hero campaign", tiles: "Seasonal / collection tiles", categories: "Featured categories", collection: "Curated product collection",
  rail: "Product row (featured / new / sale)", promos: "Promo banners", services: "Brand & service info",
};

/* -------------------------------- Homepage builder -------------------------------- */
export function HomepageBuilder() {
  const { data, update, ready, toast } = useStore();
  const saved = data.homepage;
  // Edits stay in a local draft so a whole page can be arranged first and written in one save.
  const [draft, setDraft] = useState<HomeSection[] | null>(null);
  const [selId, setSelId] = useState("");
  const [addType, setAddType] = useState<HomeSectionType>("collection");
  const [pq, setPq] = useState("");
  const [saving, setSaving] = useState(false);
  if (!ready) return <Loading />;
  const sections = draft ?? saved;
  const dirty = draft !== null && JSON.stringify(draft) !== JSON.stringify(saved);
  const sel = sections.find((s) => s.id === selId) ?? sections[0];
  const put = (next: HomeSection[]) => setDraft(next);
  async function save() {
    if (!draft || saving) return;
    setSaving(true);
    const ok = await update("homepage", draft);
    setSaving(false);
    if (!ok) return;
    setDraft(null);
    toast("Homepage changes saved");
  }
  const patch = (p: Partial<HomeSection>) => sel && put(sections.map((s) => s.id === sel.id ? { ...s, ...p } : s));
  const setItem = (i: number, p: Partial<HomeItem>) => patch({ items: (sel.items ?? []).map((x, k) => k === i ? { ...x, ...p } : x) });
  const withCtas = sel && ["hero", "collection", "rail"].includes(sel.type);

  function add() {
    const base: HomeSection = { id: uid("sec"), type: addType, visible: true, title: TYPE_LABEL[addType], subtitle: "" };
    if (addType === "tiles" || addType === "promos" || addType === "services") base.items = [{ title: "New item", href: "/", image: "" }];
    if (addType === "categories") base.categoryIds = [];
    if (addType === "collection") base.productIds = [];
    if (addType === "rail") { base.source = "featured"; base.limit = 8; }
    put([...sections, base]);
    setSelId(base.id);
  }
  const productPool = data.products.filter((p) => !pq || p.title.toLowerCase().includes(pq.toLowerCase()));

  return (
    <>
      <PageHeader title="Homepage builder" subtitle={dirty ? "You have unsaved changes. Press Save changes to publish them." : "Add, reorder, hide and edit predefined blocks, then save them all at once."} actions={<><Link href="/" target="_blank" className="btn btn-soft">Preview storefront ↗</Link><SaveActions dirty={dirty} saving={saving} onSave={save} onDiscard={() => { setDraft(null); toast("Unsaved changes discarded"); }} /></>} />
      <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
        <div className="space-y-4">
          <ol className="card divide-y divide-sand">{sections.map((s, i) => (
            <li key={s.id} className={`flex items-center gap-2 p-3 ${sel?.id === s.id ? "bg-sand/70" : ""}`}>
              <button className="min-w-0 flex-1 text-left" onClick={() => setSelId(s.id)} aria-current={sel?.id === s.id}><span className="block truncate text-sm font-semibold">{s.title || TYPE_LABEL[s.type]}</span><span className="block text-xs text-taupe">{TYPE_LABEL[s.type]}</span></button>
              {!s.visible && <Badge>Hidden</Badge>}
              <button className="btn btn-soft btn-sm !px-2" aria-label="Move up" disabled={i === 0} onClick={() => put(move(sections, i, -1))}>↑</button>
              <button className="btn btn-soft btn-sm !px-2" aria-label="Move down" disabled={i === sections.length - 1} onClick={() => put(move(sections, i, 1))}>↓</button>
            </li>))}</ol>
          <Panel title="Add a section"><div className="space-y-3"><SelectField label="Block type" value={addType} onChange={(v) => setAddType(v as HomeSectionType)} options={Object.entries(TYPE_LABEL).map(([value, label]) => ({ value, label }))} /><button className="btn btn-primary w-full" onClick={add}>Add section</button></div></Panel>
        </div>
        {sel && (
          <Panel title={`Edit: ${TYPE_LABEL[sel.type]}`} actions={<button className="btn btn-danger btn-sm" onClick={() => { if (confirm("Remove this section from the homepage?")) { put(sections.filter((s) => s.id !== sel.id)); setSelId(""); } }}>Remove</button>}>
            <div className="space-y-5">
              <Toggle label="Visible on homepage" checked={sel.visible} onChange={(v) => patch({ visible: v })} />
              {sel.type === "hero" && <TextField label="Eyebrow" value={sel.eyebrow ?? ""} onChange={(v) => patch({ eyebrow: v })} />}
              <TextField label="Heading" value={sel.title ?? ""} onChange={(v) => patch({ title: v })} />
              <TextArea label="Subheading" rows={2} value={sel.subtitle ?? ""} onChange={(v) => patch({ subtitle: v })} />
              {sel.type === "hero" && <ImageField label="Campaign image" value={sel.image ?? ""} onChange={(v) => patch({ image: v })} hint="Wide landscape images work best." />}
              {withCtas && <div className="grid gap-4 sm:grid-cols-2"><TextField label="Button label" value={sel.ctaLabel ?? ""} onChange={(v) => patch({ ctaLabel: v })} /><TextField label="Button URL" value={sel.ctaHref ?? ""} onChange={(v) => patch({ ctaHref: v })} /></div>}
              {sel.type === "hero" && <div className="grid gap-4 sm:grid-cols-2"><TextField label="Second button label" value={sel.secondaryLabel ?? ""} onChange={(v) => patch({ secondaryLabel: v })} /><TextField label="Second button URL" value={sel.secondaryHref ?? ""} onChange={(v) => patch({ secondaryHref: v })} /></div>}
              {sel.type === "rail" && <div className="grid gap-4 sm:grid-cols-2"><SelectField label="Show" value={sel.source ?? "featured"} onChange={(v) => patch({ source: v as HomeSection["source"] })} options={[{ value: "featured", label: "Featured products" }, { value: "newest", label: "Newest products" }, { value: "sale", label: "Products on sale" }]} /><NumberField label="Number of products" min={1} value={sel.limit ?? 8} onChange={(v) => patch({ limit: v ?? 8 })} /></div>}
              {sel.type === "categories" && <fieldset><legend className="label">Categories shown (in this order of selection)</legend><div className="flex flex-wrap gap-2">{data.categories.map((c) => { const on = (sel.categoryIds ?? []).includes(c.id); return <button key={c.id} type="button" aria-pressed={on} className={`chip ${on ? "!border-espresso !bg-espresso text-cream" : ""}`} onClick={() => patch({ categoryIds: on ? (sel.categoryIds ?? []).filter((x) => x !== c.id) : [...(sel.categoryIds ?? []), c.id] })}>{c.name}</button>; })}</div></fieldset>}
              {sel.type === "collection" && (
                <fieldset><legend className="label">Products in this collection</legend>
                  <ol className="mb-3 space-y-1">{(sel.productIds ?? []).map((id, i) => { const p = data.products.find((x) => x.id === id); return <li key={id} className="flex items-center gap-2 rounded-ctl bg-sand/50 px-3 py-1.5 text-sm"><span className="flex-1 truncate">{p?.title ?? id}</span><button className="btn btn-soft btn-sm !px-2" aria-label="Move up" onClick={() => patch({ productIds: move(sel.productIds ?? [], i, -1) })}>↑</button><button className="btn btn-soft btn-sm !px-2" aria-label="Move down" onClick={() => patch({ productIds: move(sel.productIds ?? [], i, 1) })}>↓</button><button className="btn btn-soft btn-sm !px-2" aria-label="Remove" onClick={() => patch({ productIds: (sel.productIds ?? []).filter((x) => x !== id) })}>✕</button></li>; })}</ol>
                  <input aria-label="Search products to add" className="input mb-2" placeholder="Search products to add" value={pq} onChange={(e) => setPq(e.target.value)} />
                  <div className="max-h-48 overflow-y-auto rounded-ctl border border-sand p-2">{productPool.map((p) => <label key={p.id} className="flex min-h-9 cursor-pointer items-center gap-2 text-sm"><input type="checkbox" checked={(sel.productIds ?? []).includes(p.id)} onChange={(e) => patch({ productIds: e.target.checked ? [...(sel.productIds ?? []), p.id] : (sel.productIds ?? []).filter((x) => x !== p.id) })} />{p.title}</label>)}</div>
                </fieldset>
              )}
              {(sel.type === "tiles" || sel.type === "promos" || sel.type === "services") && (
                <fieldset><legend className="label">Items</legend>
                  <ul className="space-y-4">{(sel.items ?? []).map((it, i) => (
                    <li key={i} className="rounded-ctl border border-sand p-3"><div className="grid gap-3 sm:grid-cols-2">
                      <TextField label="Title" value={it.title} onChange={(v) => setItem(i, { title: v })} />
                      {sel.type === "services" ? <TextField label="Text" value={it.text ?? ""} onChange={(v) => setItem(i, { text: v })} /> : <TextField label="Link URL" value={it.href ?? ""} onChange={(v) => setItem(i, { href: v })} />}
                      {sel.type !== "services" && <TextField label="Subtitle" value={it.subtitle ?? ""} onChange={(v) => setItem(i, { subtitle: v })} />}
                      {sel.type === "promos" && <TextField label="Button label" value={it.ctaLabel ?? ""} onChange={(v) => setItem(i, { ctaLabel: v })} />}
                      {sel.type !== "services" && <div className="sm:col-span-2"><ImageField label="Image" value={it.image ?? ""} onChange={(v) => setItem(i, { image: v })} /></div>}</div>
                      <div className="mt-3 flex gap-2"><button className="btn btn-soft btn-sm" disabled={i === 0} onClick={() => patch({ items: move(sel.items ?? [], i, -1) })}>↑</button><button className="btn btn-soft btn-sm" disabled={i === (sel.items ?? []).length - 1} onClick={() => patch({ items: move(sel.items ?? [], i, 1) })}>↓</button><button className="btn btn-danger btn-sm" onClick={() => patch({ items: (sel.items ?? []).filter((_, k) => k !== i) })}>Remove</button></div></li>))}</ul>
                  <button className="btn btn-soft btn-sm mt-3" onClick={() => patch({ items: [...(sel.items ?? []), { title: "New item", href: "/", image: "" }] })}>Add item</button>
                </fieldset>
              )}
            </div>
          </Panel>
        )}
      </div>
    </>
  );
}

/* --------------------------------- Content pages --------------------------------- */
export function ContentPages() {
  const { data, update, ready } = useStore();
  const [edit, setEdit] = useState<CmsPage | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [err, setErr] = useState("");
  if (!ready) return <Loading />;
  const urlOf = (p: CmsPage) => (p.slug === "about" || p.slug === "contact" ? `/${p.slug}` : `/policies/${p.slug}`);
  function save() {
    if (!edit) return;
    const slug = slugify(edit.slug || edit.title);
    if (!edit.title.trim() || !slug) return setErr("Title is required.");
    if (data.pages.some((p) => p.id !== edit.id && p.slug === slug)) return setErr("Another page uses this slug.");
    const next = { ...edit, slug };
    update("pages", isNew ? [...data.pages, next] : data.pages.map((p) => p.id === next.id ? next : p));
    setEdit(null);
  }
  return (
    <>
      <PageHeader title="Content pages" subtitle="About, Contact, policies and custom pages. Custom pages are served at /policies/your-slug." actions={<button className="btn btn-primary" onClick={() => { setErr(""); setIsNew(true); setEdit({ id: uid("pg"), slug: "", title: "", body: "", status: "draft", seo: { title: "", description: "" } }); }}>New page</button>} />
      <DataTable head={["Title", "URL", "Status", "Actions"]}>
        {data.pages.map((p) => (<tr key={p.id}><td className="px-4 py-3 font-medium">{p.title}</td><td className="px-4 py-3 text-taupe">{urlOf(p)}</td><td className="px-4 py-3"><Badge tone={p.status === "published" ? "ok" : "neutral"}>{p.status}</Badge></td>
          <td className="px-4 py-3"><div className="flex gap-2"><button className="btn btn-soft btn-sm" onClick={() => { setErr(""); setIsNew(false); setEdit({ ...p, seo: { ...p.seo } }); }}>Edit</button><Link href={urlOf(p)} target="_blank" className="btn btn-soft btn-sm">View</Link>
            {!p.id.startsWith("pg-") && <button className="btn btn-danger btn-sm" onClick={() => confirm("Delete this page?") && update("pages", data.pages.filter((x) => x.id !== p.id))}>Delete</button>}</div></td></tr>))}
      </DataTable>
      <Modal open={!!edit} onClose={() => setEdit(null)} title={isNew ? "New page" : "Edit page"} wide>
        {edit && <div className="space-y-4">
          <TextField label="Title" value={edit.title} onChange={(v) => setEdit({ ...edit, title: v })} required />
          <TextField label="Slug" value={edit.slug} onChange={(v) => setEdit({ ...edit, slug: slugify(v) })} disabled={!isNew && edit.id.startsWith("pg-")} />
          <TextArea label="Body" rows={12} value={edit.body} onChange={(v) => setEdit({ ...edit, body: v })} hint="Blank line = new paragraph. Start a line with “## ” for a heading, “- ” for bullets. Bangla and English are shown as written." />
          <div className="grid gap-4 sm:grid-cols-2"><TextField label="SEO title" value={edit.seo.title} onChange={(v) => setEdit({ ...edit, seo: { ...edit.seo, title: v } })} /><TextField label="SEO description" value={edit.seo.description} onChange={(v) => setEdit({ ...edit, seo: { ...edit.seo, description: v } })} /></div>
          <SelectField label="Status" value={edit.status} onChange={(v) => setEdit({ ...edit, status: v as CmsPage["status"] })} options={[{ value: "published", label: "Published" }, { value: "draft", label: "Draft" }]} />
          {err && <p role="alert" className="err">{err}</p>}
          <div className="flex justify-end gap-2"><button className="btn btn-soft" onClick={() => setEdit(null)}>Cancel</button><button className="btn btn-primary" onClick={save}>Save page</button></div>
        </div>}
      </Modal>
    </>
  );
}

/* ---------------------------- Navigation & footer menus ---------------------------- */
function NavList({ items, onChange, depth = 0 }: { items: NavItem[]; onChange: (n: NavItem[]) => void; depth?: number }) {
  const set = (i: number, p: Partial<NavItem>) => onChange(items.map((x, k) => k === i ? { ...x, ...p } : x));
  return (
    <ul className={`space-y-3 ${depth ? "ml-5 mt-3 border-l border-sand pl-4" : ""}`}>
      {items.map((it, i) => (
        <li key={it.id}>
          <div className="grid items-end gap-2 sm:grid-cols-[1fr_1fr_auto]">
            <TextField label="Label" value={it.label} onChange={(v) => set(i, { label: v })} />
            <TextField label="URL" value={it.href} onChange={(v) => set(i, { href: v })} />
            <div className="flex flex-wrap items-center gap-1.5 pb-1"><Toggle label="Show" checked={it.visible} onChange={(v) => set(i, { visible: v })} />
              <button className="btn btn-soft btn-sm !px-2" aria-label="Move up" disabled={i === 0} onClick={() => onChange(move(items, i, -1))}>↑</button>
              <button className="btn btn-soft btn-sm !px-2" aria-label="Move down" disabled={i === items.length - 1} onClick={() => onChange(move(items, i, 1))}>↓</button>
              <button className="btn btn-danger btn-sm" onClick={() => onChange(items.filter((_, k) => k !== i))}>Delete</button></div>
          </div>
          {depth === 0 && it.children && <NavList items={it.children} depth={1} onChange={(c) => set(i, { children: c })} />}
          {depth === 0 && <button className="btn btn-soft btn-sm mt-2" onClick={() => set(i, { children: [...(it.children ?? []), { id: uid("n"), label: "New link", href: "/", visible: true }] })}>Add sub-link</button>}
        </li>
      ))}
    </ul>
  );
}

export function Navigation() {
  const { data, update, ready, toast } = useStore();
  const savedNav = data.navigation;
  const [draft, setDraft] = useState<typeof savedNav | null>(null);
  const [saving, setSaving] = useState(false);
  if (!ready) return <Loading />;
  const nav = draft ?? savedNav;
  const dirty = draft !== null && JSON.stringify(draft) !== JSON.stringify(savedNav);
  const setNav = (next: typeof savedNav) => setDraft(next);
  const setFooter = (g: FooterGroup[]) => setNav({ ...nav, footer: g });
  async function save() {
    if (!draft || saving) return;
    setSaving(true);
    const ok = await update("navigation", draft);
    setSaving(false);
    if (!ok) return;
    setDraft(null);
    toast("Navigation saved");
  }
  return (
    <>
      <PageHeader title="Navigation & footer" subtitle={dirty ? "You have unsaved changes. Press Save changes to publish them." : "Menus, labels, URLs, order and visibility, saved together with one button."} actions={<SaveActions dirty={dirty} saving={saving} onSave={save} onDiscard={() => { setDraft(null); toast("Unsaved changes discarded"); }} />} />
      <div className="space-y-6">
        <Panel title="Header menu" actions={<button className="btn btn-soft btn-sm" onClick={() => setNav({ ...nav, header: [...nav.header, { id: uid("n"), label: "New link", href: "/", visible: true }] })}>Add link</button>}>
          <NavList items={nav.header} onChange={(h) => setNav({ ...nav, header: h })} />
        </Panel>
        <Panel title="Footer menus" actions={<button className="btn btn-soft btn-sm" onClick={() => setFooter([...nav.footer, { id: uid("f"), title: "New group", links: [] }])}>Add group</button>}>
          <div className="space-y-6">{nav.footer.map((g, gi) => (
            <div key={g.id} className="rounded-ctl border border-sand p-4">
              <div className="mb-3 flex items-end gap-2"><div className="flex-1"><TextField label="Group title" value={g.title} onChange={(v) => setFooter(nav.footer.map((x, k) => k === gi ? { ...x, title: v } : x))} /></div>
                <button className="btn btn-soft btn-sm" disabled={gi === 0} onClick={() => setFooter(move(nav.footer, gi, -1))}>↑</button><button className="btn btn-soft btn-sm" disabled={gi === nav.footer.length - 1} onClick={() => setFooter(move(nav.footer, gi, 1))}>↓</button>
                <button className="btn btn-danger btn-sm" onClick={() => setFooter(nav.footer.filter((_, k) => k !== gi))}>Delete group</button></div>
              <NavList items={g.links} onChange={(l) => setFooter(nav.footer.map((x, k) => k === gi ? { ...x, links: l } : x))} depth={0} />
              <button className="btn btn-soft btn-sm mt-3" onClick={() => setFooter(nav.footer.map((x, k) => k === gi ? { ...x, links: [...x.links, { id: uid("l"), label: "New link", href: "/", visible: true }] } : x))}>Add link</button>
            </div>))}</div>
        </Panel>
      </div>
    </>
  );
}
