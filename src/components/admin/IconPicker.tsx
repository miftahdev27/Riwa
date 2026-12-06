"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { CategoryIcon } from "@/components/ui/CategoryIcon";
import { CloseIcon } from "@/components/ui/icons";
import { iconHref, iconSuggestions, resolveCategoryIcon } from "@/lib/category-icons";

interface CatalogIcon { n: string; t: string; g: string }
interface Catalog { v: number; count: number; groups: string[]; icons: CatalogIcon[] }

const GROUP_LABELS: Record<string, string> = {
  all: "All",
  RIWA: "RIWA",
  clothing: "Clothing",
  tech: "Tech",
  home: "Home",
  beauty: "Beauty",
  food: "Food",
  nature: "Nature",
  health: "Health",
  transport: "Travel",
  business: "Business",
  media: "Media",
  people: "People",
  arrows: "Arrows",
  symbols: "Symbols",
  objects: "Objects",
};

// Common Bengali words shoppers/owners use for filter categories. English tags do the matching.
const BN_ALIASES: [string, string][] = [
  ["পাঞ্জাবি", "panjabi"], ["পাঞ্জাবী", "panjabi"], ["কুর্তা", "kurta"],
  ["টি-শার্ট", "tshirt"], ["টি শার্ট", "tshirt"], ["শার্ট", "shirt"],
  ["জ্যাকেট", "jacket"], ["কোট", "coat"], ["হুডি", "hoodie"], ["সোয়েটার", "sweater"],
  ["প্যান্ট", "trouser"], ["ট্রাউজার", "trouser"], ["জিন্স", "jeans"], ["শার্টিং", "shirt"],
  ["হিজাব", "hijab"], ["স্কার্ফ", "scarf"], ["আতর", "attar"], ["সুগন্ধি", "perfume"],
  ["জায়নামাজ", "prayer mat"], ["জায়নামায", "prayer mat"], ["নামাজ", "prayer"], ["মাদুর", "mat"],
  ["ইসলামিক", "islamic"], ["ইসলাম", "islam"], ["কুরআন", "quran"], ["বই", "book"],
  ["গ্যাজেট", "gadget"], ["ডিভাইস", "device"], ["মোবাইল", "phone"], ["ফোন", "phone"],
  ["ল্যাপটপ", "laptop"], ["কম্পিউটার", "computer"], ["হেডফোন", "headphone"], ["স্পিকার", "speaker"],
  ["ক্যামেরা", "camera"], ["টিভি", "tv"], ["ঘড়ি", "watch"], ["স্মার্টওয়াচ", "watch"],
  ["চশমা", "glasses"], ["ব্যাগ", "bag"], ["ব্যাকপ্যাক", "backpack"], ["জুতা", "shoe"],
  ["স্যান্ডেল", "sandal"], ["মোজা", "sock"], ["টুপি", "hat"], ["গামছা", "towel"],
  ["ঘর", "home"], ["বাসা", "home"], ["আসবাব", "furniture"], ["সোফা", "sofa"],
  ["বিছানা", "bed"], ["বাতি", "lamp"], ["রান্না", "cooking"], ["রান্নাঘর", "kitchen"],
  ["খাবার", "food"], ["চা", "tea"], ["কফি", "coffee"], ["মিষ্টি", "sweet"],
  ["ফল", "fruit"], ["সবজি", "vegetable"], ["ফুল", "flower"], ["গাছ", "tree"],
  ["পাখি", "bird"], ["প্রাণী", "animal"], ["প্রকৃতি", "nature"], ["সূর্য", "sun"],
  ["চাঁদ", "moon"], ["বৃষ্টি", "rain"], ["পানি", "water"], ["আগুন", "fire"],
  ["স্বাস্থ্য", "health"], ["ওষুধ", "medicine"], ["ডাক্তার", "doctor"], ["হাসপাতাল", "hospital"],
  ["ব্যায়াম", "exercise"], ["খেলা", "sport"], ["গাড়ি", "car"], ["বাস", "bus"],
  ["ট্রেন", "train"], ["বিমান", "plane"], ["জাহাজ", "ship"], ["বাইক", "bike"],
  ["মোটরসাইকেল", "motorcycle"], ["ব্যবসা", "business"], ["দোকান", "store"], ["অফিস", "office"],
  ["টাকা", "money"], ["কার্ড", "card"], ["উপহার", "gift"], ["তারকা", "star"],
  ["হৃদয়", "heart"], ["ভালো", "check"], ["বন্ধ", "lock"], ["চাবি", "key"],
  ["সেটিংস", "settings"], ["ঘণ্টা", "bell"], ["কলম", "pen"], ["কাগজ", "paper"],
  ["ছবি", "image"], ["ভিডিও", "video"], ["গান", "music"], ["খবর", "news"],
  ["সময়", "time"], ["তারিখ", "date"], ["ম্যাপ", "map"], ["ইমেইল", "email"],
  ["অফার", "offer"], ["ছাড়", "discount"], ["নতুন", "new"], ["এক্সেসরিজ", "accessories"],
];

