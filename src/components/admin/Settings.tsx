"use client";
import { useState } from "react";
import { useStore } from "@/state/context";
import type { PaymentMethod, ShippingConfig, StoreSettings as Settings } from "@/lib/types";
import { isValidPhone } from "@/lib/checkout";
import { Logo } from "@/components/brand/Logo";
import { Badge, ImageField, Loading, NumberField, PageHeader, Panel, SelectField, TextArea, TextField, Toggle } from "./ui";
import { SocialIcon } from "@/components/ui/social-icons";
import { isValidSocialUrl, platformMeta, SOCIAL_PLATFORMS, socialPlatform, whatsappHref } from "@/lib/social";

const PLATFORM_OPTIONS = SOCIAL_PLATFORMS.map((p) => ({ value: p.id, label: p.label }));

export function Shipping() {
  const { data, update, toast, ready } = useStore();
  const [d, setD] = useState<ShippingConfig | null>(null);
  if (!ready) return <Loading />;
  const s = d ?? data.shipping;
  const setZone = (i: number, p: Partial<ShippingConfig["zones"][number]>) => setD({ ...s, zones: s.zones.map((z, k) => k === i ? { ...z, ...p } : z) });
  return (
    <>
      <PageHeader title="Shipping" subtitle="Delivery charges used at checkout." actions={<button className="btn btn-primary" disabled={!d} onClick={async () => { const saved = await update("shipping", s); if (saved) { setD(null); toast("Shipping saved"); } }}>Save changes</button>} />
      <div className="grid gap-6 md:grid-cols-2">
        {s.zones.map((z, i) => (
          <Panel key={z.id} title={z.label}>
            <div className="space-y-4">
              <TextField label="Label shown at checkout" value={z.label} onChange={(v) => setZone(i, { label: v })} />
              <NumberField label={`Delivery charge (${data.settings.currencySymbol})`} value={z.charge} onChange={(v) => setZone(i, { charge: v ?? 0 })} />
              <NumberField label="Free delivery above subtotal (optional)" value={z.freeAbove} onChange={(v) => setZone(i, { freeAbove: v })} hint="Leave empty for no free-delivery threshold." />
              <TextField label="Note (optional)" value={z.note} onChange={(v) => setZone(i, { note: v })} />
            </div>
          </Panel>
        ))}
      </div>
      <Panel title="District & area rules" className="mt-6"><p className="text-sm text-mocha">Not available yet. The data model already reserves <code>shipping.rules</code> (zone, district, area, charge) so rules can be added later without changing checkout.</p></Panel>
    </>
  );
}

export function Payments() {
  const { data, update, ready } = useStore();
  if (!ready) return <Loading />;
  const patch = (id: string, p: Partial<PaymentMethod>) => update("payment", data.payment.map((m) => m.id === id ? { ...m, ...p } : m));
  return (
    <>
      <PageHeader title="Payments" subtitle="Cash on Delivery is the only payment method enabled for this launch." />
      <ul className="space-y-4">{data.payment.map((m) => (
        <li key={m.id}><Panel>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div><p className="font-display text-xl font-semibold">{m.label} {m.available ? <Badge tone={m.enabled ? "ok" : "neutral"}>{m.enabled ? "Active" : "Off"}</Badge> : <Badge tone="warn">Future integration</Badge>}</p><p className="text-sm text-mocha">{m.description}</p></div>
            <Toggle label={m.available ? "Enabled at checkout" : "Not available yet"} checked={m.enabled} disabled={!m.available} onChange={(v) => patch(m.id, { enabled: v })} />
          </div>
          {m.id === "cod" && !m.enabled && <p role="alert" className="err mt-2">With Cash on Delivery off, customers cannot place orders.</p>}
        </Panel></li>))}</ul>
    </>
  );
}

