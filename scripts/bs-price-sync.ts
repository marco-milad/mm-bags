/**
 * Prices the BS luggage under the brand's own store, bsbags-eg.com (owner,
 * 2026-12-16, see lib/product/luggage-pricing.ts): sets 200 under, singles
 * 50 / 75 / 75 under, the travel-case bags 100 / 50 under. Each matched
 * variant also gets market_price = the BS price, which the product page
 * shows as "بيتباع في أماكن تانية بـ …" (the BS listing is the evidence;
 * --evidence saves it).
 *
 * Where BS has no price:
 *   - a colour BS doesn't list: the model's usual BS price for that option
 *     minus the same cut (so a re-run never cuts twice);
 *   - suitcases BS doesn't sell alone: the Milano share of the colour's new
 *     set price (singlePrices);
 *   - models BS doesn't list (OWNER_SET): the owner-approved set price, the
 *     singles as above or as another model's.
 * Calvin Klein and the LV set are left alone: ours come from elsewhere / a
 * different set size, the owner checks with the supplier first.
 *
 * Re-run it when BS changes prices: every target comes from BS (or a fixed
 * owner price), never from our current price, so a re-run is a no-op until
 * BS moves. A price edited in the admin for these products is overwritten.
 * Only rows that differ from the target are written. --from=<csv> (a
 * price-changes.csv from an earlier run) supplies the prices before that
 * run, for the report and for finding which variant the card price names
 * after an interrupted --apply.
 *
 *   node -e "require('esbuild').buildSync({entryPoints:['scripts/bs-price-sync.ts'],bundle:true,platform:'node',format:'cjs',external:['@supabase/supabase-js'],outfile:'<tmp>/bs-sync.cjs'})"
 *   NODE_PATH=node_modules node <tmp>/bs-sync.cjs [--bs=<products.json>] [--evidence=<dir>] [--from=<csv>] [--apply]
 */
import { createClient } from "@supabase/supabase-js";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { toLatinDigits } from "../lib/product/digits";
import {
  BS_SET_CUT,
  BS_SINGLE_CUTS,
  BS_SMALL_PIECE_CUT,
  BS_SMALL_SET_CUT,
  singlePrices,
  tidyPrice,
} from "../lib/product/luggage-pricing";

const args = process.argv.slice(2);
const APPLY = args.includes("--apply");
const BS_FILE = args.find((a) => a.startsWith("--bs="))?.slice(5);
const EVIDENCE = args.find((a) => a.startsWith("--evidence="))?.slice(11);
const FROM_FILE = args.find((a) => a.startsWith("--from="))?.slice(7);
/** sku → price before an earlier run (see --from). */
const FROM = new Map<string, number>(
  FROM_FILE
    ? readFileSync(FROM_FILE, "utf8")
        .replace(/^\uFEFF/, "")
        .trim()
        .split(/\r?\n/)
        .slice(1)
        .map((line) => line.split(","))
        .map((c) => [c[1], Number(c[4])] as [string, number])
    : [],
);

process.loadEnvFile(".env.local");
const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!URL_ || !KEY) throw new Error("Missing Supabase env vars (.env.local)");
const sb = createClient(URL_, KEY, { auth: { persistSession: false } });

/** BS handle → our product. */
const BS_MAP: Record<string, string> = {
  "bs-050": "bs-050-4-piece-luggage-set",
  "milano-silicone": "bs-milano-308",
  "bs001-new": "bs-001-3-piece-luggage-set",
  "travel-case": "travel-case-makeup-organizer",
  "milano-silicone-new": "bs-milano-silicone-new",
  milano: "bs-milano-309",
  "milano-189": "bs-milano-189",
  "untitled-may26_19-58": "bs-milano-classic",
  "buy-it-now": "bs-milano-310",
};
/** The small-bags product: its cuts are 100 / 50, not 200. */
const SMALL_BAGS = "travel-case-makeup-organizer";

/** Not on the BS store; set prices the owner approved 2026-12-16. */
const OWNER_SET: Record<string, { set: number; singlesLike?: string }> = {
  "bs-milano-302": { set: 3099, singlesLike: "bs-milano-310" },
  "airplane-journey-3-piece-luggage-set": { set: 3550 },
  "et-egyptian-traveller-3-piece-luggage-set": { set: 3550 },
  "airplane-flower-4-piece-luggage-set": { set: 3650 },
};

