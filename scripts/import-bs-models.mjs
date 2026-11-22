/* eslint-disable no-console */
/**
 * One-shot import of five BS models (2026-11-22) that the BS brand store
 * lists and we didn't carry yet: BS 050, BS 001, Travel case,
 * Milano silicone (new), Milano 310.
 *
 * Run:
 *   node --env-file=.env.local scripts/import-bs-models.mjs <bs_products.json> [--dry-run]
 * where <bs_products.json> is the `products` array from the brand store's
 * public /products.json (saved once; the script makes no catalog requests).
 *
 * Mirrors the existing BS rows (bs-milano-309): one row per colour × option,
 * price_override on every variant (same per-variant prices as the brand
 * store), sets carry size_inches = null + size_label_ar, singles carry
 * size_inches. Images are re-hosted to the `products` bucket and ordered so
 * images[i] shows the i-th colour (the PDP swatch preview + JSON-LD rely on
 * that). Run scripts/optimize-storage-sources.ts afterwards for WebP.
 *
 * Idempotent: an existing slug is skipped.
 */
import { createClient } from "@supabase/supabase-js";
import { readFileSync } from "node:fs";
import sharp from "sharp";
import { buildSearchBlob } from "../lib/analytics/text.ts";

const [srcPath, ...flags] = process.argv.slice(2);
const DRY = flags.includes("--dry-run");
if (!srcPath) throw new Error("usage: import-bs-models.mjs <bs_products.json> [--dry-run]");
const SOURCE = JSON.parse(readFileSync(srcPath, "utf8"));

const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!URL_ || !KEY) throw new Error("Missing Supabase env vars (.env.local)");
const sb = createClient(URL_, KEY, { auth: { persistSession: false } });
const BUCKET = "products";

// Same hex + Arabic names the catalogue already uses for these colours.
const COLORS = {
  black: ["#0d0d0d", "أسود", "Black"],
  white: ["#ffffff", "أبيض", "White"],
  silver: ["#c0c0c0", "فضي", "Silver"],
  "olive green": ["#556b2f", "أخضر زيتي", "Olive Green"],
  "rose gold": ["#b76e79", "روز جولد", "Rose Gold"],
  purple: ["#7e3a93", "بنفسجي", "Purple"],
  gray: ["#999999", "رمادي", "Gray"],
  "baby blue": ["#aed8e6", "بيبي بلو", "Baby Blue"],
  navy: ["#1b2b4b", "كحلي", "Navy"],
  petroluem: ["#2c5e6a", "بترولي", "Petroleum"],
  pink: ["#e8a4a4", "وردي", "Pink"],
  red: ["#c0392b", "أحمر", "Red"],
  gold: ["#c9ac74", "ذهبي", "Gold"],
};

/** Brand-store option text → our size axis (same labels as bs-milano-309). */
function sizeOf(opt) {
  const o = String(opt ?? "").replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d));
  if (/5\s*ق|٥|5ق|=\(5ق\)/.test(o) || /\b5\b/.test(o)) return { set: true, inches: null, label: "طقم ٥ قطع" };
  if (/4\s*قطع/.test(o)) return { set: true, inches: null, label: "طقم ٤ قطع" };
  if (/3\s*(ق|قطع)/.test(o)) return { set: true, inches: null, label: "طقم ٣ قطع" };
  if (/2\s*قطع/.test(o)) return { set: true, inches: null, label: "طقم قطعتين" };
  const n = o.match(/\b(22|26|30)\b/);
  if (n) {
    const inches = Number(n[1]);
    const label = { 22: "الشنطة الصغيرة ٢٢", 26: "الشنطة الوسط ٢٦", 30: "الشنطة الكبيرة ٣٠" }[inches];
    return { set: false, inches, label };
  }
  if (/الكبيرة/.test(o)) return { set: false, inches: null, label: "الشنطة الكبيرة" };
  if (/الصغيرة/.test(o)) return { set: false, inches: null, label: "الشنطة الصغيرة" };
  throw new Error(`unmapped option: ${opt}`);
}

const PAY_AR = "الدفع عند الاستلام أو InstaPay مع توصيل لكل محافظات مصر.";
const PAY_EN = "Cash on delivery or InstaPay, delivered across Egypt.";