const BN_SORTED = [...BN_ALIASES].sort((a, b) => b[0].length - a[0].length);
const BENGALI = /[\u0980-\u09FF]/;

let catalogPromise: Promise<Catalog> | null = null;
function loadCatalog(): Promise<Catalog> {
  if (!catalogPromise) {
    catalogPromise = fetch("/icons/catalog.json").then((response) => {
      if (!response.ok) throw new Error("Could not load the icon catalogue.");
      return response.json() as Promise<Catalog>;
    });
  }
  return catalogPromise;
}

function searchTerms(query: string): string[] {
  let rest = query.toLowerCase().trim();
  if (!rest) return [];
  const out: string[] = [];
  for (const [bn, en] of BN_SORTED) {
    if (rest.includes(bn)) {
      out.push(en);
      rest = rest.split(bn).join(" ");
    }
  }
  out.push(...rest.split(/[^a-z0-9-]+/).filter((term) => term.length > 0 && !BENGALI.test(term)));
  return [...new Set(out)];
}

export function IconPicker({
  open,
  onClose,
  value,
  onPick,
  suggestName = "",
  suggestSlug = "",
}: {
  open: boolean;
  onClose: () => void;
  value: string;
  onPick: (name: string) => void;
  suggestName?: string;
  suggestSlug?: string;
}) {
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState("all");
  const [visible, setVisible] = useState(120);
  const [reload, setReload] = useState(0);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => searchRef.current?.focus(), 60);
    return () => window.clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    if (!open || catalog) return;
    let alive = true;
    loadCatalog()
      .then((next) => { if (alive) setCatalog(next); })
      .catch((err: unknown) => {
        catalogPromise = null;
        if (alive) setError(err instanceof Error ? err.message : "Could not load the icon catalogue.");
      });
    return () => { alive = false; };
  }, [open, catalog, reload]);

  const loading = open && !catalog && !error;
  const terms = useMemo(() => searchTerms(query), [query]);
  const filtered = useMemo(() => {
    if (!catalog) return [];
    const base = group === "all" ? catalog.icons : catalog.icons.filter((icon) => icon.g === group);
    if (!query.trim()) return base;
    if (!terms.length) return [];
    return base.filter((icon) => {
      const hay = `${icon.n} ${icon.t}`.toLowerCase();
      return terms.every((term) => hay.includes(term));
    });
  }, [catalog, group, query, terms]);
  const shown = filtered.slice(0, visible);
  const suggestions = useMemo(
    () => (catalog ? iconSuggestions(suggestName, suggestSlug).filter((name) => catalog.icons.some((icon) => icon.n === name)) : []),
    [catalog, suggestName, suggestSlug],
  );
  const selectedName = resolveCategoryIcon({ icon: value, slug: suggestSlug });

  if (!open) return null;

  return (
    <div role="region" aria-label="Category icon picker" className="rounded-ctl border border-sand bg-ivory/70 p-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="grid size-9 shrink-0 place-items-center rounded-ctl border border-sand bg-white text-espresso">
            <CategoryIcon icon={value} slug={suggestSlug} size={20} />
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">Category icon</p>
            <p className="truncate text-xs text-taupe">{value || `${selectedName} (suggested)`}</p>
          </div>
        </div>
        <button type="button" className="btn btn-soft btn-sm" onClick={onClose} aria-label="Close icon picker">
          <CloseIcon width={15} height={15} />
        </button>
      </div>

      <div className="mt-3">
        <label htmlFor="icon-search" className="sr-only">Search icons</label>
        <input
          id="icon-search"
          ref={searchRef}
          type="search"
          className="input"
          value={query}
          onChange={(event) => { setQuery(event.target.value); setVisible(120); }}
          placeholder="Search: shirt, home, gift… / শার্ট, ঘর, উপহার"
        />
      </div>

      {!loading && !error && catalog && (
        <div className="-mx-1 mt-2 flex gap-1 overflow-x-auto pb-1" role="tablist" aria-label="Icon groups">
          {["all", ...catalog.groups].map((id) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={group === id}
              onClick={() => { setGroup(id); setVisible(120); }}
              className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold transition ${group === id ? "bg-espresso text-ivory" : "bg-sand/70 text-mocha hover:bg-sand"}`}
            >
              {GROUP_LABELS[id] ?? id}
            </button>
          ))}
        </div>
      )}

      {loading && <p className="mt-3 text-sm text-taupe">Loading icons…</p>}
      {error && (
        <div className="mt-3 rounded-ctl border border-sale/25 bg-sale/5 p-3 text-sm">
          <p role="alert" className="text-sale">{error}</p>
          <button type="button" className="btn btn-soft btn-sm mt-2" onClick={() => { catalogPromise = null; setCatalog(null); setError(""); setReload((n) => n + 1); }}>Try again</button>
        </div>
      )}

      {!loading && !error && catalog && (
        <>
          {!query.trim() && suggestions.length > 0 && (
            <div className="mt-3">
              <p className="text-[0.68rem] font-semibold uppercase tracking-[0.14em] text-taupe">Suggested</p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {suggestions.map((name) => (
                  <button
                    key={name}
                    type="button"
                    onClick={() => onPick(name)}
                    className={`flex items-center gap-1.5 rounded-full border px-2 py-1 text-xs transition ${selectedName === name ? "border-espresso bg-espresso text-ivory" : "border-sand bg-white text-mocha hover:border-beige hover:text-espresso"}`}
                  >
                    <svg width={15} height={15} viewBox="0 0 24 24" aria-hidden="true"><use href={iconHref(name)} /></svg>
                    <span className="max-w-[9rem] truncate">{name}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <p className="mt-3 text-xs text-taupe" aria-live="polite">
            {filtered.length === 0
              ? "No icon found. Try an English word such as shirt, home, gift, or tag."
              : `${filtered.length} icons${query.trim() ? " matched" : ""} · ${shown.length} shown`}
          </p>
          {shown.length > 0 && (
            <div className="mt-1.5 grid max-h-72 grid-cols-6 gap-1 overflow-y-auto overscroll-contain rounded-ctl border border-sand bg-white p-1.5 sm:grid-cols-8">
              {shown.map((icon) => (
                <button
                  key={icon.n}
                  type="button"
                  onClick={() => onPick(icon.n)}
                  aria-pressed={value === icon.n}
                  aria-label={icon.n}
                  title={icon.n}
                  className={`grid aspect-square place-items-center rounded-[7px] border transition ${value === icon.n ? "border-espresso bg-sand text-espresso" : "border-transparent text-mocha hover:border-sand hover:bg-ivory"}`}
                >
                  <svg width={20} height={20} viewBox="0 0 24 24" aria-hidden="true"><use href={iconHref(icon.n)} /></svg>
                </button>
              ))}
            </div>
          )}
          {filtered.length > visible && (
            <button type="button" className="btn btn-soft btn-sm mt-2" onClick={() => setVisible((current) => current + 120)}>
              Show more ({filtered.length - visible} left)
            </button>
          )}
          <p className="mt-2 text-[0.68rem] text-taupe">Icons: Lucide (ISC) + original RIWA drawings. Search works in English and Bengali.</p>
        </>
      )}
    </div>
  );
}
