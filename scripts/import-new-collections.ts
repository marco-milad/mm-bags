/* eslint-disable no-console */
/**
 * One-shot import (2026-12-15) of two new luggage collections under
 * travel-bags, set up the way milano-series is:
 *   - airplane-bags       AirPlane Flower (4 pieces) + AirPlane Journey
 *                         (3 pieces), plus the existing BS 050 set
 *   - egyptian-traveller  ET (Egyptian Traveller), 3-piece set, plus the
 *                         existing BS 001 set
 *
 * Facts and prices are the owner's (2026-12-15): every set has the 20"
 * cabin, 24" and 28" cases (AirPlane Flower adds a vanity case, so 4
 * pieces), EGP 3,750 for any colour. The owner's supply is open (no count
 * to track), so each colour gets STOCK: well above the PDP's "only N left"
 * line and the admin low-stock list. It also counts in the stock-value
 * report, which is meaningless for these until stock is tracked.
 *
 * Photos come from the owner's local folders. images[i] shows colour i (the
 * PDP swatch preview and JSON-LD rely on that). The AirPlane Flower photos
 * are phone screenshots, so their black bars are cropped off. Everything is
 * re-encoded to WebP (long edge 1600, q82) straight into `<slug>/optimized/`.
 *
 * Run (bundled, since it imports app TypeScript):
 *   node -e "require('esbuild').buildSync({entryPoints:['scripts/import-new-collections.ts'],bundle:true,platform:'node',format:'cjs',external:['sharp','@supabase/supabase-js'],outfile:'<tmp>/import.cjs'})"
 *   NODE_PATH=node_modules node <tmp>/import.cjs "<New collections folder>" [--dry-run] [--update] [--out=<preview dir>]
 *
 * Idempotent: an existing collection or product slug is skipped. With
 * --update, an existing collection gets its names and description
 * rewritten, the MOVES products are filed under their new collection, and
 * an existing product (found by its slug or an alias) gets its slug, names,
 * copy, keywords and set label rewritten; photos, prices and stock are left
 * alone. --open-stock sets every variant of the PLAN products to STOCK.
 *
 * --singles (owner, 2026-12-15) adds each suitcase on its own, per colour,
 * the way bs-milano-silicone-new sells them: 20" 1,100 · 24" 1,575 ·
 * 28" 1,900 EGP (the Milano silicone singles' share of its set price,
 * applied to 3,750). Missing SKUs only, so it can be re-run. Needs
 * migration 0034 first: new rows must append after the sets so the set
 * stays the default option and colour n keeps photo n. The vanity case
 * stays set-only. Run it together with --update so the copy says singles
 * are on sale.
 */
import { createClient } from "@supabase/supabase-js";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import { buildSearchBlob } from "../lib/analytics/text";
import { luggageFacts, setPiecesText } from "../lib/product/luggage";

const [root, ...flags] = process.argv.slice(2);
const DRY = flags.includes("--dry-run");
const UPDATE = flags.includes("--update");
const OPEN_STOCK = flags.includes("--open-stock");
const ADD_SINGLES = flags.includes("--singles");
const OUT = flags.find((f) => f.startsWith("--out="))?.slice(6);
if (!root) throw new Error('usage: import.cjs "<New collections folder>" [--dry-run] [--update] [--open-stock] [--singles] [--out=<dir>]');

process.loadEnvFile(".env.local");
const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!URL_ || !KEY) throw new Error("Missing Supabase env vars (.env.local)");
const sb = createClient(URL_, KEY, { auth: { persistSession: false } });
const BUCKET = "products";
const PRICE = 3750;
const STOCK = 999;
/** Each suitcase on its own. Labels follow bs-milano-silicone-new. */
const SINGLES = [
  { inches: 20, label: "الشنطة الصغيرة ٢٠", price: 1100 },
  { inches: 24, label: "الشنطة الوسط ٢٤", price: 1575 },
  { inches: 28, label: "الشنطة الكبيرة ٢٨", price: 1900 },
] as const;

