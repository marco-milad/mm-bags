import "server-only";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { buildSearchBlob, searchBlobExtras } from "@/lib/analytics/text";

type BlobProductRow = {
  name_ar: string | null;
  name_en: string | null;
  slug: string | null;
  tags: string[] | null;
  search_keywords: string[] | null;
  material_type: string | null;
  material_ar: string | null;
  material_en: string | null;
  collection_id: string | null;
};

type BlobCollectionRow = { name_ar: string | null; name_en: string | null; parent_slug: string | null };

/**
 * Rebuilds products.search_blob from the product row, its variants (colours,
 * size labels) and its collection + parent category. Called after a product
 * or variant save, since the blob now carries words from both tables.
 *
 * Never throws: a failed refresh leaves the previous blob in place (the
 * product stays findable by its name), and the save itself already succeeded.
 */
export async function refreshSearchBlob(productId: string): Promise<void> {
  try {
    const admin = getSupabaseAdminClient();
    const { data: product } = await admin
      .from("products")
      .select("name_ar, name_en, slug, tags, search_keywords, material_type, material_ar, material_en, collection_id")
      .eq("id", productId)
      .maybeSingle<BlobProductRow>();
    if (!product) return;

    const [{ data: variants }, collection] = await Promise.all([
      admin.from("product_variants").select("color_ar, color_en, size_label_ar").eq("product_id", productId),
      product.collection_id
        ? admin
            .from("collections")
            .select("name_ar, name_en, parent_slug")
            .eq("id", product.collection_id)
            .maybeSingle<BlobCollectionRow>()
            .then((r) => r.data)
        : Promise.resolve(null),
    ]);
    const parent = collection?.parent_slug
      ? (
          await admin
            .from("collections")
            .select("name_ar, name_en, parent_slug")
            .eq("slug", collection.parent_slug)
            .maybeSingle<BlobCollectionRow>()
        ).data
      : null;

    const blob = buildSearchBlob({
      ...product,
      extra_words: searchBlobExtras({
        collection,
        parent,
        material: [product.material_type, product.material_ar, product.material_en],
        variants: variants ?? [],
      }),
    });
    const { error } = await admin
      .from("products")
      // eslint-disable-next-line @typescript-eslint/no-explicit-any -- generated
      // types predate migration 0020 (products.search_blob).
      .update({ search_blob: blob } as any)
      .eq("id", productId);
    if (error) console.warn("[search] blob refresh failed", productId, error.message);
  } catch (e) {
    console.warn("[search] blob refresh failed", productId, e);
  }
}
