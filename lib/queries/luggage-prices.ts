import "server-only";

import { cache } from "react";
import { getSupabasePublicClient } from "@/lib/supabase/public";
import { luggageFacts, type LuggageFacts } from "@/lib/product/luggage";
import { priceRange } from "@/lib/product/price-table";
import { LUGGAGE_COLLECTION_SLUGS } from "@/lib/product/size-specs";
import type { Product, ProductVariant } from "@/lib/supabase/types";

export type LuggagePriceRow = {
  slug: string;
  name_ar: string;
  name_en: string;
  facts: LuggageFacts;
  min: number;
  max: number;
  inStock: boolean;
};

type Row = Pick<
  Product,
  "slug" | "name_ar" | "name_en" | "description_ar" | "dimensions" | "base_price" | "sale_price"
> & {
  collections: { slug: string; parent_slug: string | null } | null;
  product_variants: Pick<
    ProductVariant,
    "size_inches" | "size_label_ar" | "is_set" | "stock_qty" | "price_override"
  >[];
};

/**
 * Every active suitcase and luggage set with its sizes and price range, in
 * the store's featured order; `collectionSlug` narrows it to one collection
 * (a parent also covers its children, like the product grid does).
 *
 * One query with only the columns the list needs. Cookie-free client, so a
 * static page (the price guide) can use it without turning dynamic; cache()
 * lets a page check for rows and the table render them on the same query.
 */
export const getLuggagePriceRows = cache(
  async (collectionSlug?: string): Promise<LuggagePriceRow[]> => {
    const supabase = getSupabasePublicClient();
    let query = supabase
      .from("products")
      .select(
        "slug, name_ar, name_en, description_ar, dimensions, base_price, sale_price, " +
          "collections!inner(slug, parent_slug), " +
          "product_variants(size_inches, size_label_ar, is_set, stock_qty, price_override)",
      )
      .eq("is_active", true)
      .in("collections.slug", [...LUGGAGE_COLLECTION_SLUGS]);
    if (collectionSlug) {
      // The slug comes from the URL; anything but a plain slug can't match.
      if (!/^[a-z0-9-]+$/.test(collectionSlug)) return [];
      query = query.or(`slug.eq.${collectionSlug},parent_slug.eq.${collectionSlug}`, {
        referencedTable: "collections",
      });
    }
    const { data, error } = await query
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: false });
    // The list is an extra under the grid: a failed read must not take the
    // collection page down with it.
    if (error) {
      console.error(`getLuggagePriceRows failed: ${error.message}`);
      return [];
    }

    return ((data ?? []) as unknown as Row[]).flatMap((p) => {
      const facts = luggageFacts({ ...p, collectionSlug: p.collections?.slug });
      if (!facts) return [];
      return [{ slug: p.slug, name_ar: p.name_ar, name_en: p.name_en, facts, ...priceRange(p) }];
    });
  },
);
