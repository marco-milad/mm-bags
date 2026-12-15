/* eslint-disable no-console */
/**
 * Sells each suitcase of a luggage set on its own (owner, 2026-12-15: the
 * supplier sells every model by the piece, "طبق وبعدين هنبقي نراجع الاسعار
 * كلها"). Same shape as bs-milano-silicone-new: next to each colour's set,
 * the small, medium and large case, each its own variant.
 *
 * Prices follow the Milano silicone singles' share of its 3-piece set
 * (999 / 1450 / 1750 of 3450): small 29%, medium 42%, large 50.7% of that
 * colour's set price, rounded to the nearest 25 EGP. A 3750 set gives
 * 1100 / 1575 / 1900, the AirPlane / ET prices. Placeholder until the full
 * travel-bag price review the owner asked for.
 *
 * Sizes come from luggageFacts (the copy / dimensions), so they match the
 * product page's size table. Extra pieces (travel case, the 5-piece set's
 * small bags) stay set-only. Singles append after the sets (migration 0034
 * `position`), so colour n keeps photo n and the set stays the default.
 *
 * Also: a set with no label gets "طقم N قطع" (an unlabeled set is not a
 * picker option, so once sizes exist it could not be chosen), and the copy
 * gains one sentence saying any case can be bought alone.
 *
 * Exception (owner, same day): the travel-sets line prices its cases like
 * the standalone cases of that line in travel-bags (STANDALONE below), not
 * as a share of the set.
 *
 * Idempotent: SKUs that exist are skipped, copy that already says
 * "لوحدها" is left alone. --reprice also sets existing singles to the price
 * this script gives them (it overwrites a price edited in the admin).
 *
 *   node -e "require('esbuild').buildSync({entryPoints:['scripts/add-single-pieces.ts'],bundle:true,platform:'node',format:'cjs',external:['@supabase/supabase-js'],outfile:'<tmp>/singles.cjs'})"
 *   NODE_PATH=node_modules node <tmp>/singles.cjs [--dry-run] [--reprice]
 */
import { createClient } from "@supabase/supabase-js";
import { luggageFacts, pieceCount } from "../lib/product/luggage";
import { variantOptions } from "../lib/product/variant-selection";

const DRY = process.argv.includes("--dry-run");
const REPRICE = process.argv.includes("--reprice");
process.loadEnvFile(".env.local");
const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!URL_ || !KEY) throw new Error("Missing Supabase env vars (.env.local)");
const sb = createClient(URL_, KEY, { auth: { persistSession: false } });

const STOCK = 999;
const SHARES = [0.29, 0.42, 0.507] as const;
const NAMES = ["الشنطة الصغيرة", "الشنطة الوسط", "الشنطة الكبيرة"] as const;

/** Sets-only travel models, owner-approved 2026-12-15. Two-piece sets are
 *  left out (a 2-piece set is already "one or two"). */
const SLUGS = [
  "bs-milano-302",
  "bs-milano-189",
  "bs-milano-classic",
  "bs-050-4-piece-luggage-set",
  "bs-001-3-piece-luggage-set",
  "lv-3-piece-set",
  "travel-set-pink-light",
  "travel-set-silver",
  "travel-set-black",
  "travel-set-gray",
  "travel-set-beige",
  "travel-set-pink",
  "travel-set-kashmir",
  "travel-set-blue-ocean",
  "travel-set-silver-elite",
  "travel-set-pistachio",
  "travel-set-black-premium",
  "travel-set-silver-classic",
];

const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";
const ar = (n: number) => String(n).replace(/\d/g, (d) => AR_DIGITS[Number(d)]);
const round25 = (x: number) => Math.round(x / 25) * 25;
export const singlePrices = (setPrice: number) => SHARES.map((s) => round25(setPrice * s));

/** Standalone cases in travel-bags (small / medium / large): every colour is
 *  1150 / 1499 / 1999 except black-onyx-luggage, 1250 / 1650 / 2250. The
 *  travel-sets singles follow the same colour's standalone price. */
const STANDALONE = [1150, 1499, 1999] as const;
const STANDALONE_BLACK = [1250, 1650, 2250] as const;
const priceFor = (slug: string, setPrice: number): readonly number[] =>
  slug.startsWith("travel-set-black")
    ? STANDALONE_BLACK
    : slug.startsWith("travel-set-")
      ? STANDALONE
      : singlePrices(setPrice);

