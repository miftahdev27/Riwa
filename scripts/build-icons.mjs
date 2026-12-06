// Builds the static icon sprite + search catalogue from the Lucide source data in this folder.
//
//   node scripts/build-icons.mjs
//
// Inputs : scripts/icons/icon-nodes.json, scripts/icons/tags.json (Lucide 1.88.0, ISC)
// Outputs: public/icons/all.svg, public/icons/shop.svg, public/icons/catalog.json,
//          src/lib/icons/icon-names.json, src/lib/icons/shop-icon-names.json
//
// The storefront only loads shop.svg (a few hundred everyday icons) unless a category uses a
// less common icon; the admin picker loads catalog.json lazily and previews from all.svg.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { CUSTOM_ICONS } from "./icons/custom.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");

const nodes = JSON.parse(readFileSync(join(here, "icons", "icon-nodes.json"), "utf8"));
const tagData = JSON.parse(readFileSync(join(here, "icons", "tags.json"), "utf8"));
const customNames = new Set(CUSTOM_ICONS.map((icon) => icon.name));

// A deliberately broad but commerce-shaped set. Anything else still works from all.svg.
const SHOP_ICONS = [
  // essentials / fallbacks
  "tag", "shopping-cart", "shopping-basket", "store", "package", "gift", "star", "heart", "truck",
  "credit-card", "banknote", "wallet", "coins", "percent", "badge-percent", "ticket", "receipt",
  "phone", "mail", "map-pin", "clock", "calendar", "search", "funnel", "sliders-horizontal",
  // clothing
  "shirt", "shopping-bag", "backpack", "handbag", "umbrella", "glasses", "glasses", "watch",
  "crown", "gem", "footprints", "baby", "person-walking",
  // technology
  "smartphone", "tablet", "laptop", "monitor", "tv", "headphones", "speaker", "camera", "video",
  "keyboard", "mouse", "printer", "gamepad-2", "battery-charging", "plug", "plug-zap", "wifi",
  "bluetooth", "cpu", "usb", "cable", "radio", "disc", "hard-drive", "memory-stick", "router",
  "satellite-dish", "disc-3",
  // home
  "house", "sofa", "bed", "lamp", "lamp-desk", "armchair", "bath", "refrigerator", "microwave",
  "cooking-pot", "utensils", "utensils-crossed", "washing-machine", "fan", "air-vent", "door-open",
  "app-window", "flame", "table", "blinds", "lamp-ceiling",
  // beauty / personal care
  "spray-can", "brush", "scissors", "mirror-round", "droplet", "sparkles", "hand-heart", "flower",
  "flower-2",
  // food
  "coffee", "cup-soda", "milk", "pizza", "cake", "cake-slice", "apple", "banana", "carrot", "wine",
  "beer", "croissant", "cookie", "candy", "ice-cream-cone", "salad", "beef", "fish", "egg", "wheat",
  // nature
  "leaf", "trees", "tree-pine", "sun", "moon", "cloud", "cloud-rain", "snowflake", "mountain",
  "mountain-snow", "waves-horizontal", "wind", "flame", "sprout", "shell",
  // health / fitness
  "heart-pulse", "heart-handshake", "pill", "stethoscope", "syringe", "activity", "dumbbell",
  "motorbike", "brain", "bone", "hospital", "thermometer", "bandage", "person-walking",
  // transport
  "car", "bus", "train-front", "plane", "ship", "rocket", "map", "navigation", "compass", "fuel",
  "parking-meter", "container", "forklift",
  // business / services
  "briefcase", "building", "building", "chart-line", "chart-bar", "chart-pie", "trending-up",
  "calculator", "scale", "boxes", "factory", "landmark", "hand-coins",
  // media
  "play", "pause", "audio-lines", "film", "image", "mic", "volume-2", "mic", "tv-minimal-play",
  "clapperboard",
  // symbols / misc
  "check", "x", "plus", "minus", "triangle-exclamation-point", "info", "circle-question-mark", "lock", "key", "shield",
  "settings", "bell", "bookmark", "flag", "award", "medal", "badge-check",
  // people
  "user", "users", "face-slightly-smiling", "hand",
  // navigation
  "arrow-right", "arrow-left", "arrow-up", "arrow-down", "chevron-right", "refresh-cw",
  "rotate-ccw", "undo-2", "redo-2", "upload", "download", "share-2", "external-link", "menu",
  // RIWA originals
  ...CUSTOM_ICONS.map((icon) => icon.name),
];

