/**
 * States every suitcase's shell material exactly (owner, 2026-12-17): the
 * owner's list of PP silicone models, ABS for the rest of the luggage. It
 * sets material_type ("PP Silicone" / "ABS", the filter and chip value) and
 * material_ar/en (the wording on the product page), and rewrites the
 * material words in each description, which said "silicone", "fiber" or
 * "90% silicone / 10% fiber" without naming PP or ABS — on ABS models too.
 *
 * Not touched: the packing cubes (nylon). A merged product gets its material from merge-travel-sets.
 *
 * Dry run by default (prints every text change); --apply writes. Re-running
 * is a no-op: the rewrites skip text that already names PP or ABS.
 *
 *   node -e "require('esbuild').buildSync({entryPoints:['scripts/set-luggage-materials.ts'],bundle:true,platform:'node',format:'cjs',external:['@supabase/supabase-js'],outfile:'<tmp>/materials.cjs'})"
 *   NODE_PATH=node_modules node <tmp>/materials.cjs [--apply]
 */
import { createClient } from "@supabase/supabase-js";

process.loadEnvFile(".env.local");
const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!URL_ || !KEY) throw new Error("Missing Supabase env vars (.env.local)");
const sb = createClient(URL_, KEY, { auth: { persistSession: false } });
const APPLY = process.argv.includes("--apply");

export const PP = {
  type: "PP Silicone",
  ar: "PP سيليكون (بولي بروبيلين)",
  en: "PP silicone (polypropylene)",
} as const;
/** ABS is sold in Egypt as "فايبر" (owner, 2026-12-17). */
export const ABS = { type: "ABS", ar: "ABS فايبر", en: "ABS" } as const;

/** The owner's PP silicone list, 2026-12-17. */
const PP_SLUGS = [
  "bs-milano-classic",
  "bs-milano-308",
  "bs-milano-302",
  "bs-milano-309",
  "two-piece-pistachio-26-22",
  "two-piece-30-22",
  "pistachio-luggage",
  "pink-luggage",
  "black-onyx-luggage",
  "blue-ocean-luggage",
  "gray-luggage",
  "rose-gold-luggage",
  "travel-set-pistachio",
  "travel-set-gray",
  "travel-set-pink",
  "travel-set-black-premium",
  "travel-set-blue-ocean",
  "travel-set-pink-light",
  "mauve-luggage",
  "bs-050-4-piece-luggage-set",
  "bs-001-3-piece-luggage-set",
  "bs-milano-silicone-new",
  "bs-milano-310",
  "airplane-flower-4-piece-luggage-set",
  "airplane-journey-3-piece-luggage-set",
  "et-egyptian-traveller-3-piece-luggage-set",
  "travel-case-makeup-organizer", // owner, 2026-12-17
];

/** "The rest of the models are ABS" (owner, 2026-12-17). */
const ABS_SLUGS = [
  "bs-milano-189",
  "ck-3-piece-set",
  "ck-luggage",
  "lv-3-piece-set",
  "beige-luggage",
  "classic-piece-luggage",
  "travel-set-beige",
  "travel-set-black",
  "travel-set-kashmir",
  "travel-set-silver",
  "travel-set-silver-classic",
  "travel-set-silver-elite",
  "two-piece-24-28",
  "two-piece-28-20",
];

/** Text that already names the material is left as is (re-runs). */
const NAMES_IT = /\bPP\b|\bABS\b/;

// "خامة سيليكون" / "Silicone shell" first: on "Milano silicone" the first
// "silicone" is the model's name, not its material.
export function ppAr(t: string): string {
  if (NAMES_IT.test(t)) return t;
  if (t.includes("خامة سيليكون")) return t.replace("خامة سيليكون", "خامة PP سيليكون");
  if (t.includes("فايبر")) return t.replace("فايبر", "PP سيليكون");
  return t.replace("سيليكون", "PP سيليكون");
}
export function ppEn(t: string): string {
  if (NAMES_IT.test(t)) return t;
  if (/Silicone shell/.test(t)) return t.replace("Silicone shell", "PP silicone shell");
  if (/fib(er|re)/i.test(t)) return t.replace(/High-quality fib(?:er|re)/i, "High-quality PP silicone");
  return t.replace(/\bsilicone\b/i, "PP silicone");
}
export function absAr(t: string): string {
  if (t.includes("ABS فايبر")) return t;
  if (/\bABS\b/.test(t)) return t.replace("ABS", "ABS فايبر"); // first pass said "ABS" alone
  if (/\bPP\b/.test(t)) return t;
  return t
    .replace("سيليكون ٩٠٪ مع ألياف ١٠٪", "ABS فايبر")
    .replace("٩٠٪ سيليكون و١٠٪ ألياف", "ABS فايبر")
    .replace("فايبر", "ABS فايبر")
    .replace("سيليكون", "ABS فايبر");
}
export function absEn(t: string): string {
  if (NAMES_IT.test(t)) return t;
  return t
    .replace(/90% silicone \/ 10% fib(?:er|re)/i, "ABS")
    .replace(/high-quality fib(?:er|re) material/i, "high-quality ABS")
    .replace(/\bsilicone\b/i, "ABS");
}

type Row = {
  id: string;
  slug: string;
  material_type: string | null;
  material_ar: string | null;
  material_en: string | null;
  description_ar: string | null;
  description_en: string | null;
  search_keywords: string[] | null;
};

async function main() {
  const slugs = [...PP_SLUGS, ...ABS_SLUGS];
  const { data, error } = await sb
    .from("products")
    .select("id, slug, material_type, material_ar, material_en, description_ar, description_en, search_keywords")
    .in("slug", slugs);
  if (error) throw error;
  const rows = (data ?? []) as Row[];
  const missing = slugs.filter((s) => !rows.some((r) => r.slug === s));
  if (missing.length) throw new Error(`missing products: ${missing.join(", ")}`);

  let changed = 0;
  for (const slug of slugs) {
    const p = rows.find((r) => r.slug === slug)!;
    const isPP = PP_SLUGS.includes(slug);
    const m = isPP ? PP : ABS;
    const next = {
      material_type: m.type,
      material_ar: m.ar,
      material_en: m.en,
      description_ar: p.description_ar && (isPP ? ppAr : absAr)(p.description_ar),
      description_en: p.description_en && (isPP ? ppEn : absEn)(p.description_en),
      search_keywords: (p.search_keywords ?? []).map((k) =>
        k === "شنط سفر فايبر" ? "شنط سفر سيليكون PP" : k,
      ),
    };
    const diff = (Object.keys(next) as (keyof typeof next)[]).filter(
      (k) => JSON.stringify(next[k]) !== JSON.stringify(p[k]),
    );
    if (!diff.length) continue;
    changed++;
    console.log(`\n== ${slug} → ${m.type}`);
    for (const k of diff) {
      if (k === "description_ar" || k === "description_en") {
        // Only the sentence that changed.
        const before = String(p[k]).split(/(?<=[.،؛])\s/);
        const after = String(next[k]).split(/(?<=[.،؛])\s/);
        after.forEach((s, i) => s !== before[i] && console.log(`  ${k}: ${before[i]}\n        → ${s}`));
      } else {
        console.log(`  ${k}: ${JSON.stringify(p[k])} → ${JSON.stringify(next[k])}`);
      }
    }
    if (APPLY) {
      const { error: e } = await sb.from("products").update(next).eq("id", p.id);
      if (e) throw new Error(`${slug}: ${e.message}`);
    }
  }
  console.log(`\n${changed} products ${APPLY ? "updated" : "would change (dry run)"}.`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
