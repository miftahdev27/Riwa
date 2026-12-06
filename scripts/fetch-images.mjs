// Downloads the curated Pexels photos used by the seed catalogue and writes
// optimised WebP derivatives (1200px main + 400px thumb) into public/images.
// Photos are free to use under the Pexels licence (https://www.pexels.com/license/).
// Usage: node scripts/fetch-images.mjs
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

export const POOLS = {
  punjabi: [8770997, 8621645, 9474563, 9816886, 30444853, 24012944, 9816881, 21528371],
  sweatshirts: [20336268, 7240246, 6626908, 842944, 30775362, 5560200, 35840987],
  "boxy-t-shirts": [28758240, 18403113, 18860079, 9558239, 18856590, 18584221, 31716926],
  jackets: [11124833, 10186999, 14707868, 19338818, 7026422, 15166758, 14158219],
  trousers: [2897533, 9464625, 2897539, 7256412, 33633245, 38288476, 33602668],
  hoodies: [31670079, 607961, 12638897, 33962425, 5319513, 18593737, 16754028],
  gadgets: [10703759, 6804547, 32583519, 10703306, 30990907, 30909359, 11992734],
  "islamic-essentials": [40260307, 8407961, 33070990, 29184016, 8717617, 8522577, 36516084],
  attar: [34144749, 30981935, 18656841, 5790458, 6707558, 6707562, 17155333],
};
export const EDITORIAL = { "hero-winter": 16561603, "banner-coat": 9968539, "banner-fur": 792191 };

const outDir = "public/images";
fs.mkdirSync(path.join(outDir, "products"), { recursive: true });
fs.mkdirSync(path.join(outDir, "editorial"), { recursive: true });

async function grab(id) {
  for (const ext of ["jpeg", "png"]) {
    const url = `https://images.pexels.com/photos/${id}/pexels-photo-${id}.${ext}?auto=compress&cs=tinysrgb&w=1600`;
    const res = await fetch(url);
    if (res.ok) return Buffer.from(await res.arrayBuffer());
  }
  throw new Error("download failed " + id);
}

const jobs = [];
for (const [cat, ids] of Object.entries(POOLS)) ids.forEach((id, i) => jobs.push({ id, base: `products/${cat}-${i + 1}`, w: 1200 }));
for (const [name, id] of Object.entries(EDITORIAL)) jobs.push({ id, base: `editorial/${name}`, w: 2000 });

const credits = {};
let ok = 0;
const queue = [...jobs];
async function worker() {
  while (queue.length) {
    const j = queue.shift();
    try {
      const buf = await grab(j.id);
      await sharp(buf).rotate().resize({ width: j.w, withoutEnlargement: true }).webp({ quality: 78 }).toFile(path.join(outDir, j.base + ".webp"));
      if (!j.base.startsWith("editorial")) await sharp(buf).rotate().resize({ width: 400, withoutEnlargement: true }).webp({ quality: 70 }).toFile(path.join(outDir, j.base + "-thumb.webp"));
      credits["/images/" + j.base + ".webp"] = { source: "Pexels", photoUrl: `https://www.pexels.com/photo/${j.id}/`, licence: "Pexels Licence" };
      ok++;
    } catch (e) {
      console.error("FAILED", j.id, e.message);
    }
  }
}
await Promise.all(Array.from({ length: 6 }, worker));
fs.writeFileSync(path.join(outDir, "CREDITS.json"), JSON.stringify(credits, null, 2));
console.log(`Downloaded ${ok}/${jobs.length} images.`);
if (ok !== jobs.length) {
  console.error("Some catalogue images are missing. Fix the failed image URLs or retry before building for production.");
  process.exitCode = 1;
}
