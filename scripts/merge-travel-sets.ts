/**
 * Merges six travel-sets products — one PP-silicone 3-piece model in seven
 * colours, priced per colour — into one product (owner, 2026-12-17):
 * pp-silicone-3-piece-travel-set.
 *
 * - The variants MOVE (same ids, SKUs, prices, stock), so order history,
 *   carts and ?variant= links keep pointing at them. Each gets its colour
 *   name and swatch; the PDP pairs the n-th colour with images[n], so the
 *   merged images and the variant positions follow the same colour order.
 * - Mauve was a set-only colour of travel-set-pink: it gets the 20/24/28
 *   singles every other colour has, at the standalone mauve case prices
 *   (1150 / 1499 / 1999, the travel-sets rule in add-single-pieces.ts).
 * - The six old products are switched off, not deleted (stock_movements
 *   and old orders reference them); next.config.ts 301s their URLs here.
 *
 * Dry run by default; --apply writes. Safe to re-run: an existing target is
 * reused, moved variants are skipped, singles are matched by SKU.
 *
 *   node -e "require('esbuild').buildSync({entryPoints:['scripts/merge-travel-sets.ts'],bundle:true,platform:'node',format:'cjs',external:['@supabase/supabase-js'],outfile:'<tmp>/merge.cjs'})"
 *   NODE_PATH=node_modules node <tmp>/merge.cjs [--apply]
 */
import { createClient } from "@supabase/supabase-js";

process.loadEnvFile(".env.local");
const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!URL_ || !KEY) throw new Error("Missing Supabase env vars (.env.local)");
const sb = createClient(URL_, KEY, { auth: { persistSession: false } });
const APPLY = process.argv.includes("--apply");

const TARGET_SLUG = "pp-silicone-3-piece-travel-set";
const PP = { type: "PP Silicone", ar: "PP سيليكون (بولي بروبيلين)", en: "PP silicone (polypropylene)" };

type Colour = { set: string; ar: string; en: string; hex: string; image: number; addSingles?: number[] };
/** Display order = the old catalog order. `set` is the colour's set SKU; its
 *  singles are `${set}-S20/24/28`. `image` indexes the source's images. */
const SOURCES: { slug: string; colours: Colour[] }[] = [
  { slug: "travel-set-pistachio", colours: [{ set: "SET-ISTACHIO-01", ar: "فستقي", en: "Pistachio", hex: "#a4b484", image: 0 }] },
  { slug: "travel-set-gray", colours: [{ set: "SET-LSETGRAY-01", ar: "رمادي", en: "Gray", hex: "#999999", image: 0 }] },
  {
    slug: "travel-set-pink",
    colours: [
      { set: "SET-LSETPINK-01", ar: "روز جولد", en: "Rose Gold", hex: "#b76e79", image: 0 },
      { set: "SET-LSETPINK-02", ar: "موف", en: "Mauve", hex: "#b784a7", image: 1, addSingles: [1150, 1499, 1999] },
    ],
  },
  { slug: "travel-set-black-premium", colours: [{ set: "SET-KPREMIUM-01", ar: "أسود", en: "Black", hex: "#0d0d0d", image: 0 }] },
  { slug: "travel-set-blue-ocean", colours: [{ set: "SET-LUEOCEAN-01", ar: "أزرق بحري", en: "Blue Ocean", hex: "#1E5780", image: 0 }] },
  { slug: "travel-set-pink-light", colours: [{ set: "SET-INKLIGHT-01", ar: "روز فاتح", en: "Light Pink", hex: "#F7C6CC", image: 0 }] },
];
const COLOURS = SOURCES.flatMap((s) => s.colours);
const SIZES = [20, 24, 28] as const;
const LABELS: Record<number, string> = { 20: "الشنطة الصغيرة ٢٠", 24: "الشنطة الوسط ٢٤", 28: "الشنطة الكبيرة ٢٨" };

