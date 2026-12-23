import type { Collection } from "@/lib/supabase/types";

/**
 * Catalogue pages that are not a row in `collections`: every active product
 * of a parent collection's scope made of one material family.
 *
 * A product belongs to one collection, so "all PP suitcases" (spread over
 * seven collections) can only be a filter, and a filter URL canonicalises to
 * its collection, so it can't rank on its own. "شنط سفر سيليكون" is one of the
 * most searched travel queries in Egypt (keyword research 2026-12-23); this
 * gives it a real URL, H1 and copy.
 *
 * A DB collection with the same slug is never reached: the virtual one wins.
 */
export type VirtualCollection = {
  slug: string;
  /** Whose scope (the parent and its sub-collections) the products come from. */
  parentSlug: string;
  /** Material bucket id (lib/material-buckets.ts) every product must be in. */
  materialBucket: string;
  /** Sub-collections of the parent left out: a suitcase page lists no makeup case. */
  excludeSubSlugs: readonly string[];
  name_ar: string;
  name_en: string;
  description_ar: string;
  description_en: string;
  /** ISO date the page was published (sitemap lastModified, JSON row created_at). */
  published: string;
};

export const VIRTUAL_COLLECTIONS: readonly VirtualCollection[] = [
  {
    slug: "silicone-luggage",
    parentSlug: "travel-bags",
    materialBucket: "pp-silicone",
    excludeSubSlugs: ["travel-accessories"],
    name_ar: "شنط سفر سيليكون (PP)",
    name_en: "PP (Silicone) Luggage",
    description_ar:
      "كل شنط وأطقم السفر الـ PP سيليكون عندنا في مكان واحد: خامة مرنة ضد الكسر، مقاسات 22 و26 و30 بوصة، لوحدها أو أطقم قطعتين و3 و4 و5 قطع.",
    description_en:
      "Every PP (silicone) suitcase and set we sell in one place: a flexible, break-resistant shell in 22, 26 and 30 inch, sold single or in 2-, 3-, 4- and 5-piece sets.",
    published: "2026-12-23",
  },
];

export function virtualCollection(slug: string): VirtualCollection | undefined {
  return VIRTUAL_COLLECTIONS.find((v) => v.slug === slug);
}

/** The page components take a `collections` row; this is the one a virtual page shows. */
export function virtualCollectionRow(v: VirtualCollection): Collection {
  return {
    id: `virtual:${v.slug}`,
    slug: v.slug,
    name_ar: v.name_ar,
    name_en: v.name_en,
    description_ar: v.description_ar,
    description_en: v.description_en,
    cover_image: null,
    sort_order: 0,
    is_active: true,
    parent_slug: v.parentSlug,
    created_at: `${v.published}T00:00:00Z`,
  };
}
