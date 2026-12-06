// Generates seed/riwa-store.seed.json and seed/riwa-products.seed.json.
// The generated JSON files are the canonical seed. After generation they can be edited by hand
// or replaced; the app only imports the JSON. Usage: node scripts/build-seed.mjs
import fs from "node:fs";

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = rng(20261);
const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

const COLORS = {
  Black: "#1c1917", "Off White": "#f2ede4", Sand: "#d8c3a5", Olive: "#6b6a45", Navy: "#1f2a44", Charcoal: "#3b3b3b",
  Camel: "#b98a58", Maroon: "#6d2230", Forest: "#2f4a3a", Stone: "#a8a29e", Espresso: "#3e2c23", Grey: "#9ca3af", Cream: "#efe4cf", Brown: "#6f4e37",
};
const attributes = [
  { id: "size", name: "Size", type: "select", filterable: true, values: ["S", "M", "L", "XL", "XXL", "28", "30", "32", "34", "36"].map((v) => ({ value: v })) },
  { id: "color", name: "Color", type: "color", filterable: true, values: Object.entries(COLORS).map(([value, swatch]) => ({ value, swatch })) },
  { id: "material", name: "Material", type: "select", filterable: true, values: ["Cotton", "Cotton blend", "Fleece", "Wool blend", "Corduroy", "Linen blend", "Polyester", "Denim", "Wood", "Glass", "Mixed"].map((v) => ({ value: v })) },
  { id: "fabric", name: "Fabric", type: "select", filterable: false, values: ["Jersey", "Terry", "Waffle", "Twill", "Quilted"].map((v) => ({ value: v })) },
  { id: "fit", name: "Fit", type: "select", filterable: true, values: ["Regular", "Relaxed", "Boxy", "Slim", "Oversized"].map((v) => ({ value: v })) },
  { id: "volume", name: "Fragrance volume", type: "select", filterable: true, values: ["3ml", "6ml", "12ml"].map((v) => ({ value: v })) },
  { id: "model", name: "Model", type: "select", filterable: true, values: ["10000mAh", "20000mAh", "Standard"].map((v) => ({ value: v })) },
];

const categories = [
  { id: "punjabi", name: "Punjabi", description: "Considered Punjabi for winter mornings, Jumu'ah and festive days." },
  { id: "sweatshirts", name: "Sweatshirts", description: "Soft crewnecks and pullovers for cooler days." },
  { id: "boxy-t-shirts", name: "Boxy T-shirts", description: "Heavier tees in a relaxed, boxy cut that layer well." },
  { id: "jackets", name: "Jackets", description: "Outer layers from light windbreakers to quilted puffers." },
  { id: "trousers", name: "Trousers", description: "Everyday trousers, from chinos to fleece joggers." },
  { id: "hoodies", name: "Hoodies", description: "Fleece hoodies and zip-ups in a range of weights." },
  { id: "gadgets", name: "Gadgets", description: "Small everyday tech: audio, wearables and power." },
  { id: "audio", parentId: "gadgets", name: "Audio", description: "Earbuds and neckbands." },
  { id: "wearables", parentId: "gadgets", name: "Wearables", description: "Smartwatches and fitness bands." },
  { id: "islamic-essentials", name: "Islamic Essentials", description: "Everyday essentials for prayer and reflection." },
  { id: "attar", name: "Attar", description: "Concentrated perfume oils in small bottles." },
].map((c, i) => ({
  parentId: null, slug: c.id, image: `/images/products/${c.id === "audio" || c.id === "wearables" ? "gadgets" : c.id}-1.webp`, visible: true, sortOrder: i, ...c,
}));