export function StoreSettings() {
  const { data, update, toast, ready } = useStore();
  const [d, setD] = useState<Settings | null>(null);
  const [test, setTest] = useState("01712345678");
  if (!ready) return <Loading />;
  const s = d ?? data.settings;
  const set = (p: Partial<Settings>) => setD({ ...s, ...p });
  const dirty = !!d;
  const patchSocial = (i: number, p: Partial<Settings["social"][number]>) => set({ social: s.social.map((x, k) => (k === i ? { ...x, ...p } : x)) });
  const addSocial = () => {
    const used = new Set(s.social.map((x) => x.id));
    const next = SOCIAL_PLATFORMS.find((p) => !used.has(p.id)) ?? SOCIAL_PLATFORMS[SOCIAL_PLATFORMS.length - 1];
    set({ social: [...s.social, { id: next.id, label: next.label, url: "", visible: true }] });
  };
  const footerSocials = s.social.filter((x) => x.visible && x.url.trim() && isValidSocialUrl(x.url));
  const whatsappLink = whatsappHref(s.whatsapp, `Hello ${s.storeName}, I would like to know more about your products.`);
  const wordmark = s.logoTextMode === "image" && s.logoTextImage ? s.logoTextImage : "";
  async function save() {
    try { new RegExp(s.phonePattern); } catch { toast("The phone pattern is not a valid regular expression."); return; }
    const saved = await update("settings", s);
    if (saved) { setD(null); toast("Settings saved"); }
  }
  return (
    <>
      <PageHeader title="Store settings" actions={<button className="btn btn-primary" disabled={!dirty} onClick={save}>Save changes</button>} />
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Identity & logo">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-6 rounded-ctl bg-sand/50 p-4"><Logo name={s.storeName} image={s.logoImage} textImage={wordmark} /><div className="rounded-ctl bg-espresso p-3"><Logo tone="light" name={s.storeName} image={s.logoImage} textImage={wordmark} /></div></div>
            <p className="hint">The built-in RIWA monogram and wordmark are SVG (/brand/*.svg). Upload your own logo here and it replaces the monogram in the header, the footer and the browser favicon.</p>
            <ImageField label="Logo image" value={s.logoImage} onChange={(v) => set({ logoImage: v })} hint="Use a square PNG, WebP or SVG, at least 256×256. Leave empty to keep the built-in monogram." />
            <SelectField
              label="Beside the logo"
              value={s.logoTextMode}
              options={[{ value: "text", label: "Store name text" }, { value: "image", label: "Uploaded image" }]}
              onChange={(v) => set({ logoTextMode: v === "image" ? "image" : "text" })}
              hint="Text stays on now; switch to an image once you have a wordmark file."
            />
            {s.logoTextMode === "image" && (
              <ImageField label="Logo text image" value={s.logoTextImage} onChange={(v) => set({ logoTextImage: v })} hint="A wide transparent PNG/SVG wordmark works best. Leave empty to show the store name again." />
            )}
            <TextField label="Store name" value={s.storeName} onChange={(v) => set({ storeName: v })} hint="Used as the text lockup and as the logo's alt text." />
            <TextField label="Tagline" value={s.tagline} onChange={(v) => set({ tagline: v })} />
          </div>
        </Panel>
        <Panel title="Support & contact">
          <div className="space-y-4">
            <TextField label="Support email" type="email" value={s.supportEmail} onChange={(v) => set({ supportEmail: v })} />
            <TextField label="Support phone" value={s.supportPhone} onChange={(v) => set({ supportPhone: v })} />
            <TextField
              label="WhatsApp number (optional)"
              value={s.whatsapp} onChange={(v) => set({ whatsapp: v })}
              placeholder="01712345678"
              error={s.whatsapp.trim() && !isValidPhone(s.whatsapp, s.phonePattern) ? "Enter a valid mobile number, for example 01712345678 or +8801712345678." : undefined}
              hint="Adds a WhatsApp button to the footer that opens a chat with this number."
            />
            {whatsappLink && <p className="hint break-all">Chat link: {whatsappLink}</p>}
            <TextArea label="Address" rows={2} value={s.address} onChange={(v) => set({ address: v })} />
          </div>
        </Panel>
        <Panel title="Social links" actions={<button className="btn btn-soft btn-sm" onClick={addSocial}>Add link</button>}>
          <p className="hint">Every visible link with a full URL is shown as an icon in the storefront footer.</p>
          <div className="mt-3 flex flex-wrap items-center gap-2 rounded-ctl bg-espresso p-3">
            {whatsappLink && <span className="inline-flex items-center gap-1.5 rounded-full bg-[#25d366] px-3 py-1 text-[0.7rem] font-semibold text-[#06352a]"><SocialIcon platform="whatsapp" width={14} height={14} /> WhatsApp us</span>}
            {footerSocials.map((x, i) => (
              <span key={i} title={x.label} className="grid size-8 place-items-center rounded-full border border-cream/20 text-cream/80"><SocialIcon platform={socialPlatform(x)} width={15} height={15} /></span>
            ))}
            {!whatsappLink && footerSocials.length === 0 && <p className="text-xs text-cream/60">Nothing visible in the footer yet.</p>}
          </div>
          <ul className="mt-4 space-y-3">
            {s.social.map((x, i) => {
              const platform = socialPlatform(x);
              const invalid = !!x.url.trim() && !isValidSocialUrl(x.url);
              return (
                <li key={`${x.id}-${i}`} className="rounded-ctl border border-sand p-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <SelectField
                      label="Platform" value={platform} options={PLATFORM_OPTIONS}
                      onChange={(v) => patchSocial(i, { id: v, label: platformMeta(v).label })}
                    />
                    <TextField
                      label="Profile link" value={x.url} placeholder={platformMeta(platform).placeholder}
                      onChange={(v) => patchSocial(i, { url: v })}
                      error={invalid ? "Use a full link, for example https://instagram.com/yourpage" : undefined}
                    />
                  </div>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                    <Toggle label="Show in footer" checked={x.visible} onChange={(v) => patchSocial(i, { visible: v })} />
                    <div className="flex items-center gap-2">
                      <span className="grid size-9 place-items-center rounded-full bg-espresso text-cream"><SocialIcon platform={platform} width={16} height={16} /></span>
                      <button className="btn btn-danger btn-sm" onClick={() => set({ social: s.social.filter((_, k) => k !== i) })}>Remove</button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
          {s.social.length === 0 && <p className="mt-3 text-sm text-mocha">No links yet. Add your Facebook, Instagram, TikTok or WhatsApp profile.</p>}
        </Panel>
        <Panel title="Currency & display">
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="Currency code" value={s.currencyCode} onChange={(v) => set({ currencyCode: v })} />
            <TextField label="Currency symbol" value={s.currencySymbol} onChange={(v) => set({ currencySymbol: v })} />
            <NumberField label="Products per page" min={4} value={s.productsPerPage} onChange={(v) => set({ productsPerPage: v ?? 12 })} />
            <NumberField label="Low-stock threshold" value={s.lowStockThreshold} onChange={(v) => set({ lowStockThreshold: v ?? 5 })} />
          </div>
        </Panel>
        <Panel title="Marketing & analytics">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div><p className="font-medium">Meta Pixel</p><p className="hint">Track storefront visits and completed purchases.</p></div>
              <Badge tone={s.marketing?.metaPixelEnabled && /^\d{5,20}$/.test(s.marketing.metaPixelId.trim()) ? "ok" : "warn"}>{s.marketing?.metaPixelEnabled && /^\d{5,20}$/.test(s.marketing.metaPixelId.trim()) ? "Enabled" : "Not enabled"}</Badge>
            </div>
            <Toggle label="Enable Meta Pixel" checked={!!s.marketing?.metaPixelEnabled} onChange={(v) => set({ marketing: { ...(s.marketing ?? { metaPixelEnabled: false, metaPixelId: "" }), metaPixelEnabled: v } })} />
            <TextField label="Meta Pixel ID" value={s.marketing?.metaPixelId ?? ""} onChange={(v) => set({ marketing: { ...(s.marketing ?? { metaPixelEnabled: false, metaPixelId: "" }), metaPixelId: v.replace(/\D/g, "") } })} hint="Only the numeric Pixel ID is required here. The browser Pixel ID is public by design." />
            <div className="rounded-xl bg-sand/50 p-3 text-sm text-mocha">
              <p className="font-semibold">Events included</p>
              <p className="mt-1">PageView, ViewContent, AddToCart, InitiateCheckout, Search and Purchase. Purchase fires after the server confirms the order; browser and server Purchase events share the same event ID for deduplication.</p>
              <p className="mt-2">For server-side Conversions API, set <code>META_ACCESS_TOKEN</code> and <code>META_GRAPH_API_VERSION</code> in the hosting environment. Never put the access token in Admin or a NEXT_PUBLIC variable.</p>
            </div>
          </div>
        </Panel>
        <Panel title="Checkout validation & accounts">
          <div className="space-y-4">
            <TextField label="Mobile number pattern (regular expression)" value={s.phonePattern} onChange={(v) => set({ phonePattern: v })} hint="Default accepts Bangladesh mobiles like 01712345678 or +8801712345678." />
            <TextField label="Test a number" value={test} onChange={setTest} />
            <p className="text-sm" aria-live="polite">{isValidPhone(test, s.phonePattern) ? <Badge tone="ok">Valid</Badge> : <Badge tone="bad">Invalid</Badge>}</p>
            <p className="rounded-ctl bg-sand/60 p-3 text-sm text-mocha">Guest checkout is enabled. Customer sign-in and customer password accounts are not part of this release.</p>
          </div>
        </Panel>

      </div>
    </>
  );
}