type Variant = {
  id: string;
  sku: string | null;
  color_hex: string | null;
  color_ar: string | null;
  color_en: string | null;
  size_inches: number | null;
  size_label_ar: string | null;
  is_set: boolean;
  price_override: number | null;
  position: number;
};

function withSentence(text: string | null, sentence: string, before: RegExp): string | null {
  if (!text) return text;
  const m = text.match(before);
  if (!m || m.index === undefined) return `${text.trimEnd()} ${sentence}`;
  return `${text.slice(0, m.index)}${sentence} ${text.slice(m.index)}`;
}

async function main() {
  const { data: cols, error: cErr } = await sb.from("collections").select("id, slug");
  if (cErr) throw cErr;
  const colSlug = new Map(cols.map((c) => [c.id, c.slug]));
  const { data: products, error } = await sb
    .from("products")
    .select(
      "id, slug, name_ar, name_en, description_ar, description_en, dimensions, base_price, sale_price, collection_id, " +
        "product_variants(id, sku, color_hex, color_ar, color_en, size_inches, size_label_ar, is_set, price_override, position)",
    )
    .in("slug", SLUGS);
  if (error) throw error;
  const rows = products as unknown as Array<{
    id: string; slug: string; name_ar: string; name_en: string;
    description_ar: string | null; description_en: string | null; dimensions: string | null;
    base_price: number; sale_price: number | null; collection_id: string | null;
    product_variants: Variant[];
  }>;
  const missingSlugs = SLUGS.filter((s) => !rows.some((p) => p.slug === s));
  if (missingSlugs.length) throw new Error(`not found: ${missingSlugs.join(", ")}`);

  const { data: allSkus, error: sErr } = await sb.from("product_variants").select("sku");
  if (sErr) throw sErr;
  const taken = new Set(allSkus.map((v) => v.sku));

  let added = 0;
  for (const slug of SLUGS) {
    const p = rows.find((x) => x.slug === slug)!;
    const vs = [...p.product_variants].sort((a, b) => a.position - b.position);
    const collectionSlug = colSlug.get(p.collection_id ?? "") ?? null;
    const facts = luggageFacts({ ...p, collectionSlug, product_variants: vs });
    const sizes = facts?.sizes.map((s) => s.inches) ?? [];
    // "mixed" once this has run: the existing SKUs are then skipped.
    if (!facts || facts.kind === "single" || sizes.length !== 3) {
      throw new Error(`${slug}: expected a set with 3 sizes, got ${JSON.stringify({ kind: facts?.kind, sizes })}`);
    }
    const sets = vs.filter((v) => v.size_inches == null);
    const pieces = (v: Variant) => pieceCount(v.size_label_ar) ?? facts.setPieces[0] ?? 3;

    // One group per colour the shopper can pick. Variants without a hex have
    // no swatch, so they only count when the product has no colours at all
    // (then the first one is the product's only reachable set).
    const hasHex = sets.some((v) => v.color_hex);
    const groups = new Map<string, Variant>();
    for (const v of sets) {
      if (hasHex && !v.color_hex) continue;
      const key = v.color_hex ?? "none";
      const cur = groups.get(key);
      // Price singles off the smallest set of the colour (3 pieces when a
      // 5-piece set sits next to it).
      if (!cur || pieces(v) < pieces(cur)) groups.set(key, v);
    }

    const effective = (v: Variant) => v.price_override ?? p.sale_price ?? p.base_price;
    const toAdd: Array<Omit<Variant, "id" | "position"> & { product_id: string; stock_qty: number }> = [];
    const toReprice: Array<{ id: string; price: number }> = [];
    console.log(`\n${slug}: sizes ${sizes.join("/")}, ${groups.size} colour(s)`);
    for (const base of groups.values()) {
      const prices = priceFor(slug, effective(base));
      const colour = base.color_hex
        ? { color_hex: base.color_hex, color_ar: base.color_ar, color_en: base.color_en }
        : { color_hex: null, color_ar: null, color_en: null };
      const stem = base.sku ?? `${slug.toUpperCase()}`;
      const line: string[] = [];
      sizes.forEach((inches, i) => {
        const sku = `${stem}-S${inches}`;
        const existing = vs.find((v) => v.sku === sku);
        if (existing) {
          if (REPRICE && existing.price_override !== prices[i]) {
            toReprice.push({ id: existing.id, price: prices[i] });
            line.push(`${inches}" ${existing.price_override} → ${prices[i]}`);
          }
          return;
        }
        if (taken.has(sku)) throw new Error(`${slug}: SKU ${sku} already used by another product`);
        toAdd.push({
          product_id: p.id,
          ...colour,
          size_inches: inches,
          size_label_ar: `${NAMES[i]} ${ar(inches)}`,
          is_set: false,
          price_override: prices[i],
          stock_qty: STOCK,
          sku,
        });
        line.push(`${inches}" ${prices[i]}`);
      });
      console.log(`   ${(base.color_en ?? "(no colour)").padEnd(16)} set ${effective(base)} → ${line.join(" · ") || "already has singles"}`);
    }

    const unlabeled = sets.filter((v) => !v.size_label_ar?.trim());
    const setLabel = `طقم ${ar(facts.setPieces[0] ?? 3)} قطع`;
    if (unlabeled.length) console.log(`   label ${unlabeled.length} unlabeled set(s) "${setLabel}"`);

    const list = sizes.map(ar).join(" أو ");
    const extrasOnlyInSet = facts.extras || sets.some((v) => pieces(v) > 3);
    const sentenceAr = extrasOnlyInSet
      ? `تقدر تاخد الطقم كامل، أو أي شنطة سفر لوحدها (${list} بوصة).`
      : `تقدر تاخد الطقم كامل، أو أي شنطة لوحدها (${list} بوصة) لو محتاج قطعة أو اتنين بس.`;
    const sentenceEn = `Take the full set, or any suitcase on its own (${sizes.join(", ").replace(/, (\d+)$/, " or $1")} inch).`;
    const copy = p.description_ar?.includes("لوحدها")
      ? null
      : {
          description_ar: withSentence(p.description_ar, sentenceAr, /الدفع عند الاستلام/),
          description_en: withSentence(p.description_en, sentenceEn, /Cash on delivery/),
        };
    if (copy) console.log(`   copy + "${sentenceAr}"`);

    // Check what the product page will make of it before writing.
    const after = [
      ...vs.map((v) => (unlabeled.includes(v) ? { ...v, size_label_ar: setLabel } : v)),
      ...toAdd,
    ];
    const factsAfter = luggageFacts({ ...p, ...(copy ?? {}), collectionSlug, product_variants: after });
    const options = variantOptions(after).map((o) => o.key);
    if (
      factsAfter?.kind !== "mixed" ||
      factsAfter.sizes.map((s) => s.inches).join() !== sizes.join() ||
      !sizes.every((n) => options.includes(`in:${n}`)) ||
      !options.some((k) => k.startsWith("lbl:طقم"))
    ) {
      throw new Error(`${slug}: page would read ${JSON.stringify({ kind: factsAfter?.kind, options })}`);
    }

    if (DRY) continue;
    if (unlabeled.length) {
      const { error: lErr } = await sb
        .from("product_variants")
        .update({ size_label_ar: setLabel })
        .in("id", unlabeled.map((v) => v.id));
      if (lErr) throw new Error(`${slug} labels: ${lErr.message}`);
    }
    for (const r of toReprice) {
      const { error: rErr } = await sb.from("product_variants").update({ price_override: r.price }).eq("id", r.id);
      if (rErr) throw new Error(`${slug} reprice: ${rErr.message}`);
    }
    if (toAdd.length) {
      const { error: iErr } = await sb.from("product_variants").insert(toAdd);
      if (iErr) throw new Error(`${slug} singles: ${iErr.message}`);
      added += toAdd.length;
    }
    if (copy) {
      const { error: uErr } = await sb.from("products").update(copy).eq("id", p.id);
      if (uErr) throw new Error(`${slug} copy: ${uErr.message}`);
    }
    console.log("   ✓ done");
  }
  console.log(DRY ? "\nDRY RUN: nothing written." : `\nDone: ${added} single pieces added.`);
}

main().catch((e) => {
  console.error("\nFATAL:", e);
  process.exit(1);
});
