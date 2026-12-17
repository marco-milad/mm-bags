/**
 * Every suitcase we sell has a combination lock, an expansion zipper and
 * double 360° wheels (owner, 2026-12-17). Puts that in the product fields and
 * in both descriptions, for the suitcases already on the store and for the
 * hidden drafts added the same day.
 *
 * Left alone: packing cubes and the makeup travel case (not suitcases), the
 * old travel-sets that were merged and have no variants, and "TSA Lock" where
 * the admin already says so (it is a combination lock).
 *
 * Dry run by default; `--apply` writes, and saves the old values first to the
 * path given with `--backup=<file>`. Re-running changes nothing.
 */
import { writeFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { luggageFacts } from "../lib/product/luggage";

const APPLY = process.argv.includes("--apply");
const BACKUP = process.argv.find((a) => a.startsWith("--backup="))?.slice(9);
if (APPLY && !BACKUP) throw new Error("--apply needs --backup=<file>");
process.loadEnvFile(".env.local");
const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false },
});

const NOT_SUITCASES = new Set(["packing-cubes-6-piece-set", "travel-case-makeup-organizer"]);

/** Adds `sentence` after the sentence that mentions the wheels. */
function afterWheels(text: string, wheels: RegExp, sentence: string): string {
  const at = text.search(wheels);
  const stop = at < 0 ? -1 : text.slice(at).search(/\.(\s|$)/);
  if (stop < 0) return `${text.trim()} ${sentence}`;
  const cut = at + stop + 1;
  return `${text.slice(0, cut)} ${sentence}${text.slice(cut)}`;
}

function arabic(text: string, isSet: boolean): string {
  let t = text
    .replace(/عجلات دو[ّ]?ارة(?: مزدوجة)? (?:٣٦٠|360)\s?(?:°|درجة)/g, "عجلات مزدوجة ٣٦٠ درجة")
    .replace("قفل أرقام ثابت، وسوستة", "قفل رقمي ثابت، وسوستة")
    .replace("فيها قفل أرقام على الجنب.", "فيها قفل رقمي على الجنب، وسوستة توسيع بتزود المساحة.")
    .replace("قفل أرقام ٣ خانات مدمج، ومن جوه", "قفل رقمي ٣ خانات مدمج، وسوستة توسيع بتزود المساحة، ومن جوه")
    .replace("وفيها قفل أرقام مدمج.", "وفيها قفل رقمي مدمج وسوستة توسيع بتزود المساحة.");
  if (!/قفل/.test(t)) t = afterWheels(t, /عجلات/, `${isSet ? "كل شنطة " : ""}فيها قفل رقمي، وسوستة توسيع بتزود المساحة.`);
  return t;
}

function english(text: string, isSet: boolean): string {
  let t = text
    .replace(/360° smooth spinner wheels/g, "Smooth double 360° spinner wheels")
    .replace(/(?<!double |dual )360° spinner wheels/gi, (_, at: number, all: string) =>
      /(^|\.\s)$/.test(all.slice(0, at)) ? "Double 360° spinner wheels" : "double 360° spinner wheels")
    .replace("It has a combination lock on the side.", "It has a combination lock on the side and an expansion zipper for extra room.")
    .replace("A built-in 3-digit combination lock; fully", "A built-in 3-digit combination lock and an expansion zipper for extra room; fully")
    .replace("fixed top and side handles and a built-in combination lock.", "fixed top and side handles, a built-in combination lock and an expansion zipper for extra room.");
  if (!/lock/i.test(t)) t = afterWheels(t, /wheels/i, `${isSet ? "Every case" : "It"} has a combination lock and an expansion zipper for extra room.`);
  return t;
}

async function main() {
  const { data, error } = await sb
    .from("products")
    .select(
      "id, slug, name_ar, name_en, description_ar, description_en, dimensions, lock_type, wheel_type, is_expandable, is_active, collections!inner(slug, parent_slug), product_variants(size_inches, size_label_ar, is_set)",
    )
    .order("sort_order");
  if (error) throw error;
  type Row = (typeof data)[number] & { collections: { slug: string; parent_slug: string | null } };
  const rows = (data as unknown as Row[]).filter(
    (p) =>
      (p.collections.slug === "travel-bags" || p.collections.parent_slug === "travel-bags") &&
      !NOT_SUITCASES.has(p.slug) &&
      p.product_variants.length > 0,
  );

  const changes: { row: Row; patch: Record<string, unknown> }[] = [];
  for (const p of rows) {
    const isSet = p.collections.slug === "two-piece-sets" || p.product_variants.some((v) => v.is_set);
    const want = {
      lock_type: p.lock_type === "TSA Lock" ? "TSA Lock" : "Combination Lock",
      wheel_type: "Double 360° Spinner",
      is_expandable: true,
      description_ar: arabic(p.description_ar ?? "", isSet),
      description_en: english(p.description_en ?? "", isSet),
    };
    const missing = [
      !/قفل/.test(want.description_ar) && "ar lock",
      !/توسيع/.test(want.description_ar) && "ar expansion",
      !/مزدوجة/.test(want.description_ar) && "ar wheels",
      !/lock/i.test(want.description_en) && "en lock",
      !/expan/i.test(want.description_en) && "en expansion",
      !/double|dual/i.test(want.description_en) && "en wheels",
    ].filter(Boolean);
    if (missing.length) throw new Error(`${p.slug}: copy still lacks ${missing.join(", ")}`);
    // The size table and the set line are read out of this text.
    const facts = (description_ar: string | null) =>
      JSON.stringify(luggageFacts({ ...p, description_ar, collectionSlug: p.collections.slug }));
    if (facts(p.description_ar) !== facts(want.description_ar)) throw new Error(`${p.slug}: sizes would change`);

    const patch = Object.fromEntries(
      Object.entries(want).filter(([k, v]) => (p as unknown as Record<string, unknown>)[k] !== v),
    );
    if (!Object.keys(patch).length) continue;
    changes.push({ row: p, patch });
    console.log(`\n${p.slug}${p.is_active ? "" : " (hidden)"}: ${Object.keys(patch).join(", ")}`);
    if (patch.description_ar) console.log(`   ${patch.description_ar}`);
    if (patch.description_en) console.log(`   ${patch.description_en}`);
  }
  console.log(`\n${rows.length} suitcases, ${changes.length} to change`);
  if (!APPLY) return console.log("DRY RUN: nothing written.");

  writeFileSync(BACKUP!, JSON.stringify(changes.map((c) => c.row), null, 1), "utf8");
  for (const { row, patch } of changes) {
    const { error: uErr } = await sb.from("products").update(patch).eq("id", row.id);
    if (uErr) throw new Error(`${row.slug}: ${uErr.message}`);
  }
  console.log(`Done: ${changes.length} updated. Old values: ${BACKUP}`);
}

main().catch((e) => {
  console.error("FATAL:", e);
  process.exit(1);
});