const BN = {
  punjabi: ["শীতের সকাল ও উৎসবের দিনের জন্য আরামদায়ক পাঞ্জাবি। নরম ফেব্রিক, পরিপাটি কাট।", "প্রতিদিনের পাশাপাশি জুমা ও অনুষ্ঠানে পরার উপযোগী মার্জিত ডিজাইন।"],
  sweatshirts: ["ঠান্ডার দিনে আরাম আর স্টাইল একসাথে। নরম ভেতরের স্তর ও টেকসই সেলাই।", "অফিস কিংবা ক্যাজুয়াল আউটিং—সবখানে মানিয়ে যায় এমন ক্লাসিক সোয়েটশার্ট।"],
  "boxy-t-shirts": ["ঢিলেঢালা বক্সি ফিট, ভারী কটন ফেব্রিক। লেয়ারিংয়ের জন্য দারুণ।", "ড্রপ শোল্ডার কাটে আধুনিক ও আরামদায়ক লুক।"],
  jackets: ["শীতের হিমেল হাওয়া থেকে সুরক্ষা দিতে তৈরি, হালকা অথচ উষ্ণ।", "দৈনন্দিন ব্যবহারের জন্য মজবুত জ্যাকেট, একাধিক পকেটসহ।"],
  trousers: ["সারাদিন পরার মতো আরামদায়ক ফিট ও নরম ফেব্রিক।", "অফিস ও ক্যাজুয়াল—দুই ক্ষেত্রেই মানানসই ট্রাউজার।"],
  hoodies: ["পুরু ফ্লিস ও আরামদায়ক হুড—শীতের সন্ধ্যার জন্য আদর্শ।", "নরম ভেতরের স্তর, মজবুত সেলাই ও ক্লাসিক কাঙ্গারু পকেট।"],
  gadgets: ["প্রতিদিনের ব্যবহারের জন্য সহজ ও নির্ভরযোগ্য গ্যাজেট।", "ছোট আকার, সহজে বহনযোগ্য এবং ব্যবহারবান্ধব।"],
  "islamic-essentials": ["নিত্যদিনের ইবাদতের জন্য সুন্দর ও ব্যবহারবান্ধব উপকরণ।", "পরিপাটি ডিজাইন, উপহার দেওয়ার জন্যও মানানসই।"],
  attar: ["ঘ্রাণ ধীরে ধীরে ছড়ায়, প্রতিদিনের ব্যবহারের জন্য।", "ছোট বোতলে সহজে সাথে রাখা যায়।"],
};
const CARE = {
  apparel: "Machine wash cold with similar colours. Do not bleach. Dry in shade. Iron on low heat.",
  punjabi: "Gentle wash cold or dry clean for embroidered pieces. Do not bleach. Iron on low heat.",
  gadgets: "Keep dry and away from extreme heat. Clean with a soft dry cloth. Charge with a certified adapter.",
  islamic: "Wipe clean with a dry cloth. Keep away from moisture and direct sunlight.",
  attar: "Store upright in a cool, dark place with the cap closed. Test on a small area of skin first.",
};