const PLAN = [
  {
    source: "bs-050",
    slug: "bs-050-4-piece-luggage-set",
    collection: "travel-sets",
    sku: "BS-050",
    name_ar: "طقم شنط سفر BS 050 — ٤ قطع",
    name_en: "BS 050 4-Piece Luggage Set",
    description_ar: `طقم شنط سفر BS 050 من ٤ قطع: ٣ شنط بمقاسات ٢٠ و٢٤ و٢٨ بوصة + شنطة Travel case. خامة فايبر عالية الجودة، عجلات مزدوجة ٣٦٠ درجة، قفل رقمي وسوستة توسيع. متوفر بالأسود والأبيض والفضي والأخضر الزيتي. ${PAY_AR}`,
    description_en: `BS 050 4-piece luggage set: 20", 24" and 28" suitcases plus a travel case. High-quality fiber shell, dual 360° spinner wheels, combination lock and expandable zipper. In black, white, silver and olive green. ${PAY_EN}`,
    material_ar: "فايبر عالي الجودة",
    material_en: "High-quality fiber",
    material_type: "Polycarbonate",
    dimensions: '20" / 24" / 28" + Travel case',
    wheel_type: "360° Spinner",
    lock_type: "Combination Lock",
    is_expandable: true,
    keywords: ["طقم شنط سفر ٤ قطع", "شنط سفر فايبر", "طقم شنط سفر 4 قطع", "شنطة سفر 20", "شنطة سفر 24", "شنطة سفر 28", "travel case", "bs bags", "luggage set 4 piece"],
  },
  {
    source: "bs001-new",
    slug: "bs-001-3-piece-luggage-set",
    collection: "travel-sets",
    sku: "BS-001",
    name_ar: "طقم شنط سفر BS 001 — ٣ قطع سيليكون",
    name_en: "BS 001 3-Piece Silicone Luggage Set",
    description_ar: `طقم شنط سفر BS 001 الجديد من ٣ قطع بمقاسات ٢٢ و٢٦ و٣٠ بوصة. خامة سيليكون، عجلات مزدوجة ٣٦٠ درجة، قفل رقمي وسوستة توسيع. متوفر بالأسود والروز جولد والبنفسجي والرمادي والبيبي بلو. ${PAY_AR}`,
    description_en: `The new BS 001 3-piece luggage set in 22", 26" and 30". Silicone shell, dual 360° spinner wheels, combination lock and expandable zipper. In black, rose gold, purple, gray and baby blue. ${PAY_EN}`,
    material_ar: "سيليكون",
    material_en: "Silicone",
    material_type: "Polycarbonate",
    dimensions: '22" / 26" / 30"',
    wheel_type: "360° Spinner",
    lock_type: "Combination Lock",
    is_expandable: true,
    keywords: ["طقم شنط سفر ٣ قطع", "طقم شنط سفر 3 قطع", "شنط سفر سيليكون", "شنطة سفر 22", "شنطة سفر 26", "شنطة سفر 30", "bs bags", "silicone luggage set"],
  },
  {
    source: "travel-case",
    slug: "travel-case-makeup-organizer",
    collection: "travel-accessories",
    sku: "BS-TC",
    name_ar: "شنطة Travel case للمكياج والسكين كير",
    name_en: "Travel Case — Makeup & Skincare Organizer",
    description_ar: `شنطة Travel case سيليكون مقاومة للكسر لتنظيم المكياج ومنتجات السكين كير، أو كمنظم لإكسسوارات التصوير الصغيرة زي المايكروفونات، أو لمستلزماتك اليومية في السفر. حجمها عملي وتصميمها أنيق، مناسبة للستات والرجالة. متاحة كطقم قطعتين أو الشنطة الكبيرة أو الصغيرة لوحدها، بـ ٩ ألوان. ${PAY_AR}`,
    description_en: `Shatter-resistant silicone travel case for makeup and skincare, small camera accessories such as microphones, or everyday travel essentials. Practical size and a clean design for women and men. Choose the 2-piece set or the large or small case alone, in 9 colors. ${PAY_EN}`,
    material_ar: "سيليكون مقاوم للكسر",
    material_en: "Shatter-resistant silicone",
    material_type: "Polycarbonate",
    dimensions: null,
    wheel_type: null,
    lock_type: null,
    is_expandable: false,
    keywords: ["شنطة مكياج", "شنطة ميكب", "شنطة سفر صغيرة", "شنطة سكين كير", "منظم سفر", "makeup bag", "vanity case", "travel organizer", "beauty case"],
  },
  {
    source: "milano-silicone-new",
    slug: "bs-milano-silicone-new",
    collection: "milano-series",
    sku: "BS-MSN",
    name_ar: "شنط سفر ميلانو سيليكون — الموديل الجديد",
    name_en: "Milano Silicone Luggage — New Model",
    description_ar: `شنط سفر ميلانو سيليكون، الموديل الجديد، بمقاسات ٢٢ و٢٦ و٣٠ بوصة: اختار شنطة لوحدها أو طقم ٣ قطع أو طقم ٥ قطع. خامة سيليكون، عجلات مزدوجة ٣٦٠ درجة، قفل رقمي وسوستة توسيع، بـ ٩ ألوان. ${PAY_AR}`,
    description_en: `Milano silicone luggage, new model, in 22", 26" and 30": buy a single case, a 3-piece set or a 5-piece set. Silicone shell, dual 360° spinner wheels, combination lock and expandable zipper, in 9 colors. ${PAY_EN}`,
    material_ar: "سيليكون",
    material_en: "Silicone",
    material_type: "Polycarbonate",
    dimensions: '22" / 26" / 30"',
    wheel_type: "360° Spinner",
    lock_type: "Combination Lock",
    is_expandable: true,
    keywords: ["شنط سفر ميلانو", "ميلانو سيليكون", "طقم شنط سفر ٥ قطع", "طقم شنط سفر 5 قطع", "طقم شنط سفر ٣ قطع", "شنط سفر سيليكون", "milano luggage"],
  },
  {
    source: "buy-it-now",
    slug: "bs-milano-310",
    collection: "milano-series",
    sku: "BS-M310",
    name_ar: "شنط سفر ميلانو ٣١٠ سيليكون",
    name_en: "Milano 310 Silicone Luggage",
    description_ar: `شنط سفر ميلانو ٣١٠ من خامة سيليكون مستوردة، بمقاسات ٢٢ و٢٦ و٣٠ بوصة. متاحة كشنطة لوحدها، أو طقم ٣ قطع، أو طقم ٥ قطع (الطقم + شنطتين صغيرين). عجلات مزدوجة ٣٦٠ درجة، قفل رقمي وسوستة توسيع، بـ ٨ ألوان. ${PAY_AR}`,
    description_en: `Milano 310 luggage in imported silicone, sizes 22", 26" and 30". Available as a single case, a 3-piece set, or a 5-piece set (the set plus two small bags). Dual 360° spinner wheels, combination lock and expandable zipper, in 8 colors. ${PAY_EN}`,
    material_ar: "سيليكون مستورد",
    material_en: "Imported silicone",
    material_type: "Polycarbonate",
    dimensions: '22" / 26" / 30"',
    wheel_type: "360° Spinner",
    lock_type: "Combination Lock",
    is_expandable: true,
    keywords: ["شنط سفر ميلانو", "ميلانو 310", "طقم شنط سفر ٥ قطع", "طقم شنط سفر 3 قطع", "شنط سفر سيليكون", "milano 310"],
  },
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ORDER = (x) => (x.set ? (x.label.includes("٥") ? 0 : x.label.includes("٤") ? 1 : x.label.includes("٣") ? 2 : 3) : 10 + (x.inches ?? (x.label.includes("الكبيرة") ? 5 : 6)));

async function upload(dest, src) {
  for (let a = 0; a < 4; a++) {
    try {
      const res = await fetch(src);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      let bytes = new Uint8Array(await res.arrayBuffer());
      let ct = res.headers.get("content-type")?.split(";")[0] ?? "image/jpeg";
      // The bucket caps object size; shrink oversized originals the same
      // way optimize-storage-sources.ts does (long edge 1600, WebP q82).
      if (bytes.byteLength > 2_000_000) {
        bytes = new Uint8Array(await sharp(bytes).rotate().resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true }).webp({ quality: 82 }).toBuffer());
        ct = "image/webp";
        dest = dest.replace(/\.[a-z0-9]+$/i, "") + ".webp";
      }
      const { error } = await sb.storage.from(BUCKET).upload(dest, bytes, { contentType: ct, upsert: true, cacheControl: "31536000" });
      if (error) throw error;
      return `${URL_}/storage/v1/object/public/${BUCKET}/${dest}`;
    } catch (e) {
      if (a === 3) throw e;
      await sleep(600 * 2 ** a);
    }
  }
}