const NAME_AR = "طقم شنط سفر ٣ قطع — PP سيليكون";
const NAME_EN = "3-Piece PP Silicone Travel Set";
const DESC_AR =
  "طقم شنط سفر ٣ قطع من خامة PP سيليكون، متاح بـ ٧ ألوان: فستقي، رمادي، روز جولد، موف، أسود، أزرق بحري، وروز فاتح. " +
  "٣ قطع: ٢٠ بوصة مقاس كابينة على أغلب شركات الطيران، و٢٤ بوصة لرحلة ٤–٧ أيام، و٢٨ بوصة لأسبوع لأسبوعين. " +
  "عجلات دوّارة ٣٦٠°. تقدر تاخد الطقم كامل، أو أي شنطة لوحدها (٢٠ أو ٢٤ أو ٢٨ بوصة) لو محتاج قطعة أو اتنين بس. " +
  "السعر بيختلف حسب اللون.";
const DESC_EN =
  "A 3-piece luggage set in PP silicone, in 7 colours: pistachio, gray, rose gold, mauve, black, blue ocean and light pink. " +
  "Three pieces: a 20\" case that fits most airlines' cabin limits, a 24\" for 4–7 days and a 28\" for one to two weeks. " +
  "360° spinner wheels. Take the full set, or any suitcase on its own (20, 24 or 28 inch). Prices vary by colour.";
const KEYWORDS = [
  "طقم شنط سفر ٣ قطع",
  "طقم شنط سفر 3 قطع",
  "شنط سفر سيليكون",
  "شنط سفر PP",
  "طقم شنط سفر فستقي",
  "طقم شنط سفر رمادي",
  "طقم شنط سفر روز جولد",
  "طقم شنط سفر موف",
  "طقم شنط سفر أسود",
  "طقم شنط سفر أزرق بحري",
  "طقم شنط سفر روز فاتح",
];

type Variant = {
  id: string;
  product_id: string;
  sku: string | null;
  size_inches: number | null;
  price_override: number | null;
  position: number;
  color_ar: string | null;
  color_en: string | null;
  color_hex: string | null;
};
type Product = Record<string, unknown> & { id: string; slug: string; images: string[] | null; sort_order: number | null; product_variants: Variant[] };

const must = <T>(r: { data: T; error: { message: string } | null }, what: string): T => {
  if (r.error) throw new Error(`${what}: ${r.error.message}`);
  return r.data;
};
const colourOf = (sku: string | null) => COLOURS.find((c) => sku === c.set || sku?.startsWith(`${c.set}-S`));