// [cat, subcat, name, price, compareAt, en description, material, fit, colours, sizes, flags]
const P = (cat, sub, name, price, compare, en, material, fit, colors, sizes, extra = {}) => ({ cat, sub, name, price, compare, en, material, fit, colors, sizes, ...extra });
const AP = ["S", "M", "L", "XL", "XXL"];
const PJ = ["M", "L", "XL", "XXL"];
const TR = ["28", "30", "32", "34", "36"];
const list = [
  P("punjabi", null, "Classic Cotton Punjabi", 1890, 0, "A clean everyday Punjabi with a soft collar placket and side vents.", "Cotton", "Regular", ["Off White", "Sand", "Navy"], PJ, { featured: true }),
  P("punjabi", null, "Embroidered Collar Punjabi", 2490, 2890, "Tone-on-tone embroidery along the collar and placket.", "Cotton blend", "Regular", ["Cream", "Black", "Forest"], PJ, { featured: true }),
  P("punjabi", null, "Winter Wool-Blend Punjabi", 3290, 0, "A warmer wool-blend Punjabi made for cold mornings.", "Wool blend", "Regular", ["Charcoal", "Camel", "Maroon"], PJ, { badge: "New", featured: true }),
  P("punjabi", null, "Jacquard Festive Punjabi", 3890, 4290, "Subtle jacquard texture for festive evenings and weddings.", "Cotton blend", "Slim", ["Maroon", "Navy", "Cream"], PJ, {}),
  P("punjabi", null, "Linen Blend Punjabi", 2290, 0, "Breathable linen blend with a relaxed drape.", "Linen blend", "Relaxed", ["Sand", "Olive", "Off White"], PJ, {}),
  P("punjabi", null, "Velvet Trim Punjabi", 3490, 0, "Dark Punjabi finished with velvet trim at the placket.", "Cotton blend", "Regular", ["Black", "Espresso"], PJ, {}),
  P("punjabi", null, "Mandarin Collar Punjabi", 2090, 0, "Short mandarin collar with hidden buttons for a minimal front.", "Cotton", "Slim", ["Stone", "Navy", "Forest"], PJ, { badge: "New" }),

  P("sweatshirts", null, "Fleece Crewneck Sweatshirt", 1890, 2190, "Brushed fleece interior with a ribbed collar, cuffs and hem.", "Fleece", "Regular", ["Grey", "Navy", "Cream"], AP, { featured: true }),
  P("sweatshirts", null, "Heavyweight Terry Sweatshirt", 2290, 0, "A dense terry sweatshirt that holds its shape wash after wash.", "Cotton", "Relaxed", ["Stone", "Olive", "Black"], AP, {}),
  P("sweatshirts", null, "Half-Zip Pullover", 2490, 0, "Half-zip neck that opens for airflow and closes against the cold.", "Fleece", "Regular", ["Charcoal", "Camel", "Forest"], AP, { badge: "New" }),
  P("sweatshirts", null, "Waffle Knit Sweatshirt", 2190, 2590, "Textured waffle knit that traps warmth without bulk.", "Cotton blend", "Relaxed", ["Cream", "Espresso", "Grey"], AP, { fabric: "Waffle" }),
  P("sweatshirts", null, "Quarter Zip Textured Pullover", 2690, 0, "Textured knit pullover with a short zip and stand collar.", "Cotton blend", "Regular", ["Navy", "Olive"], AP, {}),
  P("sweatshirts", null, "Essential Raglan Sweatshirt", 1690, 0, "Raglan sleeves, flat seams, and a soft cotton-rich face.", "Cotton blend", "Regular", ["Grey", "Black", "Sand"], AP, {}),

  P("boxy-t-shirts", null, "Heavy Cotton Boxy Tee", 990, 0, "Thick cotton jersey in a cropped, boxy silhouette.", "Cotton", "Boxy", ["Off White", "Black", "Sand"], AP, { fabric: "Jersey", featured: true }),
  P("boxy-t-shirts", null, "Drop Shoulder Tee", 1090, 1290, "Dropped shoulders and a slightly longer body for easy layering.", "Cotton", "Oversized", ["Stone", "Navy", "Olive"], AP, { fabric: "Jersey" }),
  P("boxy-t-shirts", null, "Pocket Boxy Tee", 1190, 0, "Boxy tee with a single chest pocket in matching fabric.", "Cotton", "Boxy", ["Cream", "Charcoal", "Forest"], AP, { fabric: "Jersey", badge: "New" }),
  P("boxy-t-shirts", null, "Waffle Boxy Tee", 1290, 0, "Waffle texture for a heavier, more tactile feel.", "Cotton blend", "Boxy", ["Espresso", "Off White"], AP, { fabric: "Waffle" }),
  P("boxy-t-shirts", null, "Mock Neck Boxy Tee", 1190, 0, "A tall ribbed mock neck on a boxy body.", "Cotton", "Boxy", ["Black", "Sand", "Grey"], AP, { fabric: "Jersey" }),

  P("jackets", null, "Quilted Puffer Jacket", 4990, 5990, "Quilted shell with soft filling and a high collar for cold nights.", "Polyester", "Regular", ["Black", "Olive", "Camel"], AP, { fabric: "Quilted", featured: true }),
  P("jackets", null, "Corduroy Chore Jacket", 3990, 0, "Four-pocket chore jacket in a medium-wale corduroy.", "Corduroy", "Relaxed", ["Brown", "Navy", "Forest"], AP, { badge: "New", featured: true }),
  P("jackets", null, "Classic Bomber Jacket", 3790, 0, "Ribbed collar, cuffs and hem with a clean zip front.", "Polyester", "Regular", ["Olive", "Black", "Navy"], AP, { fabric: "Twill" }),
  P("jackets", null, "Water-Resistant Windbreaker", 2990, 3490, "A light shell that blocks wind and sheds drizzle.", "Polyester", "Regular", ["Charcoal", "Stone", "Navy"], AP, {}),
  P("jackets", null, "Fleece-Lined Denim Jacket", 4290, 0, "Classic denim jacket with a warm fleece lining.", "Denim", "Regular", ["Navy", "Black"], AP, { fabric: "Twill" }),
  P("jackets", null, "Sherpa Collar Trucker Jacket", 4590, 0, "Trucker silhouette with a sherpa-lined collar.", "Cotton blend", "Regular", ["Camel", "Espresso"], AP, { featured: true }),

  P("trousers", null, "Straight Fit Chinos", 1790, 0, "Stretch-cotton chinos with a straight leg and mid rise.", "Cotton blend", "Regular", ["Sand", "Navy", "Olive"], TR, { fabric: "Twill" }),
  P("trousers", null, "Corduroy Trousers", 2290, 2690, "Soft corduroy trousers with a relaxed straight leg.", "Corduroy", "Relaxed", ["Brown", "Forest", "Black"], TR, {}),
  P("trousers", null, "Wide Leg Pleated Trousers", 2490, 0, "Front pleats and a wide leg that falls cleanly to the hem.", "Polyester", "Relaxed", ["Charcoal", "Stone"], TR, { badge: "New" }),
  P("trousers", null, "Fleece Joggers", 1590, 0, "Brushed fleece joggers with an elastic waist and drawcord.", "Fleece", "Regular", ["Grey", "Black", "Navy"], AP, {}),
  P("trousers", null, "Utility Cargo Trousers", 2190, 0, "Cargo pockets and an adjustable hem in sturdy twill.", "Cotton", "Relaxed", ["Olive", "Sand", "Black"], TR, { fabric: "Twill" }),

  P("hoodies", null, "Heavyweight Pullover Hoodie", 2490, 2890, "A thick fleece pullover with a double-lined hood.", "Fleece", "Relaxed", ["Black", "Stone", "Espresso"], AP, { featured: true }),
  P("hoodies", null, "Classic Zip-Up Hoodie", 2390, 0, "Full-zip hoodie with a kangaroo pocket and metal zip.", "Cotton blend", "Regular", ["Grey", "Navy", "Olive"], AP, {}),
  P("hoodies", null, "Oversized Fleece Hoodie", 2690, 0, "Oversized cut with dropped shoulders and a deep hood.", "Fleece", "Oversized", ["Cream", "Charcoal", "Camel"], AP, { badge: "New", featured: true }),
  P("hoodies", null, "Essential Hoodie", 1990, 0, "A mid-weight everyday hoodie in solid colours.", "Cotton blend", "Regular", ["Black", "Grey", "Maroon"], AP, {}),
  P("hoodies", null, "Sherpa Lined Hoodie", 3190, 3690, "Sherpa lining throughout the body and hood for extra warmth.", "Fleece", "Regular", ["Forest", "Espresso"], AP, {}),
  P("hoodies", null, "Washed Cotton Hoodie", 2290, 0, "Garment-washed for a soft, lived-in hand feel.", "Cotton", "Relaxed", ["Stone", "Sand", "Olive"], AP, {}),

  P("gadgets", "audio", "Wireless Earbuds", 2490, 2990, "Bluetooth earbuds with a pocketable charging case.", "Polyester", null, ["Black", "Off White"], null, { model: "Standard", spec: [["Connectivity", "Bluetooth"], ["Case", "Charging case included"]] }),
  P("gadgets", "audio", "Bluetooth Neckband", 1490, 0, "Lightweight neckband headset for calls and music.", "Polyester", null, ["Black", "Navy"], null, { model: "Standard", spec: [["Connectivity", "Bluetooth"], ["Charging", "USB-C"]] }),
  P("gadgets", "wearables", "Smartwatch", 3990, 4490, "Smartwatch with a touch display and activity tracking.", "Polyester", null, ["Black", "Stone"], null, { model: "Standard", featured: true, spec: [["Display", "Touch"], ["Charging", "Magnetic charger"]] }),
  P("gadgets", "wearables", "Fitness Band", 1990, 0, "Slim band for steps, heart rate and sleep tracking.", "Polyester", null, ["Black", "Navy", "Olive"], null, { model: "Standard", spec: [["Tracking", "Steps, heart rate, sleep"]] }),
  P("gadgets", null, "Power Bank", 1790, 0, "Portable power bank with USB-C and USB-A output. Choose your capacity.", "Polyester", null, null, null, { models: [["10000mAh", 1790, 14], ["20000mAh", 2790, 9]], spec: [["Ports", "USB-C and USB-A"]] }),
  P("gadgets", null, "Rechargeable Hand Warmer", 1290, 0, "Pocket-sized rechargeable hand warmer for cold days.", "Polyester", null, null, null, { stock: 18, spec: [["Charging", "USB-C"]] }),

  P("islamic-essentials", null, "Wooden Tasbih", 590, 0, "A 99-bead tasbih in smooth polished wood.", "Wood", null, null, null, { stock: 40, featured: true, spec: [["Beads", "99"]] }),
  P("islamic-essentials", null, "Foldable Quran Rehal", 1290, 0, "A foldable wooden stand that opens flat and stores compactly.", "Wood", null, null, null, { stock: 22, spec: [["Folds", "Yes"]] }),
  P("islamic-essentials", null, "Padded Prayer Mat", 1490, 1790, "A padded prayer mat with a clean border design.", "Polyester", null, ["Maroon", "Navy", "Forest"], null, { spec: [["Padding", "Foam-backed"]] }),
  P("islamic-essentials", null, "Digital Tasbih Ring", 890, 0, "A compact digital counter worn on a finger.", "Polyester", null, ["Black", "Grey"], null, { spec: [["Counter", "Digital"]] }),
  P("islamic-essentials", null, "Knitted Prayer Cap", 490, 0, "A breathable knitted cap, comfortable for long wear.", "Cotton", null, ["Off White", "Black", "Sand"], ["S", "M", "L"], {}),

  P("attar", null, "Oud Attar", 1290, 0, "Warm, woody oud in a concentrated oil.", "Glass", null, null, null, { volumes: [["3ml", 1290, 20], ["6ml", 2290, 14], ["12ml", 3990, 8]], featured: true }),
  P("attar", null, "Rose Attar", 990, 0, "A soft rose oil with a clean, floral character.", "Glass", null, null, null, { volumes: [["3ml", 990, 20], ["6ml", 1790, 12], ["12ml", 3290, 6]] }),
  P("attar", null, "White Musk Attar", 890, 0, "Light, clean musk that sits close to the skin.", "Glass", null, null, null, { volumes: [["3ml", 890, 25], ["6ml", 1590, 14], ["12ml", 2790, 0]], badge: "New" }),
  P("attar", null, "Sandalwood Attar", 1190, 1390, "Creamy sandalwood with a calm, woody dry-down.", "Glass", null, null, null, { volumes: [["3ml", 1190, 16], ["6ml", 2090, 10], ["12ml", 3690, 5]] }),
];

