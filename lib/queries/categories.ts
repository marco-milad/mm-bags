import "server-only";

import { cache } from "react";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabasePublicClient } from "@/lib/supabase/public";
import { categoryImage } from "@/lib/categories-config";
import type { Collection } from "@/lib/supabase/types";
import { virtualCollectionRow, type VirtualCollection } from "@/lib/catalog/virtual-collections";

export type TopLevelCategory = Collection & {
  productCount: number;
  /**
   * First active product's first image across the collection's full scope
   * (parent + child collections), picked in sort_order. Falls back to the
   * Unsplash placeholder from `categoryImage(slug)` when no products exist.
   */
  coverImage: string;
  /**
   * Lowest effective price (sale_price ?? base_price) across the
   * collection's full scope (parent + child collections), used by the
   * homepage collection card's "from X EGP" hint. `null` when no active
   * products live in this scope. Variant-level price_override is NOT
   * consulted — it's rare and inspecting it would double the query cost.
   */
  minPrice: number | null;
};

/**
 * All top-level collections (parent_slug IS NULL) with a product count
 * that aggregates direct + descendant products, and a cover image pulled
 * dynamically from the first active product in the collection's scope.
 * A parent like "travel-bags" sums and samples across
 * milano-series + calvin-klein + travel-accessories.
 */
// The [locale] layout fetches this on every page, and /catalog, /categories
// and the homepage each ask for it again inside the same render. cache()
// collapses those to one execution per request, so the two Supabase
// round-trips inside it run once instead of twice.
export const getTopLevelCategoriesWithCounts = cache(async (): Promise<TopLevelCategory[]> => {
  // Cookie-free: the [locale] layout calls this on every page, and reading
  // cookies() here would opt the entire site into dynamic rendering. The
  // rows are identical either way (role-independent RLS).
  const supabase = getSupabasePublicClient();

  const { data: collections } = await supabase
    .from("collections")
    .select("*")
    .eq("is_active", true)
    .order("sort_order", { ascending: true });

  if (!collections) return [];

  // One round-trip pulls every active product's collection + first image +
  // order + price fields. We use the same payload for counts, cover-image
  // lookup, and per-collection minPrice (min of sale_price ?? base_price).
  // `images->>0` returns only the first image instead of the whole array:
  // this runs on every page view, and it cut the payload ~66% (63 KB → 21 KB),
  // which matters for Supabase Free egress.
  const { data: rawRows } = await supabase
    .from("products")
    .select("collection_id, cover:images->>0, sort_order, base_price, sale_price")
    .eq("is_active", true)
    .order("sort_order", { ascending: true });
  const productRows = (rawRows ?? []) as unknown as Array<{
    collection_id: string | null;
    cover: string | null;
    sort_order: number | null;
    base_price: number | null;
    sale_price: number | null;
  }>;

  const directCounts = new Map<string, number>();
  const firstImageByCollection = new Map<string, string>();
  const directMinPrice = new Map<string, number>();
  for (const row of productRows) {
    if (!row.collection_id) continue;
    directCounts.set(row.collection_id, (directCounts.get(row.collection_id) ?? 0) + 1);
    if (
      !firstImageByCollection.has(row.collection_id) &&
      typeof row.cover === "string" &&
      row.cover.length > 0
    ) {
      firstImageByCollection.set(row.collection_id, row.cover);
    }
    // Effective price = sale_price when set, else base_price. Guard
    // against non-numeric rows (nullable columns per schema).
    const eff =
      typeof row.sale_price === "number" && row.sale_price > 0
        ? row.sale_price
        : typeof row.base_price === "number" && row.base_price > 0
          ? row.base_price
          : null;
    if (eff !== null) {
      const current = directMinPrice.get(row.collection_id);
      if (current === undefined || eff < current) {
        directMinPrice.set(row.collection_id, eff);
      }
    }
  }

  const childrenByParent = new Map<string, Collection[]>();
  for (const c of collections) {
    if (c.parent_slug) {
      const arr = childrenByParent.get(c.parent_slug) ?? [];
      arr.push(c);
      childrenByParent.set(c.parent_slug, arr);
    }
  }

  return collections
    .filter((c) => c.parent_slug === null)
    .map((c) => {
      const direct = directCounts.get(c.id) ?? 0;
      const children = childrenByParent.get(c.slug) ?? [];
      const childTotal = children.reduce(
        (sum, child) => sum + (directCounts.get(child.id) ?? 0),
        0,
      );

      // Cover image: prefer the parent's own first product, otherwise walk
      // children in sort_order. Children come from `collections` which was
      // already sorted, so iteration order is correct.
      let coverImage = firstImageByCollection.get(c.id);
      if (!coverImage) {
        for (const child of children) {
          const childImage = firstImageByCollection.get(child.id);
          if (childImage) {
            coverImage = childImage;
            break;
          }
        }
      }

      // minPrice: min of the parent's own direct minPrice and each
      // child's directMinPrice. Undefined when no priced product exists
      // anywhere in the scope — the card just hides the "من X" chip.
      let minPrice: number | null = null;
      const parentMin = directMinPrice.get(c.id);
      if (parentMin !== undefined) minPrice = parentMin;
      for (const child of children) {
        const childMin = directMinPrice.get(child.id);
        if (childMin !== undefined && (minPrice === null || childMin < minPrice)) {
          minPrice = childMin;
        }
      }

      return {
        ...c,
        productCount: direct + childTotal,
        coverImage: coverImage ?? categoryImage(c.slug),
        minPrice,
      };
    });
});

export async function getSubCollections(parentSlug: string): Promise<Collection[]> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("collections")
    .select("*")
    .eq("parent_slug", parentSlug)
    .eq("is_active", true)
    .order("sort_order", { ascending: true });
  return data ?? [];
}

export type CollectionScope = {
  collection: Collection;
  collectionIds: string[]; // IDs to query products from (parent: itself + children; leaf: just itself)
  subCollections: Collection[]; // present only when collection is a parent
  /** Virtual collections only: the material bucket every listed product must be in. */
  materialBucket?: string;
};

/**
 * Resolve a slug to its full product scope. For a parent collection,
 * returns the parent ID PLUS all child collection IDs so /catalog/travel-bags
 * shows products from milano + calvin-klein + travel-accessories.
 */
export async function resolveCollectionScope(
  slug: string,
): Promise<CollectionScope | null> {
  const supabase = await createSupabaseServerClient();
  const { data: collection } = await supabase
    .from("collections")
    .select("*")
    .eq("slug", slug)
    .eq("is_active", true)
    .maybeSingle();

  if (!collection) return null;

  const subs = await getSubCollections(collection.slug);
  const ids = [collection.id, ...subs.map((c) => c.id)];

  return { collection, collectionIds: ids, subCollections: subs };
}

/**
 * The scope of a virtual collection (lib/catalog/virtual-collections.ts):
 * its parent's scope minus the excluded sub-collections, shown as the
 * virtual row. The caller still keeps only products in `materialBucket`.
 * Null when the parent is missing or hidden.
 */
export async function resolveVirtualScope(
  v: VirtualCollection,
): Promise<CollectionScope | null> {
  const parent = await resolveCollectionScope(v.parentSlug);
  if (!parent) return null;
  const excluded = new Set(
    parent.subCollections.filter((c) => v.excludeSubSlugs.includes(c.slug)).map((c) => c.id),
  );
  return {
    collection: virtualCollectionRow(v),
    collectionIds: parent.collectionIds.filter((id) => !excluded.has(id)),
    subCollections: [],
    materialBucket: v.materialBucket,
  };
}
