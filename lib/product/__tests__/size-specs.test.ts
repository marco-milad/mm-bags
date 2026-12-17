import { describe, expect, it } from "vitest";
import {
  AIRLINE_MAX_BAG_KG,
  CHECKED_LINEAR_CM,
  LUGGAGE_INCHES,
  PRODUCT_INCHES,
  dimsText,
  linearCm,
  productLuggageSizes,
  sizeSentence,
  sizeSpec,
} from "../size-specs";

describe("size specs", () => {
  it("keeps the owner's weights", () => {
    expect(sizeSpec(22)?.maxKg).toBe(12);
    expect(sizeSpec(26)?.maxKg).toBe(25);
    expect(sizeSpec(30)?.maxKg).toBe(35);
  });

  it("every step up is bigger and takes more", () => {
    const all = PRODUCT_INCHES.map((i) => sizeSpec(i)!);
    for (let i = 1; i < all.length; i++) {
      expect(all[i].heightCm).toBeGreaterThan(all[i - 1].heightCm);
      expect(all[i].maxKg).toBeGreaterThan(all[i - 1].maxKg);
      expect(linearCm(all[i])).toBeGreaterThan(linearCm(all[i - 1]));
    }
  });

  it("only the 30-inch goes over the airline limits the copy warns about", () => {
    const over = LUGGAGE_INCHES.filter((i) => linearCm(sizeSpec(i)!) > CHECKED_LINEAR_CM);
    expect(over).toEqual([30]);
    expect(LUGGAGE_INCHES.filter((i) => sizeSpec(i)!.maxKg > AIRLINE_MAX_BAG_KG)).toEqual([30]);
  });

  it("formats", () => {
    expect(dimsText(sizeSpec(20)!)).toBe("55 × 38 × 22");
    expect(sizeSentence(sizeSpec(26)!, true)).toContain("لحد 25 كيلو");
    expect(sizeSentence(sizeSpec(26)!, false)).toContain("up to about 25 kg");
    expect(sizeSpec(13)).toBeNull();
    expect(sizeSpec(null)).toBeNull();
  });
});

describe("productLuggageSizes", () => {
  const sizes = (p: Partial<Parameters<typeof productLuggageSizes>[0]>) =>
    productLuggageSizes({ collectionSlug: "milano-series", product_variants: [], ...p }).map((s) => s.inches);

  it("uses the sizes sold singly, ignoring a wrong dimensions text", () => {
    expect(
      sizes({
        dimensions: '20" cabin: 55cm × 38cm × 22cm',
        product_variants: [{ size_inches: 30 }, { size_inches: 22 }, { size_inches: 26 }, { size_inches: null }],
      }),
    ).toEqual([22, 26, 30]);
  });

  it("reads a set's pieces from the description, in Arabic digits", () => {
    expect(sizes({ description_ar: "سوستة توسيع. المقاسات ٢٠ و ٢٤ و ٢٨." })).toEqual([20, 24, 28]);
    expect(sizes({ description_ar: "من ٣ قطع بمقاسات ٢٢ و٢٦ و٣٠ بوصة. خامة سيليكون" })).toEqual([22, 26, 30]);
    expect(sizes({ description_ar: "مقاس كبير ٢٨ بوصة (L) + وسط ٢٤ بوصة (M) + كابن ٢٠ بوصة (S)" })).toEqual([20, 24, 28]);
    expect(sizes({ description_ar: "٣ قطع: ٢٠ بوصة مقاس كابينة، و٢٤ بوصة لرحلة ٤–٧ أيام، و٢٨ بوصة لأسبوع" })).toEqual([20, 24, 28]);
  });

  it("knows the odd sizes some sets have, without adding them to the guides", () => {
    expect(
      sizes({ product_variants: [32, 18, 28, 20, 24].map((n) => ({ size_inches: n })) }),
    ).toEqual([18, 20, 24, 28, 32]);
    expect(sizes({ collectionSlug: "pp-samsonite", description_ar: "كابينة ١٩ بوصة، وسط ٢٣ بوصة، وكبيرة ٢٧ بوصة" })).toEqual([19, 23, 27]);
    expect(LUGGAGE_INCHES).toEqual([20, 22, 24, 26, 28, 30]);
  });

  it("falls back to the dimensions text", () => {
    expect(sizes({ collectionSlug: "two-piece-sets", dimensions: '30" + 22"' })).toEqual([22, 30]);
  });

  it("ignores inches on a set: the packing cubes filed under Milano aren't a 28-inch case", () => {
    expect(
      sizes({
        dimensions: "6 sizes, largest 40cm × 30cm × 11cm",
        product_variants: [{ size_inches: null, is_set: true }, { size_inches: 28, is_set: true }],
      }),
    ).toEqual([]);
  });

  it("never reads sizes into other products", () => {
    expect(sizes({ collectionSlug: "laptop-bags", product_variants: [{ size_inches: 15 }] })).toEqual([]);
    expect(sizes({ collectionSlug: null, dimensions: '20"' })).toEqual([]);
    expect(sizes({ dimensions: "6 sizes, largest 40cm × 30cm × 11cm", description_ar: "منظمات" })).toEqual([]);
    expect(sizes({ description_ar: "عجلات ٣٦٠ درجة، قطع ٢٤٠ جرام" })).toEqual([]);
  });
});
