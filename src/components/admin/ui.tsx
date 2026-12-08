"use client";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useStore } from "@/state/context";
import type { MediaItem } from "@/lib/types";
import { Modal } from "@/components/ui/Modal";
import { Img } from "@/components/ui/Img";

export const slugify = (s: string) => s.toLowerCase().trim().replace(/[^a-z0-9\u0980-\u09FF]+/g, "-").replace(/(^-|-$)/g, "");
export const uid = (p: string) => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** Reads a JSON body even when a proxy answered with plain text (e.g. "413 Request Entity Too Large"). */
export async function jsonBody<T>(response: Response): Promise<T | null> {
  try { return await response.json() as T; } catch { return null; }
}

/** Tells the admin shell that the owner cookie is gone, so the sign-in form is shown again. */
export function notifyOwnerSignedOut() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event("riwa-admin-unauthorized"));
}

/** Turns a failed admin response into a readable message instead of a JSON parse error. */
export function requestError(response: Response, payload: { error?: string } | null, fallback = "Request failed"): string {
  if (payload?.error) return payload.error;
  if (response.status === 401) { notifyOwnerSignedOut(); return "Your session expired. Please sign in again."; }
  if (response.status === 403) return "The server blocked this request. Reload the admin page and try again.";
  if (response.status === 413) return "That file is too large for the server. Try a smaller image.";
  if (response.status === 502 || response.status === 504) return "The server took too long to answer. Please try again.";
  return `${fallback} (HTTP ${response.status}).`;
}

const UPLOAD_MAX_EDGE = 1800;
const UPLOAD_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

/** Shrinks and re-encodes large photos in the browser, so uploads stay small and fast. */
async function shrinkImage(file: File): Promise<File> {
  if (!UPLOAD_TYPES.has(file.type) || file.size < 350_000) return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, UPLOAD_MAX_EDGE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");
    if (!context) { bitmap.close(); return file; }
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", 0.86));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], `${file.name.replace(/\.[^.]+$/, "")}.webp`, { type: "image/webp" });
  } catch { return file; }
}