const catCount = {};
const products = list.map((p, idx) => {
  const n = (catCount[p.cat] = (catCount[p.cat] || 0) + 1);
  const pool = 7; // images per category pool (punjabi has 8)
  const imgIdx = (i) => ((n - 1 + i * 3) % (p.cat === "punjabi" ? 8 : pool)) + 1;
  const img = (i) => `/images/products/${p.cat}-${imgIdx(i)}.webp`;
  const images = [0, 1, 2].map((i) => ({ id: `img-${idx + 1}-${i + 1}`, url: img(i), thumb: img(i).replace(".webp", "-thumb.webp"), alt: `${p.name} – view ${i + 1}` }));
  const isApparel = !!p.sizes && p.cat !== "islamic-essentials";
  const id = `p-${String(idx + 1).padStart(3, "0")}`;
  const slug = slugify(p.name);
  const skuBase = "RW-" + p.cat.replace(/[^a-z]/g, "").slice(0, 3).toUpperCase() + "-" + String(idx + 1).padStart(3, "0");
  const optionGroups = [];
  const variants = [];
  let stock = p.stock ?? 0;
  let price = p.price;
  const code = (s) => s.replace(/[^A-Za-z0-9]/g, "").slice(0, 3).toUpperCase();

  if (p.volumes) {
    optionGroups.push({ attributeId: "volume", values: p.volumes.map((v) => v[0]) });
    for (const [v, vp, vs] of p.volumes) variants.push({ id: `${id}-${v}`, sku: `${skuBase}-${v.toUpperCase()}`, options: { volume: v }, price: vp, stock: vs, image: null, active: true });
    price = p.volumes[0][1];
  } else if (p.models) {
    optionGroups.push({ attributeId: "model", values: p.models.map((v) => v[0]) });
    for (const [v, vp, vs] of p.models) variants.push({ id: `${id}-${v}`, sku: `${skuBase}-${v.toUpperCase()}`, options: { model: v }, price: vp, stock: vs, image: null, active: true });
    price = p.models[0][1];
  } else if (p.colors || p.sizes) {
    if (p.sizes) optionGroups.push({ attributeId: "size", values: p.sizes });
    if (p.colors) optionGroups.push({ attributeId: "color", values: p.colors });
    const cs = p.colors || [null];
    const ss = p.sizes || [null];
    cs.forEach((c, ci) => ss.forEach((s, si) => {
      // Skip one combination for some products to show that variants are not a forced Cartesian product.
      if (isApparel && cs.length === 3 && ci === 2 && si === ss.length - 1 && idx % 3 === 0) return;
      const options = {};
      if (s) options.size = s;
      if (c) options.color = c;
      const r = rand();
      const st = r < 0.1 ? 0 : Math.floor(r * 16) + 2;
      variants.push({ id: `${id}-${[c && code(c), s].filter(Boolean).join("-")}`, sku: `${skuBase}-${[c && code(c), s].filter(Boolean).join("-")}`, options, price: null, stock: st, image: null, active: true });
    }));
  }
  const compare = p.compare && p.compare > price ? p.compare : null;
  const catId = p.sub || p.cat;
  const bn = BN[p.cat][idx % 2];
  const careKey = p.cat === "punjabi" ? "punjabi" : p.cat === "gadgets" ? "gadgets" : p.cat === "islamic-essentials" ? "islamic" : p.cat === "attar" ? "attar" : "apparel";
  const specs = [];
  if (p.material) specs.push({ label: "Material", value: p.material });
  if (p.fit) specs.push({ label: "Fit", value: p.fit });
  if (p.fabric) specs.push({ label: "Fabric", value: p.fabric });
  for (const [l, v] of p.spec || []) specs.push({ label: l, value: v });
  const attributeValues = {};
  if (p.material) attributeValues.material = p.material;
  if (p.fit) attributeValues.fit = p.fit;
  if (p.fabric) attributeValues.fabric = p.fabric;
  const d = new Date(Date.UTC(2026, 9, 1 + idx)).toISOString();
  return {
    id, slug, title: p.name, sku: skuBase, categoryId: catId,
    description: `${p.en}\n\n${bn}`,
    specs, care: CARE[careKey], tags: [p.cat, ...(p.cat === "punjabi" || p.cat === "jackets" || p.cat === "hoodies" || p.cat === "sweatshirts" ? ["winter"] : [])],
    status: "active", publishAt: null, price, compareAtPrice: compare, stock: variants.length ? 0 : stock || 24,
    images, optionGroups, attributeValues, variants, badge: p.badge || null, featured: !!p.featured, createdAt: d,
    seo: { title: `${p.name} | RIWA`, description: p.en },
  };
});

