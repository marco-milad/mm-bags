/**
 * Search titles and description leads for the travel collections, in the
 * words Egyptian shoppers type (keyword research 2026-12-23): "سيليكون" and
 * "فايبر" rather than PP / ABS, "طقم … قطع" rather than "باقات".
 *
 * The collection's own name stays the H1, menu label and breadcrumb; only the
 * <title> and the start of the meta description change. Arabic only — the
 * English pages keep their names and descriptions.
 *
 * Each title states facts about the range (material, sizes, piece counts).
 * When the range changes, check the line for that collection. Prices are
 * never written here: the page appends the live starting price.
 */

export type CollectionSeo = {
  /** Replaces the collection name in <title> (the layout adds " · M.M Bags"). */
  titleAr: string;
  /** Replaces the collection's own description at the start of the meta description. Omit to keep it. */
  leadAr?: string;
  /**
   * Sub-collections left out of the "الأسعار تبدأ من" price: a suitcase page
   * should not quote the price of a makeup case.
   */
  priceExcludeSubSlugs?: readonly string[];
};

export const COLLECTION_SEO: Readonly<Record<string, CollectionSeo>> = {
  "travel-bags": {
    titleAr: "شنط سفر سيليكون وفايبر بكل المقاسات",
    leadAr:
      "شنط سفر PP سيليكون وABS فايبر من 18 لـ 32 بوصة: شنط لوحدها وأطقم 2 و3 و4 و5 قطع.",
    priceExcludeSubSlugs: ["travel-accessories"],
  },
  "travel-sets": {
    titleAr: "طقم شنط سفر 3 و5 قطع سيليكون وفايبر",
    leadAr:
      "أطقم شنط سفر 3 قطع (صغيرة ووسط وكبيرة) و5 قطع، PP سيليكون وABS فايبر، بألوان كتير.",
  },
  "two-piece-sets": {
    titleAr: "طقم شنط سفر قطعتين بمقاسات مختلفة",
    leadAr: "طقم شنط سفر من قطعتين: 20 و28، 22 و26، 22 و30، أو 24 و28 بوصة.",
  },
  "milano-series": {
    titleAr: "شنط سفر ميلانو سيليكون وفايبر: شنط وأطقم",
    leadAr:
      "شنط سفر Milano من PP سيليكون وABS فايبر: شنط لوحدها وأطقم 3 و5 قطع، من 18 لـ 32 بوصة.",
  },
  "airplane-bags": {
    titleAr: "طقم شنط سفر 4 قطع و3 قطع — تشكيلة AirPlane",
  },
  "egyptian-traveller": {
    titleAr: "طقم شنط سفر سيليكون 3 قطع بقفل رقمي — تشكيلة ET",
  },
};

export function collectionSeo(slug: string): CollectionSeo | undefined {
  return COLLECTION_SEO[slug];
}