/** Uploads one image to the configured bucket and returns its public URL. Shared by the media library and every image picker. */
export async function uploadMediaFile(file: File, onProgress?: (label: string) => void): Promise<{ url: string; name: string }> {
  const form = new FormData();
  form.set("file", await shrinkImage(file));
  onProgress?.("Uploading…");
  const response = await fetch("/api/admin/media", { method: "POST", body: form });
  const result = await jsonBody<{ url?: string; error?: string }>(response);
  if (!response.ok || !result?.url) throw new Error(requestError(response, result, "Upload failed"));
  return { url: result.url, name: file.name.replace(/\.[^.]+$/, "") };
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div><h1 className="text-3xl font-semibold md:text-4xl">{title}</h1>{subtitle && <p className="mt-1 max-w-2xl text-sm text-mocha">{subtitle}</p>}</div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

/**
 * Top-of-page save controls for editors that keep a local draft (homepage builder, navigation).
 * Nothing reaches the database until the owner presses Save changes.
 */
export function SaveActions({ dirty, saving, onSave, onDiscard, label = "Save changes" }: {
  dirty: boolean; saving?: boolean; onSave: () => void; onDiscard?: () => void; label?: string;
}) {
  return (
    <>
      {dirty && <span className="self-center text-xs font-semibold text-sale">Unsaved changes</span>}
      {onDiscard && <button type="button" className="btn btn-soft" disabled={!dirty || saving} onClick={onDiscard}>Discard</button>}
      <button type="button" className="btn btn-primary" disabled={!dirty || saving} onClick={onSave}>{saving ? "Saving…" : label}</button>
    </>
  );
}

export function Panel({ title, children, actions, className = "" }: { title?: string; children: ReactNode; actions?: ReactNode; className?: string }) {
  return (
    <section className={`card p-5 ${className}`}>
      {(title || actions) && <div className="mb-4 flex items-center justify-between gap-3">{title && <h2 className="font-display text-xl font-semibold">{title}</h2>}{actions}</div>}
      {children}
    </section>
  );
}

export function Field({ label, hint, error, children, id }: { label: string; hint?: string; error?: string; children: ReactNode; id?: string }) {
  return (<div><label className="label" htmlFor={id}>{label}</label>{children}{hint && <p className="hint">{hint}</p>}{error && <p role="alert" className="err">{error}</p>}</div>);
}

export function TextField({ label, value, onChange, hint, error, type = "text", placeholder, required, disabled }: {
  label: string; value: string; onChange: (v: string) => void; hint?: string; error?: string; type?: string; placeholder?: string; required?: boolean; disabled?: boolean;
}) {
  const id = useId();
  return (<Field label={label} hint={hint} error={error} id={id}><input id={id} type={type} className="input" value={value} placeholder={placeholder} required={required} disabled={disabled} aria-invalid={!!error} onChange={(e) => onChange(e.target.value)} /></Field>);
}
export function NumberField({ label, value, onChange, hint, error, min = 0, disabled }: { label: string; value: number | null; onChange: (v: number | null) => void; hint?: string; error?: string; min?: number; disabled?: boolean }) {
  const id = useId();
  // The field keeps its own text while the Owner types. Binding the raw number back on every
  // keystroke is what turned a default 0 into "05" as soon as a price was entered.
  const [raw, setRaw] = useState(value == null ? "" : String(value));
  const [seen, setSeen] = useState<number | null>(value);
  const [editing, setEditing] = useState(false);
  if (!editing && seen !== value && !(raw === "" && value === 0)) { setSeen(value); setRaw(value == null ? "" : String(value)); }
  function change(text: string) {
    const next = text.replace(/^0+(?=\d)/, "");
    setRaw(next);
    const parsed = next === "" ? null : Math.round(Number(next));
    setSeen(parsed);
    onChange(parsed !== null && Number.isFinite(parsed) ? parsed : null);
  }
  return (<Field label={label} hint={hint} error={error} id={id}><input id={id} type="number" inputMode="numeric" min={min} className="input" value={raw} disabled={disabled} aria-invalid={!!error} onFocus={(event) => { setEditing(true); event.currentTarget.select(); }} onBlur={() => setEditing(false)} onChange={(event) => change(event.target.value)} /></Field>);
}
/** A text field that saves once typing pauses (or on blur) instead of on every keystroke. */
export function AutoSaveTextField({ label, value, onSave, hint, debounce = 800 }: { label: string; value: string; onSave: (v: string) => void; hint?: string; debounce?: number }) {
  const id = useId();
  const [draft, setDraft] = useState(value);
  const [seen, setSeen] = useState(value);
  const [editing, setEditing] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pending = useRef<string | null>(null);
  // The cleanup below runs on unmount, so it must see the newest props, not the first render's.
  const latest = useRef({ value, onSave });
  useEffect(() => { latest.current = { value, onSave }; }, [value, onSave]);
  if (!editing && seen !== value) { setSeen(value); setDraft(value); }
  // Send whatever is still waiting in the debounce window. Called on blur, on page hide and on
  // unmount (navigating to another admin screen used to drop the last ~0.8 s of typing).
  function sendPending() {
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
    const next = pending.current;
    pending.current = null;
    if (next !== null && next !== latest.current.value) latest.current.onSave(next);
    return next;
  }
  useEffect(() => {
    const hide = () => { sendPending(); };
    window.addEventListener("pagehide", hide);
    return () => { window.removeEventListener("pagehide", hide); sendPending(); };
  }, []);
  function flush() {
    const next = sendPending();
    if (next !== null) setSeen(next);
  }
  function change(text: string) {
    setDraft(text);
    pending.current = text;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(flush, debounce);
  }
  return (<Field label={label} hint={hint} id={id}><input id={id} className="input" value={draft} onFocus={() => setEditing(true)} onChange={(event) => change(event.target.value)} onBlur={() => { flush(); setEditing(false); }} /></Field>);
}
export function TextArea({ label, value, onChange, hint, rows = 4 }: { label: string; value: string; onChange: (v: string) => void; hint?: string; rows?: number }) {
  const id = useId();
  return (<Field label={label} hint={hint} id={id}><textarea id={id} rows={rows} className="input" value={value} onChange={(e) => onChange(e.target.value)} /></Field>);
}
export function SelectField({ label, value, onChange, options, hint }: { label: string; value: string; onChange: (v: string) => void; options: { value: string; label: string }[]; hint?: string }) {
  const id = useId();
  return (<Field label={label} hint={hint} id={id}><select id={id} className="input" value={value} onChange={(e) => onChange(e.target.value)}>{options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></Field>);
}
export function Toggle({ label, checked, onChange, hint, disabled }: { label: string; checked: boolean; onChange: (v: boolean) => void; hint?: string; disabled?: boolean }) {
  return (
    <label className={`flex min-h-11 items-start gap-3 ${disabled ? "opacity-50" : "cursor-pointer"}`}>
      <input type="checkbox" role="switch" className="mt-1.5 size-4" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span><span className="text-sm font-medium">{label}</span>{hint && <span className="hint block !mt-0">{hint}</span>}</span>
    </label>
  );
}

export function Badge({ tone = "neutral", children }: { tone?: "neutral" | "ok" | "warn" | "bad"; children: ReactNode }) {
  const c = { neutral: "bg-sand text-mocha", ok: "bg-ok/15 text-ok", warn: "bg-gold/20 text-mocha", bad: "bg-sale/15 text-sale" }[tone];
  return <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${c}`}>{children}</span>;
}

export function Stat({ label, value, note }: { label: string; value: ReactNode; note?: string }) {
  return (<div className="card p-5"><p className="text-xs font-semibold uppercase tracking-wider text-taupe">{label}</p><p className="mt-2 font-display text-3xl font-semibold">{value}</p>{note && <p className="mt-1 text-xs text-taupe">{note}</p>}</div>);
}

export function BarChart({ data, format, label }: { data: { label: string; value: number }[]; format: (n: number) => string; label: string }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div role="img" aria-label={label}>
      <div className="flex h-40 items-end gap-1">
        {data.map((d, i) => (
          <div key={i} className="group relative flex h-full flex-1 items-end" title={`${d.label}: ${format(d.value)}`}>
            <div className="w-full rounded-t-md bg-gold/80 transition group-hover:bg-espresso" style={{ height: `${Math.max(2, (d.value / max) * 100)}%` }} />
          </div>
        ))}
      </div>
      <div className="mt-1 flex justify-between text-[0.65rem] text-taupe"><span>{data[0]?.label}</span><span>{data[data.length - 1]?.label}</span></div>
    </div>
  );
}

export function DataTable({ head, children, empty }: { head: string[]; children: ReactNode; empty?: string }) {
  return (
    <div className="card overflow-x-auto">
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead className="border-b border-sand text-xs uppercase tracking-wider text-taupe"><tr>{head.map((h, i) => <th key={i} scope="col" className="px-4 py-3 font-semibold">{h}</th>)}</tr></thead>
        <tbody className="divide-y divide-sand">{children}</tbody>
      </table>
      {empty && <p className="p-6 text-center text-sm text-taupe">{empty}</p>}
    </div>
  );
}

export function MediaPickerModal({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (url: string, alt: string) => void }) {
  const { data, update, toast } = useStore();
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const items = data.media.filter((m) => !q || (m.alt + m.folder + m.tags.join(" ")).toLowerCase().includes(q.toLowerCase()));

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    const added: MediaItem[] = [];
    for (const file of Array.from(files)) {
      try {
        const uploaded = await uploadMediaFile(file);
        added.push({ id: uid("m"), url: uploaded.url, alt: uploaded.name, folder: "uploads", tags: [] });
      } catch (error) {
        toast(error instanceof Error ? error.message : `${file.name} could not be uploaded.`);
      }
    }
    if (added.length) {
      const saved = await update("media", [...added, ...data.media]);
      if (saved) {
        toast(`${added.length} image(s) uploaded`);
        // A single upload is almost always meant to be picked right away.
        if (added.length === 1) { onPick(added[0].url, added[0].alt); onClose(); }
      }
    }
    setBusy(false);
    if (inputRef.current) inputRef.current.value = "";
  }

  return (
    <Modal open={open} onClose={onClose} title="Choose from media library" wide>
      <div className="mb-4 flex flex-wrap items-center gap-3 rounded-ctl bg-sand/50 p-3">
        <input ref={inputRef} type="file" accept="image/*" multiple className="sr-only" id="mp-upload" onChange={(e) => upload(e.target.files)} />
        <label htmlFor="mp-upload" className={`btn btn-primary cursor-pointer ${busy ? "pointer-events-none opacity-60" : ""}`}>{busy ? "Uploading…" : "Upload image"}</label>
        <p className="text-xs text-taupe">JPG, PNG, WebP or AVIF up to 8 MB. Uploaded files are added to the media library and saved immediately.</p>
      </div>
      <label className="sr-only" htmlFor="mp-q">Search media</label>
      <input id="mp-q" className="input mb-4" placeholder="Search by alt text, folder or tag" value={q} onChange={(e) => setQ(e.target.value)} />
      <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4">
        {items.map((m) => (
          <li key={m.id}><button type="button" onClick={() => { onPick(m.url, m.alt); onClose(); }} className="relative block aspect-square w-full overflow-hidden rounded-ctl border border-sand hover:border-espresso" title={m.alt}><Img src={m.url} alt={m.alt} sizes="160px" /></button></li>
        ))}
      </ul>
      {items.length === 0 && <p className="py-8 text-center text-sm text-taupe">No media found. Upload an image above to add one.</p>}
    </Modal>
  );
}

export function ImageField({ label, value, onChange, hint }: { label: string; value: string; onChange: (v: string) => void; hint?: string }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  return (
    <div>
      <label className="label" htmlFor={id}>{label}</label>
      <div className="flex gap-3">
        <span className="relative size-14 shrink-0 overflow-hidden rounded-ctl border border-sand bg-sand"><Img src={value} alt="" sizes="56px" /></span>
        <div className="flex-1 space-y-2">
          <input id={id} className="input" value={value} onChange={(e) => onChange(e.target.value)} placeholder="/images/… or paste URL" />
          <button type="button" className="btn btn-soft btn-sm" onClick={() => setOpen(true)}>Choose from library</button>
        </div>
      </div>
      {hint && <p className="hint">{hint}</p>}
      <MediaPickerModal open={open} onClose={() => setOpen(false)} onPick={(u) => onChange(u)} />
    </div>
  );
}

export function downloadFile(name: string, content: string, mime = "text/csv") {
  const url = URL.createObjectURL(new Blob([content], { type: `${mime};charset=utf-8` }));
  const a = document.createElement("a");
  a.href = url; a.download = name; a.click();
  URL.revokeObjectURL(url);
}

export function move<T>(arr: T[], i: number, dir: -1 | 1): T[] {
  const j = i + dir;
  if (j < 0 || j >= arr.length) return arr;
  const out = [...arr];
  [out[i], out[j]] = [out[j], out[i]];
  return out;
}

export function Loading() { return <p className="py-16 text-center text-taupe">Loading…</p>; }

