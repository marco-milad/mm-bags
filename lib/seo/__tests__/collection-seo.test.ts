import { describe, expect, it } from "vitest";
import { COLLECTION_SEO, collectionSeo } from "@/lib/seo/collection-seo";
import { VIRTUAL_COLLECTIONS, virtualCollection, virtualCollectionRow } from "@/lib/catalog/virtual-collections";
import { bucketById } from "@/lib/material-buckets";
import { getGuide } from "@/lib/guides";

/** Collections that exist in the catalogue (DB slugs as of 2026-12-25) plus the virtual ones. */
const KNOWN_COLLECTIONS = new Set([
  "travel-bags", "travel-sets", "two-piece-sets", "milano-series", "airplane-bags",
  "egyptian-traveller", "pp-samsonite", "calvin-klein", "lv-collection", "travel-accessories",
  "fabric-luggage",
  ...VIRTUAL_COLLECTIONS.map((v) => v.slug),
]);

describe("COLLECTION_SEO", () => {
  for (const [slug, seo] of Object.entries(COLLECTION_SEO)) {
    describe(slug, () => {
      it("is a collection the store has", () => {
        expect(KNOWN_COLLECTIONS.has(slug)).toBe(true);
      });

      it("keeps the title short enough for a search result", () => {
        // The layout adds " · M.M Bags" (11 characters); about 60 in all.
        expect(seo.titleAr.length).toBeLessThanOrEqual(50);
      });

      it("writes no prices: the page adds the live one", () => {
        const text = [seo.titleAr, seo.leadAr ?? "", ...(seo.introAr ?? []), ...(seo.faqAr ?? []).map((f) => f.a)].join(" ");
        expect(text).not.toMatch(/ج\.م|جنيه|EGP/);
      });

      it("links only to guides and collections that exist, without a locale", () => {
        for (const l of seo.linksAr ?? []) {
          expect(l.href).not.toMatch(/^\/(ar|en)\//);
          const guide = l.href.match(/^\/guides\/([^/?#]+)$/);
          const collection = l.href.match(/^\/catalog\/([^/?#]+)$/);
          expect(guide || collection, l.href).toBeTruthy();
          if (guide) expect(getGuide(guide[1]), l.href).toBeDefined();
          if (collection) expect(KNOWN_COLLECTIONS.has(collection[1]), l.href).toBe(true);
          expect(l.href, "a page should not link to itself").not.toBe(`/catalog/${slug}`);
        }
      });

      it("has no repeated question", () => {
        const qs = (seo.faqAr ?? []).map((f) => f.q);
        expect(new Set(qs).size).toBe(qs.length);
      });
    });
  }

  it("returns undefined for a collection without overrides", () => {
    expect(collectionSeo("backpacks")).toBeUndefined();
  });
});

describe("virtual collections", () => {
  it("use a material bucket that exists and a slug no DB collection has", () => {
    for (const v of VIRTUAL_COLLECTIONS) {
      expect(bucketById(v.materialBucket), v.slug).not.toBeNull();
      expect(v.slug).toMatch(/^[a-z0-9-]+$/);
    }
  });

  it("each has its search copy", () => {
    for (const v of VIRTUAL_COLLECTIONS) expect(collectionSeo(v.slug), v.slug).toBeDefined();
  });

  it("builds a collections row under its parent", () => {
    const v = virtualCollection("silicone-luggage");
    expect(v).toBeDefined();
    const row = virtualCollectionRow(v!);
    expect(row.parent_slug).toBe("travel-bags");
    expect(row.is_active).toBe(true);
    expect(row.id).toBe("virtual:silicone-luggage");
  });

  it("returns undefined for a DB slug", () => {
    expect(virtualCollection("travel-bags")).toBeUndefined();
  });
});
