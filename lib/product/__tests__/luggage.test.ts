import { describe, expect, it } from "vitest";
import { luggageFacts, optionHint, pieceCount, setPiecesText, type LuggageInput } from "../luggage";
import { variantOptions } from "../variant-selection";

type Variant = LuggageInput["product_variants"][number];
const set = (label: string | null): Variant => ({ size_inches: null, size_label_ar: label, is_set: true });
const single = (inches: number): Variant => ({ size_inches: inches, size_label_ar: null, is_set: false });

// Shapes copied from the live catalogue.
const milano309: LuggageInput = {
  collectionSlug: "milano-series",
  name_ar: "ميلانو ٣٠٩",
  name_en: "Milano 309",
  dimensions: '20" cabin: 55cm × 38cm × 22cm',
  description_ar: "طقم سفر ميلانو ٣٠٩ — سيليكون مستورد. المقاسات ٢٢ و ٢٦ و ٣٠.",
  product_variants: [set("طقم ٥ قطع"), set("طقم ٣ قطع"), single(22), single(26), single(30)],
};
const milanoClassic: LuggageInput = {
  collectionSlug: "milano-series",
  name_ar: "ميلانو كلاسيك",
  name_en: "Milano Classic",
  description_ar: "طقم سفر ميلانو الكلاسيك — سوستة توسيع. المقاسات ٢٠ و ٢٤ و ٢٨.",
  product_variants: [set("طقم ٥ قطع"), set("طقم ٣ قطع")],
};
const milano310: LuggageInput = {
  ...milano309,
  name_ar: "شنط سفر ميلانو ٣١٠ سيليكون",
  description_ar: "بمقاسات ٢٢ و٢٦ و٣٠ بوصة. متاحة كشنطة لوحدها، أو طقم ٥ قطع (الطقم + شنطتين صغيرين).",
};
const travelSet: LuggageInput = {
  collectionSlug: "travel-sets",
  name_ar: "طقم سفر أسود ٣ قطع",
  name_en: "3-Piece Travel Set — Black",
  description_ar: "٣ قطع: ٢٠ بوصة مقاس كابينة، و٢٤ بوصة لرحلة ٤–٧ أيام، و٢٨ بوصة لأسبوع لأسبوعين.",
  product_variants: [set(null)],
};
const twoPiece: LuggageInput = {
  collectionSlug: "two-piece-sets",
  name_ar: "طقم سفر قطعتين — ٣٠ و ٢٢ بوصة",
  name_en: '2-Piece Travel Set — 30" + 22"',
  dimensions: '30" + 22"',
  // The two-piece rows aren't flagged as sets in the DB.
  product_variants: [{ size_inches: null, size_label_ar: null, is_set: false }],
};
const bs050: LuggageInput = {
  collectionSlug: "travel-sets",
  name_ar: "طقم شنط سفر BS 050 — ٤ قطع",
  name_en: "BS 050 4-Piece Luggage Set",
  description_ar: "٣ شنط بمقاسات ٢٠ و٢٤ و٢٨ بوصة + شنطة Travel case.",
  product_variants: [set("طقم ٤ قطع")],
};
const inches = (p: LuggageInput) => luggageFacts(p)?.sizes.map((s) => s.inches);

describe("pieceCount", () => {
  it("reads both digit sets, the dual and English", () => {
    expect(pieceCount("طقم ٥ قطع")).toBe(5);
    expect(pieceCount("طقم سفر قطعتين — ٣٠ و ٢٢ بوصة")).toBe(2);
    expect(pieceCount("3-Piece Travel Set")).toBe(3);
    expect(pieceCount("ميلانو ٣٠٩")).toBeNull();
  });
});