async function main() {
  const slugs = [TARGET_SLUG, ...SOURCES.map((s) => s.slug)];
  const rows = must(await sb.from("products").select("*, product_variants(*)").in("slug", slugs), "read") as Product[];
  const bySlug = new Map(rows.map((p) => [p.slug, p]));
  let target = bySlug.get(TARGET_SLUG);

  // Validate before touching anything.
  for (const s of SOURCES) {
    const p = bySlug.get(s.slug);
    if (!p) throw new Error(`missing ${s.slug}`);
    for (const c of s.colours) {
      const inSource = p.product_variants.some((v) => v.sku === c.set);
      const inTarget = target?.product_variants.some((v) => v.sku === c.set);
      if (!inSource && !inTarget) throw new Error(`${s.slug}: set ${c.set} not found`);
      if (inSource && !p.images?.[c.image]) throw new Error(`${s.slug}: no image ${c.image} for ${c.en}`);
    }
    for (const v of p.product_variants)
      if (!colourOf(v.sku)) throw new Error(`${s.slug}: variant ${v.sku} matches no colour`);
  }

  // 1) The merged product.
  if (!target) {
    const first = bySlug.get(SOURCES[0].slug)!;
    const images = COLOURS.map((c) => {
      const src = SOURCES.find((s) => s.colours.includes(c))!;
      return bySlug.get(src.slug)!.images![c.image];
    });
    const minPrice = Math.min(
      ...SOURCES.flatMap((s) => bySlug.get(s.slug)!.product_variants.map((v) => v.price_override ?? Infinity)),
      ...COLOURS.flatMap((c) => c.addSingles ?? []),
    );
    const omit = new Set(["id", "slug", "created_at", "updated_at", "search_blob", "product_variants"]);
    const row: Record<string, unknown> = Object.fromEntries(Object.entries(first).filter(([k]) => !omit.has(k)));
    Object.assign(row, {
      slug: TARGET_SLUG,
      name_ar: NAME_AR,
      name_en: NAME_EN,
      description_ar: DESC_AR,
      description_en: DESC_EN,
      images,
      base_price: minPrice,
      sale_price: null,
      tags: [],
      search_keywords: KEYWORDS,
      material_type: PP.type,
      material_ar: PP.ar,
      material_en: PP.en,
      is_active: true,
      show_in_store: true,
      sort_order: Math.min(...SOURCES.map((s) => bySlug.get(s.slug)!.sort_order ?? 0)),
    });
    console.log(`create ${TARGET_SLUG}: ${images.length} images, card price ${minPrice}`);
    if (APPLY) {
      target = must(await sb.from("products").insert(row).select("*, product_variants(*)").single(), "create") as Product;
    }
  } else {
    console.log(`${TARGET_SLUG} exists, reusing it`);
  }
  const targetId = target?.id ?? "(new)";

  // 2) Move the variants, naming each one's colour.
  let moved = 0;
  for (const s of SOURCES) {
    for (const v of bySlug.get(s.slug)!.product_variants) {
      const c = colourOf(v.sku)!;
      moved++;
      if (APPLY) {
        must(
          await sb
            .from("product_variants")
            .update({ product_id: targetId, color_ar: c.ar, color_en: c.en, color_hex: c.hex })
            .eq("id", v.id),
          `move ${v.sku}`,
        );
      }
    }
  }
  console.log(`move ${moved} variants`);

  // 3) Singles for a set-only colour.
  const have = new Set([
    ...(target?.product_variants ?? []).map((v) => v.sku),
    ...SOURCES.flatMap((s) => bySlug.get(s.slug)!.product_variants.map((v) => v.sku)),
  ]);
  const toAdd = COLOURS.flatMap((c) =>
    (c.addSingles ?? []).flatMap((price, i) => {
      const inches = SIZES[i];
      const sku = `${c.set}-S${inches}`;
      if (have.has(sku)) return [];
      return [{
        product_id: targetId,
        sku,
        is_set: false,
        color_ar: c.ar,
        color_en: c.en,
        color_hex: c.hex,
        size_inches: inches,
        size_label_ar: LABELS[inches],
        price_override: price,
        stock_qty: 999,
      }];
    }),
  );
  for (const a of toAdd) console.log(`add ${a.sku} ${a.color_en} ${a.size_inches}" ${a.price_override}`);
  if (APPLY && toAdd.length) must(await sb.from("product_variants").insert(toAdd), "add singles");

  // 4) Positions: colour order, then set, 20, 24, 28 — reusing the variants'
  //    own position values so nothing collides with other products.
  if (APPLY) {
    const vs = must(await sb.from("product_variants").select("id, sku, size_inches, position").eq("product_id", targetId), "reread") as Variant[];
    const rank = (v: Variant) => COLOURS.indexOf(colourOf(v.sku)!) * 10 + (v.size_inches == null ? 0 : SIZES.indexOf(v.size_inches as 20) + 1);
    const ordered = [...vs].sort((a, b) => rank(a) - rank(b));
    const values = vs.map((v) => v.position).sort((a, b) => a - b);
    for (const [i, v] of ordered.entries()) {
      if (v.position !== values[i]) must(await sb.from("product_variants").update({ position: values[i] }).eq("id", v.id), `position ${v.sku}`);
    }
    console.log(`ordered ${vs.length} variants`);
  }

  // 5) Switch the old products off.
  for (const s of SOURCES) {
    const p = bySlug.get(s.slug)!;
    if (p.is_active === false && p.show_in_store === false) continue;
    console.log(`switch off ${s.slug}`);
    if (APPLY) must(await sb.from("products").update({ is_active: false, show_in_store: false }).eq("id", p.id), `off ${s.slug}`);
  }
  console.log(APPLY ? "APPLIED" : "dry run");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