const hero = (id, o) => ({ id, visible: true, ...o });
const byCat = (c) => products.filter((p) => p.categoryId === c || categories.find((x) => x.id === p.categoryId)?.parentId === c).map((p) => p.id);
const store = {
  settings: {
    storeName: "RIWA", tagline: "Winter clothing and everyday essentials, Bangladesh", logoStyle: "monogram",
    supportEmail: "", supportPhone: "", whatsapp: "", address: "",
    social: [{ id: "facebook", label: "Facebook", url: "", visible: false }, { id: "instagram", label: "Instagram", url: "", visible: false }],
    currencyCode: "BDT", currencySymbol: "৳", phonePattern: "^(?:\\+?88)?01[3-9]\\d{8}$", productsPerPage: 12, lowStockThreshold: 5,
    announcement: { visible: false, text: "", href: "", linkLabel: "" },
    accountEnabled: false,
    marketing: { metaPixelEnabled: false, metaPixelId: "" },
  },
  categories, attributes,
  shipping: {
    zones: [
      { id: "inside_dhaka", label: "Inside Dhaka", charge: 70, freeAbove: null, note: "" },
      { id: "outside_dhaka", label: "Outside Dhaka", charge: 130, freeAbove: null, note: "" },
    ],
    // Future: district/area rules, e.g. { zoneId, district, area, charge }.
    rules: [],
  },
  payment: [
    { id: "cod", label: "Cash on Delivery", description: "Pay in cash when your order is delivered.", enabled: true, available: true },
    { id: "bkash", label: "bKash", description: "Future integration. Not active.", enabled: false, available: false },
    { id: "nagad", label: "Nagad", description: "Future integration. Not active.", enabled: false, available: false },
  ],
  coupons: [
    { id: "c1", code: "WELCOME10", type: "percent", value: 10, minSpend: 1500, maxDiscount: 500, startsAt: null, endsAt: null, usageLimit: null, used: 0, productIds: [], categoryIds: [], freeShipping: false, active: true },
    { id: "c2", code: "SAVE200", type: "fixed", value: 200, minSpend: 2500, maxDiscount: null, startsAt: null, endsAt: null, usageLimit: null, used: 0, productIds: [], categoryIds: [], freeShipping: false, active: true },
    { id: "c3", code: "FREESHIP", type: "fixed", value: 0, minSpend: 3000, maxDiscount: null, startsAt: null, endsAt: null, usageLimit: null, used: 0, productIds: [], categoryIds: [], freeShipping: true, active: true },
  ],
  homepage: [
    hero("hero", { type: "hero", eyebrow: "Winter collection", title: "Winter, considered.", subtitle: "Jackets, hoodies, sweatshirts and Punjabi for the cooler months.", image: "/images/editorial/hero-winter.webp", ctaLabel: "Shop jackets", ctaHref: "/category/jackets", secondaryLabel: "View all offers", secondaryHref: "/offers" }),
    hero("tiles", { type: "tiles", title: "The winter wardrobe", subtitle: "Start with the layers you will reach for first.", items: ["jackets", "hoodies", "sweatshirts", "punjabi"].map((c) => ({ title: categories.find((x) => x.id === c).name, subtitle: "", image: `/images/products/${c}-2.webp`, href: `/category/${c}` })) }),
    hero("categories", { type: "categories", title: "Shop by category", subtitle: "", categoryIds: ["punjabi", "sweatshirts", "boxy-t-shirts", "jackets", "trousers", "hoodies", "gadgets", "islamic-essentials", "attar"] }),
    hero("punjabi-edit", { type: "collection", title: "The Punjabi edit", subtitle: "From everyday cotton to winter wool-blend.", productIds: byCat("punjabi").slice(0, 4), ctaLabel: "View all Punjabi", ctaHref: "/category/punjabi" }),
    hero("promo", { type: "promos", title: "", subtitle: "", items: [
      { title: "Outerwear", subtitle: "Quilted, corduroy and windproof layers.", image: "/images/editorial/banner-coat.webp", href: "/category/jackets", ctaLabel: "Shop jackets" },
      { title: "Offers", subtitle: "Products currently reduced.", image: "/images/editorial/banner-fur.webp", href: "/offers", ctaLabel: "See offers" },
    ] }),
    hero("featured", { type: "rail", title: "Featured", subtitle: "Selected by RIWA.", source: "featured", limit: 8, ctaLabel: "Browse everything", ctaHref: "/search" }),
    hero("winter-essentials", { type: "collection", title: "Winter essentials", subtitle: "Hoodies, sweatshirts and jackets, picked to layer.", productIds: ["hoodies", "sweatshirts", "jackets"].flatMap((c) => byCat(c).slice(0, 2)), ctaLabel: "Shop hoodies", ctaHref: "/category/hoodies" }),
    hero("new", { type: "rail", title: "New arrivals", subtitle: "", source: "newest", limit: 8, ctaLabel: "View new in", ctaHref: "/search?sort=newest" }),
    hero("services", { type: "services", title: "", subtitle: "", items: [
      { title: "Cash on Delivery", text: "Pay when your order arrives." },
      { title: "Delivery across Bangladesh", text: "Inside and outside Dhaka." },
      { title: "Returns policy", text: "Read our returns terms before you order." },
      { title: "Support", text: "Questions? Reach us from the contact page." },
    ] }),
    { id: "newsletter", type: "newsletter", visible: false, title: "Stay in touch", subtitle: "Be first to hear about new arrivals.", ctaLabel: "Subscribe" },
  ],
  navigation: {
    header: [
      { id: "n1", label: "New in", href: "/search?sort=newest", visible: true },
      { id: "n2", label: "Punjabi", href: "/category/punjabi", visible: true },
      { id: "n3", label: "Winter wear", href: "/category/jackets", visible: true, children: [
        { id: "n3a", label: "Jackets", href: "/category/jackets", visible: true }, { id: "n3b", label: "Hoodies", href: "/category/hoodies", visible: true },
        { id: "n3c", label: "Sweatshirts", href: "/category/sweatshirts", visible: true }, { id: "n3d", label: "Trousers", href: "/category/trousers", visible: true },
        { id: "n3e", label: "Boxy T-shirts", href: "/category/boxy-t-shirts", visible: true },
      ] },
      { id: "n4", label: "Gadgets", href: "/category/gadgets", visible: true },
      { id: "n5", label: "Islamic Essentials", href: "/category/islamic-essentials", visible: true },
      { id: "n6", label: "Attar", href: "/category/attar", visible: true },
      { id: "n7", label: "Offers", href: "/offers", visible: true },
    ],
    footer: [
      { id: "f1", title: "Shop", links: [
        { id: "f1a", label: "All products", href: "/search", visible: true }, { id: "f1b", label: "Offers", href: "/offers", visible: true },
        { id: "f1c", label: "Punjabi", href: "/category/punjabi", visible: true }, { id: "f1d", label: "Jackets", href: "/category/jackets", visible: true },
      ] },
      { id: "f2", title: "Help", links: [
        { id: "f2a", label: "Shipping", href: "/policies/shipping", visible: true }, { id: "f2b", label: "Returns", href: "/policies/returns", visible: true },
        { id: "f2c", label: "Contact", href: "/contact", visible: true },
      ] },
      { id: "f3", title: "Company", links: [
        { id: "f3a", label: "About RIWA", href: "/about", visible: true }, { id: "f3b", label: "Privacy", href: "/policies/privacy", visible: true },
        { id: "f3c", label: "Terms", href: "/policies/terms", visible: true },
      ] },
    ],
  },
  pages: [
    { id: "pg-about", slug: "about", title: "About RIWA", status: "published", seo: { title: "About RIWA", description: "About the RIWA store." }, body: "RIWA is a clothing and lifestyle store in Bangladesh.\n\n## What we sell\nExplore Punjabi, sweatshirts, boxy T-shirts, jackets, trousers and hoodies, alongside gadgets, Islamic essentials and attar." },
    { id: "pg-contact", slug: "contact", title: "Contact", status: "published", seo: { title: "Contact RIWA", description: "Contact the RIWA team." }, body: "Questions about an order or a product? Keep your order number available when contacting RIWA so the team can help you more quickly." },
    { id: "pg-shipping", slug: "shipping", title: "Shipping policy", status: "published", seo: { title: "Shipping policy", description: "Delivery charges and areas." }, body: "## Delivery areas\nRIWA currently offers delivery inside Dhaka and outside Dhaka. The delivery charge for your selected zone is shown during checkout before you place an order.\n\n## Payment\nCash on Delivery is available for orders placed through this store." },
    { id: "pg-returns", slug: "returns", title: "Returns policy", status: "published", seo: { title: "Returns policy", description: "How returns work." }, body: "Please review the product when it is delivered. For a damaged, incorrect or missing item, contact RIWA with your order number and clear details of the issue. The store owner must publish the applicable return window, eligibility and process before accepting return requests." },
    { id: "pg-privacy", slug: "privacy", title: "Privacy policy", status: "published", seo: { title: "Privacy policy", description: "How we handle your data." }, body: "Checkout collects the name, mobile number, delivery address and optional email needed to process an order. The cart and wishlist are stored in the visitor's browser. Order details are stored in the RIWA store database. If Meta Pixel is enabled, website interaction and purchase events may also be shared with Meta. The store owner must review and publish the full privacy policy, including retention, contact and applicable legal details." },
    { id: "pg-terms", slug: "terms", title: "Terms & conditions", status: "published", seo: { title: "Terms & conditions", description: "Terms of use." }, body: "Placing an order submits a request to purchase the selected products. RIWA may contact the customer to confirm order or delivery details before dispatch. The store owner must review and publish complete terms covering cancellations, delivery, payment, returns and applicable legal conditions." },
  ],
  media: products.flatMap((p) => p.images.slice(0, 1).map((i) => ({ id: "m-" + p.id, url: i.url, alt: i.alt, folder: p.categoryId, tags: p.tags }))),
  reviews: [],
};

fs.mkdirSync("seed", { recursive: true });
fs.writeFileSync("seed/riwa-store.seed.json", JSON.stringify(store, null, 2));
fs.writeFileSync("seed/riwa-products.seed.json", JSON.stringify(products, null, 2));
console.log("products", products.length, "variants", products.reduce((a, p) => a + p.variants.length, 0));