const PAY_AR = "الدفع عند الاستلام أو InstaPay مع توصيل لكل محافظات مصر.";
const PAY_EN = "Cash on delivery or InstaPay, delivered across Egypt.";

const COLLECTIONS = [
  {
    slug: "airplane-bags",
    name_ar: "تشكيلة AirPlane",
    name_en: "AirPlane Series",
    // Sets of 3 and 4 pieces, silicone and fiber (BS 050): the series copy
    // names only what they all share.
    description_ar:
      "تشكيلة AirPlane: أطقم شنط سفر ٣ و٤ قطع بمقاسات كابينة ٢٠ ووسط ٢٤ وكبيرة ٢٨ بوصة، بعجل مزدوج ٣٦٠ درجة وقفل أرقام، وفيها أطقم معاها شنطة ميكب صغيرة، وموديلات بتتباع بالقطعة كمان.",
    description_en:
      "The AirPlane series: 3- and 4-piece luggage sets with a 20-inch cabin case, a 24 and a 28 inch, double 360° wheels and a combination lock; some sets add a small vanity case, and some models sell each case on its own.",
    sort_order: 2,
  },
  {
    slug: "egyptian-traveller",
    name_ar: "تشكيلة ET — المسافر المصري",
    name_en: "ET — Egyptian Traveller",
    description_ar:
      "تشكيلة ET (المسافر المصري): أطقم شنط سفر ٣ قطع من سيليكون، بعجل مزدوج ٣٦٠ درجة وقفل أرقام، وفيها موديلات بتتباع بالقطعة كمان.",
    description_en:
      "ET (Egyptian Traveller): 3-piece silicone luggage sets with double 360° wheels and a combination lock; some models sell each case on its own.",
    sort_order: 3,
  },
];

/** Existing products the owner filed under the new series (2026-12-15). */
const MOVES: Record<string, string> = {
  "bs-001-3-piece-luggage-set": "egyptian-traveller",
  "bs-050-4-piece-luggage-set": "airplane-bags",
};

/** travel-bags children after the two new ones slot in next to Milano. */
const SIBLING_ORDER: Record<string, number> = {
  "milano-series": 1,
  "airplane-bags": 2,
  "egyptian-traveller": 3,
  "calvin-klein": 4,
  "lv-collection": 5,
  "travel-sets": 6,
  "two-piece-sets": 7,
  "travel-accessories": 8,
};

type Colour = { file: string; hex: string; ar: string; en: string };
type Plan = {
  slug: string;
  /** Slugs the product was first inserted under (--update finds it by them). */
  aliases?: string[];
  /** Pieces in the set: the 3 suitcases, plus the vanity case when 4. */
  pieces: 3 | 4;
  collection: string;
  sku: string;
  dir: string;
  crop: boolean;
  aspect: "square" | "landscape" | "portrait";
  name_ar: string;
  name_en: string;
  description_ar: string;
  description_en: string;
  material_ar: string;
  material_en: string;
  keywords: string[];
  colours: Colour[];
};

const AIRPLANE_AR =
  "خامة سيليكون مرنة مقاومة للكسر، ٤ عجلات مزدوجة بتلف ٣٦٠ درجة، يد ألومنيوم بتطول على كذا مستوى، ومسكات مبطنة من فوق ومن الجنب. فيها قفل أرقام ٣ خانات مدمج، ومن جوه مبطنة بالكامل بأحزمة لتثبيت الهدوم، وفاصل بسوستة وجيوب زيادة.";
const AIRPLANE_EN =
  "Flexible, shatter-resistant silicone, four double 360° spinner wheels, a telescopic aluminium handle with several heights, and padded top and side handles. A built-in 3-digit combination lock; fully lined inside, with cross-straps, a zipped divider and extra pockets.";