const { data: cols, error: colErr } = await sb.from("collections").select("id, slug");
if (colErr) throw colErr;
const colId = Object.fromEntries(cols.map((c) => [c.slug, c.id]));
const { data: top } = await sb.from("products").select("sort_order").order("sort_order", { ascending: false }).limit(1).single();
let sort = (top?.sort_order ?? 0) + 1;

for (const plan of PLAN) {
  const src = SOURCE.find((p) => p.handle === plan.source);
  if (!src) throw new Error(`source ${plan.source} missing`);
  if (!colId[plan.collection]) throw new Error(`collection ${plan.collection} missing`);
  const { data: exists } = await sb.from("products").select("id").eq("slug", plan.slug).maybeSingle();
  if (exists) { console.log(`${plan.slug}: exists, skipped`); continue; }

  // Variants grouped by colour (brand-store colour order), options sorted
  // 5-set, 4-set, 3-set, 2-set, then singles small→large.
  const colorOrder = [];
  for (const v of src.variants) if (!colorOrder.includes(v.option1)) colorOrder.push(v.option1);
  const rows = [];
  for (const c of colorOrder) {
    const meta = COLORS[c.toLowerCase()];
    if (!meta) throw new Error(`unmapped colour ${c}`);
    const opts = src.variants.filter((v) => v.option1 === c).map((v) => ({ v, s: sizeOf(v.option2) }));
    opts.sort((a, b) => ORDER(a.s) - ORDER(b.s));
    for (const { v, s } of opts) {
      rows.push({
        color_hex: meta[0], color_ar: meta[1], color_en: meta[2],
        size_inches: s.inches, size_label_ar: s.label, is_set: s.set,
        price_override: Number(v.price),
        stock_qty: v.available ? 8 : 0,
        _img: v.featured_image?.id ?? null, _color: c,
      });
    }
  }
  rows.forEach((r, i) => (r.sku = `${plan.sku}-${String(i + 1).padStart(3, "0")}`));
  const base = Math.min(...rows.map((r) => r.price_override));

  // images[i] = colour i (first variant's photo), then the rest, max 10.
  const byId = new Map(src.images.map((im) => [im.id, im]));
  const ordered = [];
  for (const c of colorOrder) {
    const id = rows.find((r) => r._color === c && r._img)?._img;
    const im = id && byId.get(id);
    if (im && !ordered.includes(im)) ordered.push(im);
  }
  for (const im of src.images) if (!ordered.includes(im)) ordered.push(im);
  const images = ordered.slice(0, 10);

  console.log(`\n${plan.slug}: ${rows.length} variants, base ${base}, ${images.length} images, colours ${colorOrder.join(", ")}`);
  for (const r of rows) console.log(`   ${r.sku} ${r.color_en.padEnd(12)} ${(r.size_label_ar).padEnd(18)} ${r.price_override} stock ${r.stock_qty}`);
  if (DRY) continue;

  const urls = [];
  for (let i = 0; i < images.length; i++) {
    const name = new URL(images[i].src).pathname.split("/").pop().replace(/[^a-zA-Z0-9._-]/g, "_");
    urls.push(await upload(`${plan.slug}/${String(i).padStart(2, "0")}-${name}`, images[i].src));
    await sleep(200);
  }

  const product = {
    slug: plan.slug,
    collection_id: colId[plan.collection],
    name_ar: plan.name_ar, name_en: plan.name_en,
    description_ar: plan.description_ar, description_en: plan.description_en,
    base_price: base, sale_price: null, images: urls, tags: [],
    material_ar: plan.material_ar, material_en: plan.material_en, material_type: plan.material_type,
    dimensions: plan.dimensions, wheel_type: plan.wheel_type, lock_type: plan.lock_type,
    is_expandable: plan.is_expandable, is_water_resistant: false,
    image_fit: "contain", image_aspect: "landscape",
    is_active: true, show_in_store: true, sort_order: sort++,
    search_keywords: plan.keywords,
    search_blob: buildSearchBlob({ name_ar: plan.name_ar, name_en: plan.name_en, slug: plan.slug, tags: [], search_keywords: plan.keywords }),
  };
  const { data: ins, error: pErr } = await sb.from("products").insert(product).select("id").single();
  if (pErr) throw new Error(`${plan.slug}: ${pErr.message}`);
  const { error: vErr } = await sb.from("product_variants").insert(rows.map(({ _img, _color, ...r }) => ({ ...r, product_id: ins.id })));
  if (vErr) {
    await sb.from("products").delete().eq("id", ins.id);
    throw new Error(`${plan.slug} variants: ${vErr.message} (product row rolled back)`);
  }
  console.log(`   ✓ inserted ${ins.id} with ${urls.length} images`);
}