const GROUPS = [
  ["RIWA", /riwa-/],
  ["clothing", /shirt|t-shirt|tshirt|cloth|hanger|pants|trouser|jean|short|skirt|dress|hoodie|jacket|coat|sweater|vest|sock|shoe|sneaker|boot|sandal|slipper|hat|cap|glove|scarf|hijab|panjabi|kurta|umbrella|backpack|handbag|luggage|watch|glasses|sunglasses|crown|gem/],
  ["tech", /phone|smartphone|laptop|tablet|monitor|tv|headphone|speaker|camera|keyboard|mouse|printer|gamepad|battery|plug|wifi|bluetooth|cpu|chip|usb|cable|radio|disc|drive|memory|router|satellite|circuit|device|charger|webcam|podcast/],
  ["home", /house|home|sofa|bed|armchair|lamp|bath|shower|refrigerator|microwave|cooking|utensil|kitchen|washing|fan|vent|door|window|fireplace|table|chair|blinds|vacuum|broom|bucket/],
  ["beauty", /spray|brush|scissors|mirror|droplet|sparkle|hand-heart|cream|lotion|soap|perfume|cosmetic|comb|razor/],
  ["food", /coffee|cup|cafe|tea|milk|pizza|cake|apple|banana|carrot|wine|beer|croissant|cookie|candy|ice-cream|salad|beef|fish|egg|wheat|food|utensil|restaurant|bread|cheese|grape|cherry|citrus/],
  ["nature", /leaf|tree|plant|flower|sun|moon|cloud|rain|snow|mountain|wave|wind|flame|sprout|shell|earth|globe|bug|bird|paw|cat|dog|rabbit|squirrel|turtle|worm|feather/],
  ["health", /heart-pulse|heart-handshake|pill|stethoscope|syringe|activity|dumbbell|bike|brain|bone|hospital|thermometer|bandage|accessib|medical|health|first-aid/],
  ["transport", /car|bus|train|plane|ship|rocket|truck|map|navigation|compass|fuel|parking|container|forklift|traffic|road|route|bike|scooter/],
  ["business", /briefcase|building|bank|chart|trending|calculator|scale|box|package|factory|landmark|hand-coins|coin|wallet|receipt|invoice|percent|store|warehouse|factory/],
  ["media", /play|pause|music|film|image|mic|volume|radio|podcast|clapper|camera|video|disc|headphone|speaker/],
  ["people", /user|person|people|baby|smile|hand|accessib|family|child|man|woman/],
  ["arrows", /arrow|chevron|refresh|rotate|undo|redo|upload|download|share|external|menu|move|maximize|minimize|expand|shrink|corner/],
  ["symbols", /tag|star|heart|check|x$|plus|minus|alert|info|help|lock|key|shield|settings|bell|bookmark|flag|gift|crown|award|medal|badge|ticket|percent|search|filter|sliders|circle|square|triangle/],
];

function groupFor(name, tags) {
  const hay = `${name} ${tags.join(" ")}`.toLowerCase();
  for (const [id, re] of GROUPS) if (re.test(hay)) return id;
  return "objects";
}

const esc = (value) => String(value).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function markupFor(name) {
  if (customNames.has(name)) return CUSTOM_ICONS.find((icon) => icon.name === name).markup.trim();
  const list = nodes[name];
  if (!list) return "";
  return list.map(([tag, attrs]) => {
    const pairs = Object.entries(attrs ?? {}).map(([key, value]) => `${key}="${esc(value)}"`).join(" ");
    return `<${tag}${pairs ? ` ${pairs}` : ""}/>`;
  }).join("");
}

function symbolFor(name) {
  const inner = markupFor(name);
  if (!inner) return "";
  return `<symbol id="i-${name}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${inner}</symbol>`;
}

function spriteFor(names) {
  return `<!-- @license Lucide 1.88.0 (ISC) + original RIWA icons. Generated by scripts/build-icons.mjs. -->\n` +
    `<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" style="position:absolute;overflow:hidden" aria-hidden="true" focusable="false"><defs>` +
    [...new Set(names)].filter((name) => name in nodes || customNames.has(name)).map(symbolFor).join("") +
    `</defs></svg>\n`;
}

{
  const missing = SHOP_ICONS.filter((name) => !(name in nodes) && !customNames.has(name));
  if (missing.length) console.warn(`Shop icon names not found (${missing.length}): ${missing.join(", ")}`);
  const shopNames = SHOP_ICONS.filter((name) => name in nodes || customNames.has(name));
  const allNames = [...Object.keys(nodes), ...CUSTOM_ICONS.map((icon) => icon.name)].sort();
  const groups = ["RIWA", ...GROUPS.map(([id]) => id).filter((id) => id !== "RIWA"), "objects"];
  const uniqueGroups = [...new Set(groups)];
  const icons = allNames.map((name) => {
    const tags = customNames.has(name)
      ? CUSTOM_ICONS.find((icon) => icon.name === name).tags
      : (tagData[name] ?? []).filter((tag) => typeof tag === "string");
    const group = customNames.has(name)
      ? CUSTOM_ICONS.find((icon) => icon.name === name).group
      : groupFor(name, tags);
    return { n: name, t: tags.slice(0, 10).join(" "), g: group };
  });

  mkdirSync(join(root, "public", "icons"), { recursive: true });
  mkdirSync(join(root, "src", "lib", "icons"), { recursive: true });
  writeFileSync(join(root, "public", "icons", "all.svg"), spriteFor(allNames));
  writeFileSync(join(root, "public", "icons", "shop.svg"), spriteFor(shopNames));
  writeFileSync(join(root, "public", "icons", "catalog.json"), JSON.stringify({ v: 1, count: icons.length, groups: uniqueGroups, icons }));
  writeFileSync(join(root, "src", "lib", "icons", "icon-names.json"), JSON.stringify(allNames));
  writeFileSync(join(root, "src", "lib", "icons", "shop-icon-names.json"), JSON.stringify(shopNames));
  console.log(`icons: ${icons.length} total, ${shopNames.length} in shop sprite, ${uniqueGroups.length} groups`);
}