const AIRPLANE_SIZES_AR =
  "الطقم: الكبيرة ٢٨ بوصة للشحن والسفريات الطويلة، والوسط ٢٤ بوصة، والكابينة ٢٠ بوصة اللي تطلع معاك الطيارة.";
const AIRPLANE_SIZES_EN =
  "The set: a 28-inch large case for check-in and long trips, a 24-inch medium, and a 20-inch cabin case you can take on board.";
const SINGLES_AR = "تقدر تاخد الطقم كامل، أو أي شنطة لوحدها (٢٠ أو ٢٤ أو ٢٨ بوصة) لو محتاج قطعة أو اتنين بس.";
const SINGLES_EN = "Take the full set, or any case on its own (20, 24 or 28 inch) if you only need one or two.";

const PLAN: Plan[] = [
  {
    // Owner, 2026-12-15: the Flower set is 4 pieces, the vanity case in
    // the photos included. "Travel case" in the copy is what the product
    // page reads to name the 4th piece.
    slug: "airplane-flower-4-piece-luggage-set",
    aliases: ["airplane-flower-3-piece-luggage-set"],
    pieces: 4,
    collection: "airplane-bags",
    sku: "AP-FL",
    dir: "AIRPLANE Bags collection/model 1",
    crop: true,
    aspect: "square",
    name_ar: "طقم شنط سفر AirPlane فلاور — ٤ قطع سيليكون",
    name_en: "AirPlane Flower 4-Piece Silicone Luggage Set",
    description_ar: `طقم شنط سفر AirPlane فلاور ٤ قطع بتصميم وردة بارز على كل شنطة ولوجو معدن في النص. الطقم: الكبيرة ٢٨ بوصة للشحن والسفريات الطويلة، والوسط ٢٤ بوصة، والكابينة ٢٠ بوصة اللي تطلع معاك الطيارة، ومعاهم شنطة ميكب صغيرة (Travel case) بنفس التصميم. تقدر تاخد الطقم كامل، أو أي شنطة سفر لوحدها (٢٠ أو ٢٤ أو ٢٨ بوصة)، وشنطة الميكب بتيجي مع الطقم بس. ${AIRPLANE_AR} متوفر بـ ٦ ألوان: كحلي، أزرق فاتح، أحمر كورال، أخضر نعناعي، رمادي زيتي، وأسود. ${PAY_AR}`,
    description_en: `The AirPlane Flower 4-piece luggage set, with a raised flower pattern on every case and a metal logo badge. The set: a 28-inch large case for check-in and long trips, a 24-inch medium and a 20-inch cabin case you can take on board, plus a small matching vanity case (travel case). Take the full set, or any suitcase on its own (20, 24 or 28 inch); the vanity case comes with the set only. ${AIRPLANE_EN} In 6 colours: navy, light blue, coral red, mint green, olive grey and black. ${PAY_EN}`,
    material_ar: "سيليكون مرن مقاوم للكسر",
    material_en: "Flexible, shatter-resistant silicone",
    keywords: ["شنط سفر ايربلين", "شنط ايربلان", "airplane bags", "airplane luggage", "طقم شنط سفر ٤ قطع", "طقم شنط سفر 4 قطع", "شنط سفر سيليكون", "شنطة ميكب", "beauty case", "شنطة كابينة 20", "شنطة سفر 24", "شنطة سفر 28", "شنط سفر وردة"],
    colours: [
      { file: "photo_5_2026-12-15_15-24-17.jpg", hex: "#1b2b4b", ar: "كحلي", en: "Navy" },
      { file: "photo_1_2026-12-15_15-24-17.jpg", hex: "#97b6fb", ar: "أزرق فاتح", en: "Light Blue" },
      { file: "photo_2_2026-12-15_15-24-17.jpg", hex: "#f63e54", ar: "أحمر كورال", en: "Coral Red" },
      { file: "photo_3_2026-12-15_15-24-17.jpg", hex: "#a1d3ad", ar: "أخضر نعناعي", en: "Mint Green" },
      { file: "photo_4_2026-12-15_15-24-17.jpg", hex: "#726f62", ar: "رمادي زيتي", en: "Olive Grey" },
      { file: "photo_6_2026-12-15_15-24-17.jpg", hex: "#0d0d0d", ar: "أسود", en: "Black" },
    ],
  },
  {
    slug: "airplane-journey-3-piece-luggage-set",
    pieces: 3,
    collection: "airplane-bags",
    sku: "AP-JR",
    dir: "AIRPLANE Bags collection/model 3",
    crop: false,
    aspect: "square",
    name_ar: "طقم شنط سفر AirPlane جيرني — ٣ قطع سيليكون",
    name_en: "AirPlane Journey 3-Piece Silicone Luggage Set",
    description_ar: `طقم شنط سفر AirPlane جيرني بخطوط عرضية بارزة وشريط فضي عليه اللوجو. ${AIRPLANE_SIZES_AR} ${SINGLES_AR} ${AIRPLANE_AR} متوفر بـ ٥ ألوان: خوخي، موف، أخضر زيتي، بيج، وكحلي. ${PAY_AR}`,
    description_en: `The AirPlane Journey luggage set, with raised horizontal ribs and a silver logo strip. ${AIRPLANE_SIZES_EN} ${SINGLES_EN} ${AIRPLANE_EN} In 5 colours: peach, mauve, olive green, beige and navy. ${PAY_EN}`,
    material_ar: "سيليكون مرن مقاوم للكسر",
    material_en: "Flexible, shatter-resistant silicone",
    keywords: ["شنط سفر ايربلين", "شنط ايربلان", "airplane bags", "airplane journey", "طقم شنط سفر ٣ قطع", "طقم شنط سفر 3 قطع", "شنط سفر سيليكون", "شنطة كابينة 20", "شنطة سفر 24", "شنطة سفر 28"],
    colours: [
      { file: "787245665_2329535624453159_4772890245301203096_n-768x960-1.jpg", hex: "#fab1a0", ar: "خوخي", en: "Peach" },
      { file: "1fd7b79d-f530-46c3-b600-98fa00178c4d-595x595.png", hex: "#886076", ar: "موف", en: "Mauve" },
      { file: "78feef2f-fe57-4d18-bd3c-4bc268182207.jpg", hex: "#525a50", ar: "أخضر زيتي", en: "Olive Green" },
      { file: "89b5a723-e871-4f23-a972-c9919ab47ab3-595x564.jpg", hex: "#b2a185", ar: "بيج", en: "Beige" },
      { file: "97006b7a-65bd-47d7-a387-ee23ccacc441.jpg", hex: "#1b2b4b", ar: "كحلي", en: "Navy" },
    ],
  },
  {
    slug: "et-egyptian-traveller-3-piece-luggage-set",
    pieces: 3,
    collection: "egyptian-traveller",
    sku: "ET",
    dir: "et collections/model 1",
    crop: false,
    aspect: "landscape",
    name_ar: "طقم شنط سفر ET المسافر المصري — ٣ قطع",
    name_en: "ET Egyptian Traveller 3-Piece Luggage Set",
    description_ar: `طقم شنط سفر ET (المسافر المصري) هارد ٣ قطع، بخطوط عرضية بارزة بتقلل ظهور الخدوش وتفاصيل فضي في الأركان. خامة سيليكون مرنة مقاومة للصدمات والكسر، ٤ عجلات مزدوجة بتلف ٣٦٠ درجة، يد ألومنيوم بتطول، ومسكات ثابتة من فوق ومن الجنب، وفيها قفل أرقام مدمج. الطقم تقريبًا: الكبيرة ٢٨ بوصة (٧٥×٤٧×٣٠ سم) للسفريات من أسبوعين وأكتر، والوسط ٢٤ بوصة (٦٥×٤١×٢٦ سم) لرحلة من أسبوع لعشر أيام، والكابينة ٢٠ بوصة (٥٥×٣٥×٢٢ سم) اللي تطلع معاك الطيارة. ${SINGLES_AR} متوفر بـ ٥ ألوان: بيبي بلو، نبيتي، وردي، أخضر فستقي، وأسود. ${PAY_AR}`,
    description_en: `The ET (Egyptian Traveller) 3-piece hard-shell set, with raised horizontal ribs that hide scuffs and silver corner details. Flexible silicone that resists knocks and breaking, four double 360° spinner wheels, a telescopic aluminium handle, fixed top and side handles and a built-in combination lock. The set, approximately: a 28-inch large case (75×47×30 cm) for trips of two weeks or more, a 24-inch medium (65×41×26 cm) for one week to ten days, and a 20-inch cabin case (55×35×22 cm) you can take on board. ${SINGLES_EN} In 5 colours: baby blue, burgundy, pink, pistachio green and black. ${PAY_EN}`,
    material_ar: "سيليكون مرن مقاوم للصدمات والكسر",
    material_en: "Flexible silicone, impact- and shatter-resistant",
    keywords: ["شنط سفر et", "المسافر المصري", "egyptian traveller", "et luggage", "طقم شنط سفر ٣ قطع", "طقم شنط سفر 3 قطع", "شنط سفر بيبي بلو", "شنط سفر هارد", "شنطة كابينة 20", "شنطة سفر 24", "شنطة سفر 28"],
    colours: [
      { file: "7d7b8d75-4c58-4a78-a4ae-98040446ef56.jpg", hex: "#9ac2d3", ar: "بيبي بلو", en: "Baby Blue" },
      { file: "1b2c60ea-f261-4042-bd0c-8909c6f72a7d.jpg", hex: "#90394c", ar: "نبيتي", en: "Burgundy" },
      { file: "723d952d-cbb6-49d7-bd2f-bcc5a9158693.jpg", hex: "#da9096", ar: "وردي", en: "Pink" },
      { file: "90b4233e-e937-41b5-b93c-0664577d19e9-595x397.jpg", hex: "#a4b484", ar: "أخضر فستقي", en: "Pistachio Green" },
      { file: "b1cd082e-c02b-4626-9b5b-b0443704e85e.jpg", hex: "#0d0d0d", ar: "أسود", en: "Black" },
    ],
  },
];

