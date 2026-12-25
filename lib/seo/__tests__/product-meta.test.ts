import { describe, expect, it } from "vitest";
import { luggageFacts } from "@/lib/product/luggage";
import {
  DESCRIPTION_MAX,
  TITLE_MAX,
  clipWords,
  productDescription,
  productTitle,
  type ProductMetaInput,
} from "../product-meta";

type Row = Omit<ProductMetaInput, "luggage" | "product_variants"> & {
  collectionSlug: string;
  variants: { label?: string; inches?: number; price?: number; stock?: number; set?: boolean }[];
};
function meta({ collectionSlug, variants, ...p }: Row): ProductMetaInput {
  const product_variants = variants.map((v) => ({
    size_inches: v.inches ?? null,
    size_label_ar: v.label ?? null,
    is_set: v.set ?? !!v.label,
    price_override: v.price ?? null,
    stock_qty: v.stock ?? 5,
  }));
  return { ...p, product_variants, luggage: luggageFacts({ ...p, collectionSlug, product_variants }) };
}

// Rows copied from the live catalogue.
const classic = meta({
  collectionSlug: "milano-series",
  name_ar: "ميلانو كلاسيك",
  name_en: "Milano Classic",
  description_ar: "طقم سفر ميلانو الكلاسيك — سيليكون مقاوم للكسر. المقاسات ٢٠ و ٢٤ و ٢٨.",
  description_en: "Milano Classic travel set.",
  base_price: 3149,
  sale_price: null,
  variants: [{ label: "طقم ٥ قطع", price: 4049 }, { label: "طقم ٣ قطع" }],
});
const milano309 = meta({
  collectionSlug: "milano-series",
  name_ar: "ميلانو ٣٠٩",
  name_en: "Milano 309",
  description_ar: "طقم سفر ميلانو ٣٠٩. المقاسات ٢٢ و ٢٦ و ٣٠.",
  description_en: null,
  base_price: 899,
  sale_price: null,
  variants: [{ label: "طقم ٣ قطع", price: 3299 }, { inches: 22 }, { inches: 26, price: 1350 }, { inches: 30, price: 1650 }],
});
const milano302 = meta({
  collectionSlug: "milano-series",
  name_ar: "ميلانو ٣٠٢",
  name_en: "Milano 302",
  description_ar: "المقاسات ٢٢ و ٢٦ و ٣٠.",
  description_en: null,
  base_price: 3299,
  sale_price: null,
  variants: [{ label: "طقم ٣ قطع" }, { label: "طقم ٣ قطع" }],
});
const travelSet = meta({
  collectionSlug: "travel-sets",
  name_ar: "طقم سفر أسود ٣ قطع",
  name_en: "3-Piece Travel Set — Black",
  description_ar: "٣ قطع: ٢٠ بوصة، و٢٤ بوصة، و٢٨ بوصة.",
  description_en: null,
  base_price: 3600,
  sale_price: null,
  variants: [{ set: true }],
});
const pink = meta({
  collectionSlug: "travel-bags",
  name_ar: "شنطة سفر روز",
  name_en: "Pink Luggage",
  description_ar: "شنطة سفر سيليكون.",
  description_en: null,
  base_price: 1150,
  sale_price: null,
  variants: [{ inches: 22 }, { inches: 26, price: 1499 }, { inches: 30, price: 1999 }],
});
const twoPiece = meta({
  collectionSlug: "two-piece-sets",
  name_ar: "طقم سفر قطعتين — ٢٨ و ٢٠ بوصة",
  name_en: '2-Piece Travel Set — 28" + 20"',
  description_ar: "شنطة ٢٨ بوصة تكفي رحلة من أسبوع لأسبوعين، وشنطة ٢٠ بوصة مقاس كابينة.",
  description_en: null,
  base_price: 2700,
  sale_price: null,
  variants: [{ set: false }, { set: false }],
});
const backpack = meta({
  collectionSlug: "school-bags",
  name_ar: "شنطة ظهر بلمسة كيوت",
  name_en: "Cute Study Backpack",
  description_ar:
    "شنطة ظهر بتصميم عصري وألوان هادئة تناسب المدرسة والدروس، مصممة عشان تتحمل الاستخدام اليومي وتفضل شكلها جديد لفترة طويلة جدًا مهما استعملتيها كل يوم.",
  description_en: "Cute everyday school backpack.",
  base_price: 625,
  sale_price: null,
  variants: [{}, {}],
});
const ALL = [classic, milano309, milano302, travelSet, pink, twoPiece, backpack];

describe("productTitle", () => {
  it("says the type, sizes and price people search for", () => {
    expect(productTitle(classic, true)).toBe("طقم شنط سفر ميلانو كلاسيك — 20/24/28 بوصة، من 3,149 ج.م");
    expect(productTitle(classic, false)).toBe("Milano Classic Luggage Set — 20/24/28, from EGP 3,149");
    expect(productTitle(milano309, true)).toBe("شنط سفر ميلانو 309 — 22/26/30 بوصة، من 899 ج.م");
    expect(productTitle(pink, true)).toBe("شنطة سفر روز — 22/26/30 بوصة، من 1,150 ج.م");
  });

  it("adds the piece count when the model is one set and the name doesn't say it", () => {
    expect(productTitle(milano302, true)).toBe("طقم شنط سفر 3 قطع ميلانو 302 — 22/26/30، بـ 3,299 ج.م");
  });

  it("doesn't repeat what the name already says", () => {
    expect(productTitle(travelSet, true)).toBe("طقم شنط سفر أسود 3 قطع — 20/24/28 بوصة، بـ 3,600 ج.م");
    expect(productTitle(twoPiece, true)).toBe("طقم شنط سفر قطعتين — 28 و 20 بوصة، بـ 2,700 ج.م");
    expect(productTitle(twoPiece, false)).toBe('2-Piece Luggage Set — 28" + 20", EGP 2,700');
  });

  it("keeps other products to name and price", () => {
    expect(productTitle(backpack, true)).toBe("شنطة ظهر بلمسة كيوت — بـ 625 ج.م");
  });

  it("stays near 60 characters with the brand suffix", () => {
    for (const p of ALL) {
      for (const isAr of [true, false]) {
        expect(`${productTitle(p, isAr)} · M.M Bags`.length).toBeLessThanOrEqual(TITLE_MAX);
      }
    }
  });
});