/** BS colour names that are a different word for one of ours. */
const COLOUR_ALIAS: Record<string, string> = { gold: "beige", burgundy: "red" };

type BsVariant = { title: string; price: string; available: boolean; [k: string]: unknown };
type BsProduct = { handle: string; title: string; options: { name: string }[]; variants: BsVariant[] };
type Variant = {
  id: string;
  sku: string | null;
  color_en: string | null;
  color_ar: string | null;
  size_inches: number | null;
  size_label_ar: string | null;
  price_override: number | null;
  market_price: number | null;
  position: number;
};
type Product = {
  id: string;
  slug: string;
  base_price: number;
  sale_price: number | null;
  product_variants: Variant[];
};

const colourKey = (c: unknown) =>
  String(c ?? "").toLowerCase().replace(/olive\s*green/, "green").replace(/^petroleum$/, "petroluem").trim();

/** set3 / set5 / 22 / large … for a BS option label. */
function bsOption(label: unknown): string {
  const s = toLatinDigits(String(label ?? ""));
  if (/5\s*ق/.test(s) || /=\s*\(?\s*5/.test(s)) return "set5";
  if (/طقم.*4\s*ق/.test(s)) return "set4";
  if (/2\s*قطع/.test(s)) return "set2";
  if (/طقم.*3\s*ق/.test(s)) return "set3";
  const m = s.match(/مقاس\s*(\d+)/);
  if (m) return m[1];
  if (/الكبيرة/.test(s)) return "large";
  if (/الصغيرة/.test(s)) return "small";
  return "set3";
}

function ourOption(v: Variant): string {
  if (v.size_inches != null) return String(v.size_inches);
  const s = toLatinDigits(v.size_label_ar ?? "");
  if (/قطعتين/.test(s)) return "set2";
  const m = s.match(/طقم\s*(\d)/);
  if (m) return `set${m[1]}`;
  if (/الكبيرة/.test(s)) return "large";
  if (/الصغيرة/.test(s)) return "small";
  return "set3";
}

const isSet = (o: string) => o.startsWith("set");
const isSingle = (o: string) => /^\d+$/.test(o);
const pieces = (o: string) => Number(o.slice(3));

async function loadBs(): Promise<BsProduct[]> {
  const raw = BS_FILE
    ? readFileSync(BS_FILE, "utf8")
    : await (await fetch("https://bsbags-eg.com/products.json?limit=250", { headers: { "user-agent": "Mozilla/5.0" } })).text();
  if (EVIDENCE) {
    mkdirSync(EVIDENCE, { recursive: true });
    writeFileSync(join(EVIDENCE, "bsbags-eg-products.json"), raw);
  }
  return (JSON.parse(raw) as { products: BsProduct[] }).products;
}

/** BS price per colour|option for one BS product. */
function bsPrices(p: BsProduct): Map<string, number> {
  const ci = p.options.findIndex((o) => /colou?r/i.test(o.name));
  const si = p.options.findIndex((o) => /size/i.test(o.name));
  const out = new Map<string, number>();
  for (const v of p.variants) {
    const c = colourKey(ci >= 0 ? v[`option${ci + 1}`] : "");
    const o = si >= 0 ? bsOption(v[`option${si + 1}`]) : "set3";
    out.set(`${c}|${o}`, Number(v.price));
  }
  return out;
}

type Change = { slug: string; sku: string | null; colour: string; option: string; from: number; to: number; bs: number | null };

async function main() {
  const bs = await loadBs();
  const slugs = [...Object.values(BS_MAP), ...Object.keys(OWNER_SET)];
  const { data, error } = await sb
    .from("products")
    .select("id, slug, base_price, sale_price, product_variants(id, sku, color_en, color_ar, size_inches, size_label_ar, price_override, market_price, position)")
    .in("slug", slugs);
  if (error) throw error;
  const products = data as unknown as Product[];
  for (const s of slugs) if (!products.some((p) => p.slug === s)) throw new Error(`product ${s} not found`);
  for (const h of Object.keys(BS_MAP)) if (!bs.some((p) => p.handle === h)) throw new Error(`BS product ${h} is gone from the store; check the mapping`);

  const changes: Change[] = [];
  const updates: { id: string; price_override: number; market_price: number | null }[] = [];
  const baseUpdates: { id: string; slug: string; from: number; to: number }[] = [];
  /** New single prices by size order, for OWNER_SET.singlesLike. */
  const newSingles = new Map<string, number[]>();

  // Products that others copy from first.
  const order = [...products].sort((a, b) => Number(!!OWNER_SET[a.slug]?.singlesLike) - Number(!!OWNER_SET[b.slug]?.singlesLike));
  for (const p of order) {
    if (p.sale_price != null) throw new Error(`${p.slug} has a sale price; handle it by hand`);
    const vs = [...p.product_variants].sort((a, b) => a.position - b.position);
    const handle = Object.keys(BS_MAP).find((h) => BS_MAP[h] === p.slug);
    const bsMap = handle ? bsPrices(bs.find((x) => x.handle === handle)!) : new Map<string, number>();
    const small = p.slug === SMALL_BAGS;
    const bsSingleSizes = [...new Set([...bsMap.keys()].map((k) => k.split("|")[1]).filter(isSingle))].map(Number).sort((a, b) => a - b);
    const ourSingleSizes = [...new Set(vs.map(ourOption).filter(isSingle))].map(Number).sort((a, b) => a - b);
    const current = (v: Variant) => v.price_override ?? p.sale_price ?? p.base_price;
    const priceOf = (v: Variant) => (v.sku != null ? FROM.get(v.sku) : undefined) ?? current(v);
    /** The most common BS price for an option: what a colour BS doesn't list follows. */
    const usualBs = (o: string) => {
      const counts = new Map<number, number>();
      for (const [k, price] of bsMap) if (k.split("|")[1] === o) counts.set(price, (counts.get(price) ?? 0) + 1);
      return [...counts].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0]?.[0] ?? null;
    };
    const bsFor = (v: Variant) => {
      const c = colourKey(v.color_en);
      const o = ourOption(v);
      const direct = bsMap.get(`${c}|${o}`);
      if (direct !== undefined) return direct;
      const alias = Object.keys(COLOUR_ALIAS).find((k) => COLOUR_ALIAS[k] === c);
      return alias ? bsMap.get(`${alias}|${o}`) ?? null : null;
    };

    const next = new Map<string, { to: number; bs: number | null }>();
    // 1. sets and the small bags' named pieces
    for (const v of vs) {
      const o = ourOption(v);
      if (isSingle(o)) continue;
      const owner = OWNER_SET[p.slug];
      if (owner) {
        if (isSet(o)) next.set(v.id, { to: owner.set, bs: null });
        continue;
      }
      const b = bsFor(v);
      const cut = isSet(o) ? (small ? BS_SMALL_SET_CUT : BS_SET_CUT) : BS_SMALL_PIECE_CUT;
      const ref = b ?? usualBs(o);
      if (ref === null) throw new Error(`${p.slug} ${v.sku}: BS has no ${o} price to follow`);
      next.set(v.id, { to: tidyPrice(ref - cut), bs: b });
    }
    // 2. suitcases sold alone
    const colourSet = (v: Variant) => {
      const sets = vs.filter((x) => x.color_en === v.color_en && isSet(ourOption(x)) && next.has(x.id));
      sets.sort((a, b) => pieces(ourOption(a)) - pieces(ourOption(b)));
      return sets[0] ? next.get(sets[0].id)!.to : null;
    };
    for (const v of vs) {
      const o = ourOption(v);
      if (!isSingle(o)) continue;
      const i = ourSingleSizes.indexOf(Number(o));
      const like = OWNER_SET[p.slug]?.singlesLike;
      if (like) {
        const prices = newSingles.get(like);
        if (!prices) throw new Error(`${p.slug}: singles of ${like} not priced yet`);
        next.set(v.id, { to: prices[i], bs: null });
        continue;
      }
      const b = bsFor(v);
      if (b !== null) {
        next.set(v.id, { to: tidyPrice(b - BS_SINGLE_CUTS[bsSingleSizes.indexOf(Number(o))]), bs: b });
      } else if (bsSingleSizes.length > 0) {
        const ref = usualBs(o);
        if (ref === null) throw new Error(`${p.slug} ${v.sku}: BS has no ${o}" price to follow`);
        next.set(v.id, { to: tidyPrice(ref - BS_SINGLE_CUTS[bsSingleSizes.indexOf(Number(o))]), bs: null });
      } else {
        const set = colourSet(v);
        if (set === null) throw new Error(`${p.slug} ${v.sku}: no set to price the single from`);
        next.set(v.id, { to: singlePrices(set)[i], bs: null });
      }
    }
    // The most common single price per size, for models that copy them.
    newSingles.set(
      p.slug,
      ourSingleSizes.map((n) => {
        const counts = new Map<number, number>();
        for (const v of vs) if (ourOption(v) === String(n)) counts.set(next.get(v.id)!.to, (counts.get(next.get(v.id)!.to) ?? 0) + 1);
        return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0;
      }),
    );

    for (const v of vs) {
      const n = next.get(v.id);
      if (!n) throw new Error(`${p.slug} ${v.sku}: no new price worked out`);
      const market = n.bs !== null && n.bs > n.to ? n.bs : null;
      if (v.price_override !== n.to || (v.market_price ?? null) !== market) {
        updates.push({ id: v.id, price_override: n.to, market_price: market });
      }
      if (n.to !== priceOf(v)) {
        changes.push({ slug: p.slug, sku: v.sku, colour: v.color_en ?? "-", option: ourOption(v), from: priceOf(v), to: n.to, bs: n.bs });
      }
    }
    // The card shows base_price: keep it on the same variant(s) it named.
    const named = vs.filter((v) => priceOf(v) === p.base_price);
    if (named.length) {
      const to = Math.min(...named.map((v) => next.get(v.id)!.to));
      if (to !== p.base_price) baseUpdates.push({ id: p.id, slug: p.slug, from: p.base_price, to });
    } else {
      console.log(`! ${p.slug}: base_price ${p.base_price} matches no variant, left as is`);
    }
  }

  // Report: per product, option → from → to (distinct).
  for (const slug of slugs) {
    const rows = changes.filter((c) => c.slug === slug);
    const groups = new Map<string, Set<string>>();
    for (const c of rows) {
      const k = `${c.option}: ${c.from} → ${c.to}${c.bs ? ` (BS ${c.bs})` : ""}`;
      if (!groups.has(k)) groups.set(k, new Set());
      groups.get(k)!.add(c.colour);
    }
    const base = baseUpdates.find((b) => b.slug === slug);
    console.log(`\n${slug}: ${rows.length} prices${base ? ` · card ${base.from} → ${base.to}` : ""}`);
    for (const [k, cols] of groups) console.log(`   ${k} · ${[...cols].join(", ")}`);
  }
  console.log(`\n${changes.length} prices change, ${baseUpdates.length} card prices; ${updates.length} variant rows differ from the target in the database.`);

  if (EVIDENCE) {
    const csv = ["slug,sku,colour,option,old_price,new_price,bs_price"]
      .concat(changes.map((c) => [c.slug, c.sku, c.colour, c.option, c.from, c.to, c.bs ?? ""].join(",")))
      .join("\n");
    writeFileSync(join(EVIDENCE, "price-changes.csv"), `﻿${csv}\n`);
  }
  if (!APPLY) return console.log("DRY RUN: nothing written (--apply writes).");

  // The connection to Supabase drops now and then; retry before giving up.
  const write = async (what: string, run: () => PromiseLike<{ error: { message: string } | null }>) => {
    for (let a = 0; ; a++) {
      try {
        const { error: e } = await run();
        if (!e) return;
        throw new Error(e.message);
      } catch (err) {
        if (a === 3) throw new Error(`${what}: ${(err as Error).message}`);
        await new Promise((r) => setTimeout(r, 800 * 2 ** a));
      }
    }
  };
  for (const u of updates) {
    await write(`variant ${u.id}`, () =>
      sb.from("product_variants").update({ price_override: u.price_override, market_price: u.market_price }).eq("id", u.id),
    );
  }
  for (const b of baseUpdates) {
    await write(`${b.slug} base_price`, () => sb.from("products").update({ base_price: b.to }).eq("id", b.id));
  }
  console.log(`Applied: ${updates.length} variants, ${baseUpdates.length} products.`);
}

main().catch((e) => {
  console.error("\nFATAL:", e);
  process.exit(1);
});