/**
 * The photo inside a phone screenshot: the longest run of rows, then of
 * columns, that aren't (almost) solid black. A column also counts as outside
 * when the photo's top band (light studio background) is dark there, which
 * catches the half-visible next photo some screenshots show at the edge.
 */
async function photoBox(file: string) {
  const { data, info } = await sharp(file).rotate().greyscale().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  const dark = (n: number, at: (i: number) => number) => {
    let d = 0;
    for (let i = 0; i < n; i++) if (at(i) < 35) d++;
    return d / n >= 0.97;
  };
  const longestRun = (flags: boolean[]) => {
    let best = [0, 0], start = -1;
    flags.forEach((isDark, i) => {
      if (!isDark && start < 0) start = i;
      if ((isDark || i === flags.length - 1) && start >= 0) {
        const end = isDark ? i : i + 1;
        if (end - start > best[1] - best[0]) best = [start, end];
        start = -1;
      }
    });
    return best;
  };
  const rows = Array.from({ length: h }, (_, y) => dark(w, (x) => data[y * w + x]));
  const [top, bottom] = longestRun(rows);
  const band = Math.max(1, Math.round((bottom - top) * 0.06));
  const bandMean = (x: number) => {
    let s = 0;
    for (let y = top; y < top + band; y++) s += data[y * w + x];
    return s / band;
  };
  const cols = Array.from(
    { length: w },
    (_, x) => dark(bottom - top, (y) => data[(top + y) * w + x]) || bandMean(x) < 60,
  );
  const [left, right] = longestRun(cols);
  return { left, top, width: right - left, height: bottom - top };
}