describe("material in the Arabic title", () => {
  const pinkPP = meta({ ...pink, collectionSlug: "travel-bags", variants: [{ inches: 22 }, { inches: 26, price: 1499 }, { inches: 30, price: 1999 }], material_type: "PP Silicone" } as Row);
  const setABS = meta({ ...travelSet, collectionSlug: "travel-sets", variants: [{ set: true }], material_type: "ABS" } as Row);
  const named = meta({
    collectionSlug: "milano-series",
    name_ar: "طقم شنط سفر ميلانو نايل — ٣ قطع PP سيليكون",
    name_en: "Milano Nile 3-Piece PP Luggage Set",
    description_ar: null,
    description_en: null,
    base_price: 900,
    sale_price: null,
    variants: [{ inches: 22 }, { inches: 26 }, { inches: 30 }],
    material_type: "PP Silicone",
  });

  it("says سيليكون for PP and فايبر for ABS, after the product type", () => {
    expect(productTitle(pinkPP, true)).toBe("شنطة سفر سيليكون روز — 22/26/30 بوصة، من 1,150 ج.م");
    expect(productTitle(setABS, true)).toBe("طقم شنط سفر فايبر أسود 3 قطع — 20/24/28، بـ 3,600 ج.م");
    expect(productDescription(pinkPP, true).startsWith("شنطة سفر سيليكون روز:")).toBe(true);
  });

  it("doesn't repeat a material the name already has", () => {
    expect(productTitle(named, true)).not.toMatch(/سيليكون.*سيليكون/);
  });

  it("keeps the English title as it was", () => {
    expect(productTitle(pinkPP, false)).toBe(productTitle(pink, false));
  });

  it("never pushes a title over the limit or drops its sizes for the material", () => {
    for (const p of [pinkPP, setABS, named]) {
      expect(`${productTitle(p, true)} · M.M Bags`.length).toBeLessThanOrEqual(TITLE_MAX);
      expect(productDescription(p, true).length).toBeLessThanOrEqual(DESCRIPTION_MAX);
    }
    expect(productTitle(setABS, true)).toMatch(/20\/24\/28/);
  });
});

describe("productDescription", () => {
  it("answers size, weight, price, payment and returns", () => {
    expect(productDescription(classic, true)).toBe(
      "طقم شنط سفر ميلانو كلاسيك: مقاسات 20 و24 و28 بوصة، أكبرها بيشيل لحد 30 كيلو تقريبًا. من 3,149 ج.م، الدفع عند الاستلام أو InstaPay، وإرجاع خلال 14 يوم.",
    );
    expect(productDescription(milano309, false)).toBe(
      "Milano 309 Luggage: 22, 26 and 30 inch, the largest packs up to about 35 kg. From EGP 899, cash on delivery or InstaPay, 14-day returns.",
    );
  });

  it("uses the product's own copy when there are no sizes, cut between words", () => {
    const d = productDescription(backpack, true);
    expect(d).toContain("… بـ 625 ج.م");
    const lead = d.split("…")[0];
    expect(backpack.description_ar!.startsWith(lead)).toBe(true);
    expect(backpack.description_ar![lead.length]).toMatch(/[\s،.]/);
  });

  it("drops the returns line before cutting a long set name mid-sentence", () => {
    const polo = meta({
      collectionSlug: "fabric-luggage",
      name_ar: "طقم شنط سفر ترولي قماش POLO SUPER — ٤ قطع",
      name_en: "POLO SUPER 4-Piece Fabric Trolley Luggage Set",
      description_ar: null,
      description_en: null,
      base_price: 800,
      sale_price: null,
      material_type: "Fabric",
      variants: [
        { label: "طقم ٤ قطع", price: 7080, set: true },
        { inches: 20, price: 800 }, { inches: 24, price: 1600 }, { inches: 28, price: 2000 }, { inches: 32, price: 2680 },
      ],
    });
    const d = productDescription(polo, true);
    expect(d).toBe(
      "طقم شنط سفر ترولي قماش POLO SUPER — 4 قطع: 20/24/28/32 بوصة، أكبرها بيشيل لحد 38 كيلو تقريبًا. من 800 ج.م، الدفع عند الاستلام أو InstaPay.",
    );
    expect(d.length).toBeLessThanOrEqual(DESCRIPTION_MAX);
  });

  it("never passes the limit or makes claims we can't prove", () => {
    for (const p of ALL) {
      for (const isAr of [true, false]) {
        const text = `${productTitle(p, isAr)} ${productDescription(p, isAr)}`;
        expect(productDescription(p, isAr).length).toBeLessThanOrEqual(DESCRIPTION_MAX);
        expect(text).not.toMatch(/أفضل|أرخص|أصلي|\bbest\b|cheapest|original|authentic/i);
      }
    }
  });
});

describe("clipWords", () => {
  it("leaves short text alone and cuts long text at a space", () => {
    expect(clipWords("one two", 20)).toBe("one two");
    expect(clipWords("one two, three four", 10)).toBe("one two…");
    expect(clipWords("one two, three four", 10).length).toBeLessThanOrEqual(10);
  });
});