describe("luggageFacts", () => {
  it("tells sets, single cases and models sold both ways apart", () => {
    expect(luggageFacts(milano309)).toMatchObject({ kind: "mixed", setPieces: [3, 5], extras: null });
    expect(luggageFacts(milanoClassic)).toMatchObject({ kind: "set", setPieces: [3, 5] });
    expect(luggageFacts(travelSet)).toMatchObject({ kind: "set", setPieces: [3] });
    expect(luggageFacts(twoPiece)).toMatchObject({ kind: "set", setPieces: [2] });
    expect(
      luggageFacts({
        collectionSlug: "travel-bags",
        name_ar: "شنطة سفر روز",
        name_en: "Pink Luggage",
        product_variants: [single(30), single(22)],
      }),
    ).toMatchObject({ kind: "single", setPieces: [] });
  });

  it("takes the 309's sizes from what is sold, not the wrong cabin text", () => {
    expect(inches(milano309)).toEqual([22, 26, 30]);
    expect(inches(milanoClassic)).toEqual([20, 24, 28]);
    expect(inches(twoPiece)).toEqual([22, 30]);
  });

  it("keeps a suitcase with unknown sizes, but not the packing cubes", () => {
    expect(
      luggageFacts({
        collectionSlug: "travel-bags",
        name_ar: "شنطة سفر كلاسيك",
        name_en: "Classic Travel Bag",
        description_ar: "متاحة بـ ٣ مقاسات: صغيرة (S) ووسط (M) وكبيرة (L)",
        product_variants: [{ size_inches: null, size_label_ar: null, is_set: false }],
      }),
    ).toMatchObject({ kind: "single", sizes: [] });
    expect(
      luggageFacts({
        collectionSlug: "milano-series",
        name_ar: "منظمات سفر طقم 6 قطع",
        name_en: "Packing Cubes — 6 Piece Set",
        product_variants: [set(null), { size_inches: 28, size_label_ar: null, is_set: true }],
      }),
    ).toBeNull();
    expect(luggageFacts({ ...travelSet, description_ar: null })).toMatchObject({ kind: "set", sizes: [] });
    expect(luggageFacts({ ...travelSet, collectionSlug: "handbags" })).toBeNull();
  });

  it("reads the AirPlane and ET sets, ignoring the cm figures in the copy", () => {
    const et: LuggageInput = {
      collectionSlug: "egyptian-traveller",
      name_ar: "طقم شنط سفر ET المسافر المصري — ٣ قطع",
      name_en: "ET Egyptian Traveller 3-Piece Luggage Set",
      dimensions: '20" / 24" / 28"',
      description_ar:
        "الطقم تقريبًا: الكبيرة ٢٨ بوصة (٧٥×٤٧×٣٠ سم) للسفريات من أسبوعين وأكتر، والوسط ٢٤ بوصة (٦٥×٤١×٢٦ سم)، والكابينة ٢٠ بوصة (٥٥×٣٥×٢٢ سم).",
      product_variants: [set("طقم ٣ قطع"), set("طقم ٣ قطع")],
    };
    expect(luggageFacts(et)).toMatchObject({ kind: "set", setPieces: [3], extras: null });
    expect(inches(et)).toEqual([20, 24, 28]);
    expect(inches({ ...et, collectionSlug: "airplane-bags" })).toEqual([20, 24, 28]);

    // AirPlane Flower: the three suitcases plus its vanity case.
    const flower = luggageFacts({
      ...et,
      collectionSlug: "airplane-bags",
      name_ar: "طقم شنط سفر AirPlane فلاور — ٤ قطع سيليكون",
      description_ar:
        "الطقم: الكبيرة ٢٨ بوصة، والوسط ٢٤ بوصة، والكابينة ٢٠ بوصة، ومعاهم شنطة ميكب صغيرة (Travel case) بنفس التصميم.",
      product_variants: [set("طقم ٤ قطع")],
    })!;
    expect(flower).toMatchObject({ kind: "set", setPieces: [4], extras: { count: 1 } });
    expect(setPiecesText(flower, 4, true)).toBe("شنط السفر في الطقم: 20 + 24 + 28 بوصة، ومعاهم شنطة Travel case");
  });

  it("reads AirPlane Flower once its suitcases are also sold one by one", () => {
    // Owner, 2026-12-15: any suitcase on its own; the vanity case stays set-only.
    const flowerMixed: LuggageInput = {
      collectionSlug: "airplane-bags",
      name_ar: "طقم شنط سفر AirPlane فلاور — ٤ قطع سيليكون",
      name_en: "AirPlane Flower 4-Piece Silicone Luggage Set",
      dimensions: '20" / 24" / 28"',
      description_ar:
        "ومعاهم شنطة ميكب صغيرة (Travel case) بنفس التصميم. تقدر تاخد الطقم كامل، أو أي شنطة سفر لوحدها (٢٠ أو ٢٤ أو ٢٨ بوصة).",
      product_variants: [set("طقم ٤ قطع"), single(20), single(24), single(28)],
    };
    expect(luggageFacts(flowerMixed)).toMatchObject({ kind: "mixed", setPieces: [4], extras: { count: 1 } });
    expect(inches(flowerMixed)).toEqual([20, 24, 28]);
    const option = variantOptions(flowerMixed.product_variants).find((o) => o.key === "lbl:طقم ٤ قطع") ?? null;
    expect(optionHint(luggageFacts(flowerMixed), option, true)).toBe(
      "شنط السفر في الطقم: 20 + 24 + 28 بوصة، ومعاهم شنطة Travel case",
    );
  });
});

describe("optionHint", () => {
  const hint = (p: LuggageInput, key: string | null, isAr = true) => {
    const option = variantOptions(p.product_variants).find((o) => o.key === key) ?? null;
    return optionHint(luggageFacts(p), option, isAr);
  };

  it("gives a single case its size and weight", () => {
    expect(hint(milano309, "in:26")).toBe("مقاس 26: حوالي 69 × 43 × 29 سم · بتشيل لحد 25 كيلو تقريبًا");
    expect(hint(milano309, "in:26", false)).toBe(
      "26-inch: about 69 × 43 × 29 cm · packs up to about 25 kg",
    );
  });

  it("lists a set's pieces", () => {
    expect(hint(milano309, "lbl:طقم ٣ قطع")).toBe("الطقم: 22 + 26 + 30 بوصة");
    expect(hint(travelSet, null)).toBe("الطقم: 20 + 24 + 28 بوصة");
  });

  it("only says what else is in a bigger set when the description does", () => {
    expect(hint(milanoClassic, "lbl:طقم ٥ قطع")).toBe("شنط السفر في الطقم: 20 + 24 + 28 بوصة");
    expect(hint(milano310, "lbl:طقم ٥ قطع")).toBe(
      "شنط السفر في الطقم: 22 + 26 + 30 بوصة، ومعاهم شنطتين صغيرين",
    );
    expect(hint(bs050, "lbl:طقم ٤ قطع", false)).toBe(
      "Suitcases in the set: 20 + 24 + 28 inch, plus a travel case",
    );
  });

  it("stays silent when the pieces can't be known", () => {
    expect(optionHint(null, null, true)).toBeNull();
    // A 2-piece set of a model that comes in three sizes: which two?
    expect(setPiecesText(luggageFacts(milano309)!, 2, true)).toBeNull();
  });
});