async function prepare(file: string, crop: boolean): Promise<Buffer> {
  const img = sharp(file).rotate();
  if (crop) img.extract(await photoBox(file));
  return img
    .resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 82 })
    .toBuffer();
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function upload(dest: string, bytes: Buffer): Promise<string> {
  for (let a = 0; a < 4; a++) {
    const { error } = await sb.storage
      .from(BUCKET)
      .upload(dest, bytes, { contentType: "image/webp", upsert: true, cacheControl: "31536000" });
    if (!error) return `${URL_}/storage/v1/object/public/${BUCKET}/${dest}`;
    if (a === 3) throw error;
    await sleep(600 * 2 ** a);
  }
  throw new Error("unreachable");
}

async function main() {
  if (OUT) mkdirSync(OUT, { recursive: true });

  // ── Collections ──────────────────────────────────────────────────
  const { data: existing, error: colErr } = await sb.from("collections").select("id, slug, sort_order, parent_slug");
  if (colErr) throw colErr;
  for (const c of COLLECTIONS) {
    if (existing.some((e) => e.slug === c.slug)) {
      if (!UPDATE) {
        console.log(`collection ${c.slug}: exists, skipped`);
        continue;
      }
      console.log(`collection ${c.slug}: update names + description`);
      if (DRY) continue;
      const { name_ar, name_en, description_ar, description_en } = c;
      const { error } = await sb.from("collections").update({ name_ar, name_en, description_ar, description_en }).eq("slug", c.slug);
      if (error) throw new Error(`collection ${c.slug}: ${error.message}`);
      continue;
    }
    console.log(`collection ${c.slug}: "${c.name_ar}" / "${c.name_en}" under travel-bags`);
    if (DRY) continue;
    const { error } = await sb.from("collections").insert({ ...c, parent_slug: "travel-bags", is_active: true, cover_image: null });
    if (error) throw new Error(`collection ${c.slug}: ${error.message}`);
  }
  for (const e of existing.filter((x) => x.parent_slug === "travel-bags")) {
    const want = SIBLING_ORDER[e.slug];
    if (want === undefined || want === e.sort_order) continue;
    console.log(`collection ${e.slug}: sort_order ${e.sort_order} → ${want}`);
    if (DRY) continue;
    const { error } = await sb.from("collections").update({ sort_order: want }).eq("id", e.id);
    if (error) throw new Error(`reorder ${e.slug}: ${error.message}`);
  }

  const { data: cols, error: colErr2 } = await sb.from("collections").select("id, slug");
  if (colErr2) throw colErr2;
  const colId = Object.fromEntries(cols.map((c) => [c.slug, c.id]));
  const colSlug = Object.fromEntries(cols.map((c) => [c.id, c.slug]));

  if (UPDATE) {
    for (const [slug, target] of Object.entries(MOVES)) {
      const { data: p, error } = await sb.from("products").select("id, collection_id").eq("slug", slug).maybeSingle();
      if (error) throw error;
      if (!p) throw new Error(`move: product ${slug} missing`);
      const from = p.collection_id ? colSlug[p.collection_id] : null;
      if (from === target) {
        console.log(`product ${slug}: already in ${target}`);
        continue;
      }
      console.log(`product ${slug}: ${from} → ${target}`);
      if (DRY) continue;
      if (!colId[target]) throw new Error(`move: collection ${target} missing`);
      const { error: mErr } = await sb.from("products").update({ collection_id: colId[target] }).eq("id", p.id);
      if (mErr) throw new Error(`move ${slug}: ${mErr.message}`);
    }
  }

  const { data: top } = await sb.from("products").select("sort_order").order("sort_order", { ascending: false }).limit(1).single();
  let sort = (top?.sort_order ?? 0) + 1;

  // ── Products ─────────────────────────────────────────────────────
  for (const plan of PLAN) {
    const setLabel = plan.pieces === 4 ? "طقم ٤ قطع" : "طقم ٣ قطع";
    const nnn = (i: number) => String(i + 1).padStart(3, "0");
    const sets = plan.colours.map((c, i) => ({
      color_hex: c.hex,
      color_ar: c.ar,
      color_en: c.en,
      size_inches: null as number | null,
      size_label_ar: setLabel,
      is_set: true,
      price_override: PRICE as number,
      stock_qty: STOCK,
      sku: `${plan.sku}-${nnn(i)}`,
    }));
    // Colour by colour, after every set: sets keep the lowest positions.
    const singles = plan.colours.flatMap((c, i) =>
      SINGLES.map((s) => ({
        color_hex: c.hex,
        color_ar: c.ar,
        color_en: c.en,
        size_inches: s.inches as number | null,
        size_label_ar: s.label as string,
        is_set: false,
        price_override: s.price as number,
        stock_qty: STOCK,
        sku: `${plan.sku}-S${s.inches}-${nnn(i)}`,
      })),
    );
    const variants = [...sets, ...singles];

    // The product page reads sizes and pieces from this text; check it
    // parses before anything is written.
    const facts = luggageFacts({
      collectionSlug: plan.collection,
      name_ar: plan.name_ar,
      name_en: plan.name_en,
      description_ar: plan.description_ar,
      dimensions: '20" / 24" / 28"',
      product_variants: variants,
    });
    const sizes = facts?.sizes.map((s) => s.inches).join("/");
    const extra = facts?.extras?.count ?? 0;
    if (
      facts?.kind !== "mixed" ||
      sizes !== "20/24/28" ||
      facts.setPieces.join() !== String(plan.pieces) ||
      extra !== plan.pieces - 3
    ) {
      throw new Error(
        `${plan.slug}: luggage facts parsed as ${JSON.stringify({ kind: facts?.kind, sizes, pieces: facts?.setPieces, extras: facts?.extras })}`,
      );
    }
    const hint = setPiecesText(facts, plan.pieces, true);

    const { data: found } = await sb
      .from("products")
      .select("id, slug")
      .in("slug", [plan.slug, ...(plan.aliases ?? [])])
      .maybeSingle();
    if (found && OPEN_STOCK) {
      console.log(`\n${found.slug}: stock → ${STOCK} for ${variants.length} colours`);
      if (!DRY) {
        const { error: sErr } = await sb
          .from("product_variants")
          .update({ stock_qty: STOCK })
          .eq("product_id", found.id)
          .in("sku", variants.map((v) => v.sku));
        if (sErr) throw new Error(`${plan.slug} stock: ${sErr.message}`);
      }
    }
    if (found && ADD_SINGLES) {
      const { data: have, error: hErr } = await sb
        .from("product_variants")
        .select("sku, position")
        .eq("product_id", found.id);
      if (hErr) throw new Error(`${plan.slug} singles: ${hErr.message} (migration 0034 applied?)`);
      const skus = new Set((have ?? []).map((v) => v.sku));
      const missing = singles.filter((v) => !skus.has(v.sku));
      console.log(`\n${found.slug}: ${missing.length} single pieces to add (${SINGLES.map((x) => `${x.inches}" ${x.price}`).join(" · ")})`);
      if (!DRY && missing.length) {
        const { error: iErr } = await sb
          .from("product_variants")
          .insert(missing.map((v) => ({ ...v, product_id: found.id })));
        if (iErr) throw new Error(`${plan.slug} singles: ${iErr.message}`);
        console.log("   ✓ singles added");
      }
    }
    if (found) {
      if (!UPDATE) {
        if (!OPEN_STOCK) console.log(`\n${found.slug}: exists, skipped (--update rewrites its copy)`);
        continue;
      }
      // Copy and set label only: photos, prices, stock and sort order stay.
      console.log(`\n${found.slug} → ${plan.slug}: update copy, label "${setLabel}" · ${hint}`);
      if (DRY) continue;
      const { error: uErr } = await sb
        .from("products")
        .update({
          slug: plan.slug,
          name_ar: plan.name_ar,
          name_en: plan.name_en,
          description_ar: plan.description_ar,
          description_en: plan.description_en,
          material_ar: plan.material_ar,
          material_en: plan.material_en,
          search_keywords: plan.keywords,
          search_blob: buildSearchBlob({ name_ar: plan.name_ar, name_en: plan.name_en, slug: plan.slug, tags: [], search_keywords: plan.keywords }),
        })
        .eq("id", found.id);
      if (uErr) throw new Error(`${plan.slug}: ${uErr.message}`);
      const { error: lErr } = await sb
        .from("product_variants")
        .update({ size_label_ar: setLabel })
        .eq("product_id", found.id)
        .in("sku", sets.map((v) => v.sku));
      if (lErr) throw new Error(`${plan.slug} variants: ${lErr.message}`);
      console.log("   ✓ updated");
      continue;
    }
    if (!DRY && !colId[plan.collection]) throw new Error(`collection ${plan.collection} missing`);

    console.log(`\n${plan.slug} → ${plan.collection}: ${variants.length} colours × ${PRICE} EGP, sizes ${sizes}, ${facts.kind} of ${facts.setPieces} · ${hint}`);
    const urls: string[] = [];
    for (let i = 0; i < plan.colours.length; i++) {
      const c = plan.colours[i];
      const bytes = await prepare(join(root, plan.dir, c.file), plan.crop);
      const meta = await sharp(bytes).metadata();
      const name = `${String(i).padStart(2, "0")}-${c.en.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.webp`;
      console.log(`   ${variants[i].sku} ${c.en.padEnd(16)} ${c.hex}  ${name} ${meta.width}x${meta.height} ${Math.round(bytes.byteLength / 1024)}KB`);
      if (OUT) writeFileSync(join(OUT, `${plan.slug}-${name}`), bytes);
      if (!DRY) {
        urls.push(await upload(`${plan.slug}/optimized/${name}`, bytes));
        await sleep(150);
      }
    }
    if (DRY) continue;

    const product = {
      slug: plan.slug,
      collection_id: colId[plan.collection],
      name_ar: plan.name_ar,
      name_en: plan.name_en,
      description_ar: plan.description_ar,
      description_en: plan.description_en,
      base_price: PRICE,
      sale_price: null,
      images: urls,
      tags: [],
      material_ar: plan.material_ar,
      material_en: plan.material_en,
      // Same family label as the other silicone hard-shell sets, so they
      // land in the same Shop-by-Material bucket; the prose material is
      // what the product page shows.
      material_type: "Polycarbonate",
      dimensions: '20" / 24" / 28"',
      wheel_type: "360° Spinner",
      lock_type: "Combination Lock",
      is_expandable: false,
      is_water_resistant: false,
      image_fit: "contain" as const,
      image_aspect: plan.aspect,
      is_active: true,
      show_in_store: true,
      sort_order: sort++,
      search_keywords: plan.keywords,
      search_blob: buildSearchBlob({ name_ar: plan.name_ar, name_en: plan.name_en, slug: plan.slug, tags: [], search_keywords: plan.keywords }),
    };
    const { data: ins, error: pErr } = await sb.from("products").insert(product).select("id").single();
    if (pErr) throw new Error(`${plan.slug}: ${pErr.message}`);
    const { error: vErr } = await sb.from("product_variants").insert(variants.map((v) => ({ ...v, product_id: ins.id })));
    if (vErr) {
      await sb.from("products").delete().eq("id", ins.id);
      throw new Error(`${plan.slug} variants: ${vErr.message} (product row rolled back)`);
    }
    console.log(`   ✓ inserted ${ins.id} with ${urls.length} images`);
  }
  console.log(DRY ? "\nDRY RUN: nothing written." : "\nDone.");
}

main().catch((e) => {
  console.error("\nFATAL:", e);
  process.exit(1);
});
